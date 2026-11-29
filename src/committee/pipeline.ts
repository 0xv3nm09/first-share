// Committee pipeline — Scout → Validate → Explainer → numeric check → (Localiser).
// (workbook §8 + stocksmaxxing-09 guide): facts are produced by code; models
// produce prose; every number a model writes is checked against the fact set.
//
// Language model (09 guide §2–4): the ENGLISH brief is canonical and its
// keccak256 (`briefHash`) is the on-chain commitment — identical under every
// rendering (T-L7). The Localiser runs ONLY for a non-default language, its
// output re-passes the numeric check, and any translation failure degrades to
// English, never to an error. Any pipeline failure degrades to the
// deterministic template brief — the product never shows nothing.
import { validateShortlist, type MarketToken } from "@/core/market-state";
import { briefHashOf } from "@/core/hash";
import { DEFAULT_LANG, type Lang } from "@/core/lang";
import { chat, modelClientConfig, ModelUnavailableError, type ModelClientConfig } from "@/lib/model-client";

export const MODELS = {
  scout: process.env.SCOUT_MODEL ?? "deepseek-v4-flash",
  explainer: process.env.EXPLAINER_MODEL ?? "glm-5.3",
  localiser: process.env.LOCALISER_MODEL ?? "glm-5.3",
};

export type FactSet = {
  lang: string;
  generatedAt: string;
  candidates: Array<{
    symbol: string;
    name: string;
    navPrice: string | null;
    navUpdatedAt: string | null;
    multiplier: string;
    totalSupply: string | null;
  }>;
  /** every number a model is allowed to use */
  allowedNumbers: string[];
};

/** Facts only — built from the universe the market-state core already fetched. */
export function buildFactSet(pool: MarketToken[], lang: string, now = new Date()): FactSet {
  const candidates = pool.map((t) => ({
    symbol: t.symbol,
    name: t.name,
    navPrice: t.navPrice,
    navUpdatedAt: t.navUpdatedAt,
    multiplier: String(t.multiplier),
    totalSupply: t.totalSupply,
  }));
  const allowed = new Set<string>();
  for (const c of candidates) {
    for (const n of [c.navPrice, c.multiplier, c.totalSupply]) {
      if (n) {
        allowed.add(normalizeNumber(n));
        allowed.add(normalizeNumber(roundTo(n, 2)));
        allowed.add(normalizeNumber(roundTo(n, 0)));
      }
    }
  }
  return {
    lang,
    generatedAt: now.toISOString(),
    candidates,
    allowedNumbers: [...allowed],
  };
}

function normalizeNumber(s: string): string {
  // strip trailing zeros ONLY after a decimal point ("1.50"→"1.5"), and leading
  // zeros ("000"→"0") — never touch integer digits ("5500" stays "5500")
  if (!s.includes(".")) return s.replace(/^0+(?=\d)/, "") || "0";
  return s.replace(/0+$/, "").replace(/\.$/, "").replace(/^0+(?=\d)/, "") || "0";
}

function roundTo(s: string, dp: number): string {
  const n = Number(s);
  if (!Number.isFinite(n)) return s;
  return n.toFixed(dp);
}

// ---------------------------------------------------------------------------
// Numbers check — the model may not introduce a figure it was not given
// ---------------------------------------------------------------------------

export function unknownNumbersIn(text: string, allowed: string[]): string[] {
  const found = text.match(/\d+(?:[.,]\d+)?/g) ?? [];
  const bad: string[] = [];
  for (const raw of found) {
    const n = normalizeNumber(parseNumberToken(raw));
    if (n.length <= 2) continue; // small counts (1, 3, 12) are part of the framing
    if (!allowed.some((a) => matchesWithTolerance(a, n))) bad.push(raw);
  }
  return bad;
}

/** "62,019.7" is a thousands separator; "1,5" is a decimal comma. Never conflate them. */
function parseNumberToken(raw: string): string {
  if (/\d,\d{3}(?:,\d{3})*$/.test(raw)) return raw.replace(/,/g, "");
  return raw.replace(",", ".");
}

function matchesWithTolerance(fact: string, seen: string): boolean {
  if (fact === seen) return true;
  const f = Number(fact);
  const s = Number(seen);
  if (!Number.isFinite(f) || !Number.isFinite(s)) return false;
  if (f === 0) return s === 0;
  return Math.abs(f - s) / Math.abs(f) <= 0.01; // 1%: rounding only, never invention
}

// ---------------------------------------------------------------------------
// Prompts
// ---------------------------------------------------------------------------

const SCOUT_SYSTEM =
  "You are the Scout of a shareholders'-club committee for first-time investors. " +
  "From the given tokenized-stock facts, shortlist the 3 most interesting candidates for a " +
  "small community club. Respond with ONLY a JSON array of 3 objects: " +
  '[{"symbol":"...","reason":"one plain sentence"}]. Never invent a symbol not in the facts.';

const EXPLAIN_SYSTEM =
  "You are the Explainer for people who have never owned a share. Write a short brief " +
  "(max 130 words) with three parts: what the company does; why the club shortlisted it; " +
  "what could go wrong. Absolutely no jargon and no ticker symbols in the body. " +
  "Use ONLY the numbers given in the facts — never any other figure.";

const LOCALISE_SYSTEM =
  "You are the Localiser. Rewrite the brief in the requested language for a first-time " +
  "investor. Keep every number EXACTLY as given. No jargon. Keep it under 160 words.";

export type CommitteeBrief = {
  lang: string;
  title: string;
  body: string;
  /** keccak256 of the ENGLISH canonical text — identical across renderings (T-L7) */
  briefHash: string;
  /** identifies the fact set version (not the commitment) */
  factsHash: string;
  usedFallback: boolean;
};

export type CommitteeResult = {
  brief: CommitteeBrief;
  shortlist: Array<{ symbol: string; reason: string }>;
  droppedByValidation: number;
};

/** Static, human-written template strings for non-en fallbacks — no model involved. */
const TEMPLATE_STRINGS: Record<string, { title: string; render: (name: string, symbol: string, nav: string, mult: string) => string }> = {
  ur: {
    title: "کلب کے اگلے حصے پر مختصر جائزہ",
    render: (name, symbol, nav, mult) =>
      `یہ رپورٹ کلب کی جانب سے اصل اعداد و شمار سے تیار کی گئی ہے۔ ${name} (${symbol}) کی سرکاری قیمت ${nav} ہے اور اصل حصے کے تناسب ${mult} ہے۔ خریداری صرف اس وقت کی جاتی ہے جب قیمت تازہ ہو؛ ہر حصہ ہر ممبر کے اپنے والیٹ میں آتا ہے۔`,
  },
};

/** Deterministic brief from facts alone — the fallback and the floor of quality.
 *  English canonical (09 guide §4); non-en renderings derive from the same EN text
 *  and share its briefHash. */
export function templateBrief(facts: FactSet, lang: Lang = DEFAULT_LANG): CommitteeBrief {
  const c = facts.candidates[0];
  const name = c?.name ?? "";
  const symbol = c?.symbol ?? "";
  const nav = c?.navPrice ?? "unavailable";
  const mult = c?.multiplier ?? "1";
  const en = {
    title: "A plain look at the club's next share",
    body: `This note was generated from the club's own fact set — no model output. ${name} (${symbol}) has a published reference value of ${nav} and a share-to-token multiplier of ${mult}. Buys only execute while the feed is fresh, and every share lands in a member's own wallet.`,
  };
  const hash = briefHashOf(en);
  if (lang === DEFAULT_LANG) {
    return { lang: DEFAULT_LANG, ...en, briefHash: hash, factsHash: factsHashOf(facts), usedFallback: true };
  }
  const t = TEMPLATE_STRINGS[lang];
  if (!t) return { lang: DEFAULT_LANG, ...en, briefHash: hash, factsHash: factsHashOf(facts), usedFallback: true };
  return {
    lang,
    title: t.title,
    body: t.render(name, symbol, nav, mult),
    briefHash: hash,
    factsHash: factsHashOf(facts),
    usedFallback: true,
  };
}

function factsHashOf(facts: FactSet): string {
  // deterministic, cheap — identifies the fact set version; NOT the commitment
  return `facts:${facts.generatedAt}:${facts.candidates.map((c) => c.symbol).join(",")}`;
}

// ---------------------------------------------------------------------------
// Pipeline
// ---------------------------------------------------------------------------

export async function runCommittee(
  facts: FactSet,
  opts: { cfg?: ModelClientConfig | null; fetcher?: typeof fetch; lang?: Lang } = {},
): Promise<CommitteeResult> {
  const lang = opts.lang ?? DEFAULT_LANG;
  const cfg = opts.cfg ?? modelClientConfig();
  if (!cfg) return { brief: templateBrief(facts, lang), shortlist: [], droppedByValidation: 0 };

  // count survives any later failure so the Inspector can show what was dropped
  let droppedByValidation = 0;

  try {
    // 1. Scout — propose candidates from facts
    const scoutRaw = await chat(cfg, MODELS.scout, [
      { role: "system", content: SCOUT_SYSTEM },
      { role: "user", content: JSON.stringify(facts.candidates) },
    ], { fetcher: opts.fetcher, maxTokens: 200, temperature: 0.2 });

    const parsed = parseScout(scoutRaw);
    const universeTokens: MarketToken[] = facts.candidates.map((c) => ({
      contract: "0x",
      symbol: c.symbol,
      name: c.name,
      decimals: 8,
      isin: null,
      adgmIsin: null,
      multiplier: Number(c.multiplier),
      navPrice: c.navPrice,
      navUpdatedAt: c.navUpdatedAt,
      totalSupply: c.totalSupply,
      firstMintDate: null,
      navFeedAddress: null,
    }));
    // 2. Validate — non-optional. Hallucinated symbols are dropped silently.
    const validated = validateShortlist(parsed, universeTokens);
    droppedByValidation = parsed.length - validated.length;
    if (validated.length === 0) return { brief: templateBrief(facts, lang), shortlist: [], droppedByValidation };

    // 3. Explainer — the ENGLISH canonical brief for the top candidate
    const top = validated[0];
    const topFacts = facts.candidates.find((c) => c.symbol === top.symbol);
    const explainerUser =
      `Facts:\n${JSON.stringify(topFacts)}\n\nWrite the brief for ${top.symbol}: ${top.reason}`;

    let body = await chat(cfg, MODELS.explainer, [
      { role: "system", content: EXPLAIN_SYSTEM },
      { role: "user", content: explainerUser },
    ], { fetcher: opts.fetcher, maxTokens: 400 });
    let bad = unknownNumbersIn(body, facts.allowedNumbers);
    if (bad.length > 0) {
      // regenerate once, then fall back to the template (workbook §12)
      body = await chat(cfg, MODELS.explainer, [
        { role: "system", content: EXPLAIN_SYSTEM },
        { role: "user", content: `${explainerUser}\n\nYour previous draft used these figures that were not in the facts: ${bad.join(", ")}. Use only the given numbers.` },
      ], { fetcher: opts.fetcher, maxTokens: 400 });
      bad = unknownNumbersIn(body, facts.allowedNumbers);
      if (bad.length > 0) return { brief: templateBrief(facts, lang), shortlist: validated, droppedByValidation };
    }

    const title = `${top.symbol} — why the club shortlisted it`;
    const briefHash = briefHashOf({ title, body });

    // 4. Localiser — runs ONLY for a non-default language (09 guide §3):
    //    it saves a model call on the path 95% of visitors take, and a
    //    translation failure degrades to English, never to an error.
    if (lang !== DEFAULT_LANG) {
      const localised = await chat(cfg, MODELS.localiser, [
        { role: "system", content: LOCALISE_SYSTEM },
        { role: "user", content: `Language: ${lang}\nBrief:\n${body}` },
      ], { fetcher: opts.fetcher, maxTokens: 500, temperature: 0.2 });
      const badLocal = unknownNumbersIn(localised, facts.allowedNumbers);
      if (badLocal.length === 0) {
        return {
          brief: {
            lang,
            title: lang === "ur" ? `${top.symbol} — کلب نے یہ کیوں چنا؟` : `${top.symbol} — club brief`,
            body: localised,
            briefHash, // the commitment is to the EN canonical, not the rendering (T-L7)
            factsHash: factsHashOf(facts),
            usedFallback: false,
          },
          shortlist: validated,
          droppedByValidation,
        };
      }
      // a translated figure that disagrees with the English is a worse failure
      // than no translation — serve English (T-L5)
    }

    return {
      brief: { lang: DEFAULT_LANG, title, body, briefHash, factsHash: factsHashOf(facts), usedFallback: false },
      shortlist: validated,
      droppedByValidation,
    };
  } catch (err) {
    if (err instanceof ModelUnavailableError || err instanceof Error) {
      // any pipeline failure → deterministic template brief, never nothing
      return { brief: templateBrief(facts, lang), shortlist: [], droppedByValidation };
    }
    throw err;
  }
}

function parseScout(raw: string): Array<{ symbol: string; reason: string }> {
  const start = raw.indexOf("[");
  const end = raw.lastIndexOf("]");
  if (start === -1 || end === -1 || end <= start) return [];
  try {
    const arr = JSON.parse(raw.slice(start, end + 1)) as Array<{ symbol?: unknown; reason?: unknown }>;
    return arr
      .filter((x) => typeof x?.symbol === "string")
      .map((x) => ({ symbol: String(x.symbol), reason: String(x.reason ?? "") }));
  } catch {
    return [];
  }
}
