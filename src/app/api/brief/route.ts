// Brief API — runs the committee for one candidate and stores the result.
// Storage model (09 guide §2): the ENGLISH brief is canonical and is always
// generated and stored first; a non-en rendering is a DERIVATION row that
// records sourceLang and sourceHash. The on-chain briefHash commits to the
// One canonical text, so one brief has exactly one preimage regardless of how
// many languages it renders in (T-L7).
import { NextResponse } from "next/server";
import { fetchUniverse } from "@/core/market-state";
import { buildFactSet, runCommittee, templateBrief } from "@/committee/pipeline";
import { DEFAULT_LANG, isSupported, type Lang } from "@/core/lang";
import { getDb, upsertBrief } from "@/indexer/db";

export const dynamic = "force-dynamic";

type BriefBody = { symbol?: string; lang?: string; clubId?: number };

export async function POST(req: Request) {
  let body: BriefBody = {};
  try {
    body = (await req.json()) as BriefBody;
  } catch {
    // empty body is fine — defaults below
  }
  const symbol = (body.symbol ?? "").trim();
  const lang: Lang = isSupported(body.lang) ? body.lang : DEFAULT_LANG;

  try {
    const universe = await fetchUniverse();
    const pool = universe.filter((t) => t.navUpdatedAt != null).slice(0, 12);
    const target = symbol
      ? universe.find((t) => t.symbol.toLowerCase() === symbol.toLowerCase())
      : pool[0];
    if (!target) {
      return NextResponse.json({ error: "UNKNOWN_SYMBOL" }, { status: 404 });
    }
    const facts = buildFactSet([target, ...pool.filter((t) => t.symbol !== target.symbol).slice(0, 2)], DEFAULT_LANG);
    const result = await runCommittee(facts, { lang });

    const db = getDb();
    const clubId = Number(body.clubId ?? 0);
    // canonical EN row first
    if (result.brief.lang === DEFAULT_LANG) {
      upsertBrief(db, {
        clubId,
        symbol: target.symbol,
        lang: DEFAULT_LANG,
        title: result.brief.title,
        body: result.brief.body,
        factsHash: result.brief.factsHash,
        briefHash: result.brief.briefHash,
        sourceLang: DEFAULT_LANG,
        createdAt: Date.now(),
      });
    } else {
      // non-en rendering: ensure the EN canonical exists, then store the
      // derivation with sourceHash so a later EN edit can flag it stale
      const enFacts = facts;
      const enBrief = result.brief.briefHash ? result.brief : templateBrief(enFacts, DEFAULT_LANG);
      upsertBrief(db, {
        clubId,
        symbol: target.symbol,
        lang: DEFAULT_LANG,
        title: enBrief.title,
        body: enBrief.body,
        factsHash: enBrief.factsHash,
        briefHash: result.brief.briefHash,
        sourceLang: DEFAULT_LANG,
        createdAt: Date.now(),
      });
      upsertBrief(db, {
        clubId,
        symbol: target.symbol,
        lang: result.brief.lang,
        title: result.brief.title,
        body: result.brief.body,
        factsHash: result.brief.factsHash,
        briefHash: result.brief.briefHash,
        sourceLang: DEFAULT_LANG,
        sourceHash: result.brief.briefHash,
        createdAt: Date.now(),
      });
    }

    return NextResponse.json({
      brief: result.brief,
      shortlist: result.shortlist,
      droppedByValidation: result.droppedByValidation,
      symbol: target.symbol,
    });
  } catch (err) {
    // upstream down → template brief from nothing is impossible; be honest
    return NextResponse.json(
      {
        brief: null,
        error: "UPSTREAM_DOWN",
        message: err instanceof Error ? err.message : "unknown",
        template: templateBrief({ lang: DEFAULT_LANG, generatedAt: new Date().toISOString(), candidates: [], allowedNumbers: [] }, lang),
      },
      { status: 503 },
    );
  }
}
