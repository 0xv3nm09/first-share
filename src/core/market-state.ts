// Market-state core — the deterministic heart of First Share (workbook §2, §8, §20).
//
// FR-12 boundary (enforced by eslint): this file imports NO LLM client, ever.
// Code owns the facts; models only write prose about them.
//
// Spec notes baked in (v0.9, verified live 22 Nov 2026):
// - The default universe page returns 100 tokens; the real universe was 415.
//   Always fetch page_size=500 (one call covers it; next_page_token then absent).
// - nav_price exists on only ~13 of 415 root records. Missing NAV is "no NAV",
//   never "fresh"; a missing pause flag is "unknown", never "not paused".
// - Staleness bound: 26 hours (workbook §5).
// - Multiplier changes on dividends/splits (PMc is at 1.5588 today). Always read
//   current; never cache across a buy.

import type { Verdict } from "./types";

/**
 * The universe size moves — tokens are added, feeds appear. It is therefore a
 * measurement, not a constant, and the two places that quoted it had drifted to
 * 415 and 498. Recorded here once with the date it was taken, so a reader knows
 * it is a snapshot and the documents cannot disagree. /stack renders the live
 * count instead and is always authoritative over this.
 */
export const UNIVERSE_SNAPSHOT = { tokens: 415, withNavFeed: 13, measured: "22 Nov 2026" } as const;

export const STALENESS_BOUND_MS = 26 * 60 * 60 * 1000;
export const UNIVERSE_PAGE_SIZE = 500;
const NAV_SCALE = 12; // decimal places kept when multiplying by the multiplier

const API_BASE = "https://api.coinbase.com/v1/tokenized-stocks";

export type Fetcher = (url: string) => Promise<Response>;

/**
 * The market-data upstream could not be read. Carries no raw upstream text:
 * the API surface states a reason, it never relays an internal message.
 * A caller that cannot read the market must refuse the buy — fail closed.
 */
export class MarketDataError extends Error {
  constructor(public readonly detail: string) {
    super("MARKET_DATA_UNAVAILABLE");
    this.name = "MarketDataError";
  }
}

/** Raw record from GET /tokenized-stocks. Fields are optional — the API omits defaults. */
type RawToken = {
  contract_address?: string;
  symbol?: string;
  name?: string;
  decimals?: number;
  icon_url?: string;
  total_supply?: number;
  isin?: string;
  adgm_isin?: string;
  multiplier?: number;
  first_mint_date?: string;
  nav_price?: number;
  nav_price_updated_at?: string;
  paused_features?: unknown;
};

export type MarketToken = {
  contract: `0x${string}`;
  symbol: string;
  name: string;
  /** null means the API omitted it — read decimals ON CHAIN, never guess (review M3) */
  decimals: number | null;
  isin: string | null;
  adgmIsin: string | null;
  /** decimal scaling factor between token units and underlying shares; 1 when omitted */
  multiplier: number;
  /** last published Chainlink NAV/reference value — NOT an executable price */
  navPrice: string | null;
  navUpdatedAt: string | null;
  totalSupply: string | null;
  firstMintDate: string | null;
  /** the token's official Chainlink NAV feed, when one is configured (GET /nav-feeds) */
  navFeedAddress: `0x${string}` | null;
};

export function toMarketToken(raw: RawToken): MarketToken | null {
  if (!raw.contract_address || !raw.symbol) return null;
  return {
    contract: raw.contract_address as `0x${string}`,
    symbol: raw.symbol,
    name: raw.name ?? raw.symbol,
    decimals: raw.decimals ?? null,
    isin: raw.isin ?? null,
    adgmIsin: raw.adgm_isin ?? null,
    multiplier: raw.multiplier ?? 1,
    navPrice: raw.nav_price != null ? String(raw.nav_price) : null,
    navUpdatedAt: raw.nav_price_updated_at ?? null,
    totalSupply: raw.total_supply != null ? String(raw.total_supply) : null,
    firstMintDate: raw.first_mint_date ?? null,
    navFeedAddress: null,
  };
}

/**
 * Fetch the FULL tokenized-stock universe, following pagination until the
 * upstream stops handing out pages (review M1: a truncated market must never
 * look complete). Throws on upstream error; the error body is {code, message}
 * where code is a service code, not the HTTP status (workbook §11.1).
 *
 * Every failure path — bad status, bad envelope, or a network-level throw —
 * raises MarketDataError, so a caller can refuse in writing rather than
 * surfacing an unhandled error.
 */
export async function fetchUniverse(fetcher: Fetcher = fetch): Promise<MarketToken[]> {
  const out: MarketToken[] = [];
  let pageToken: string | undefined;
  let pages = 0;
  do {
    const url = `${API_BASE}?page_size=${UNIVERSE_PAGE_SIZE}${pageToken ? `&page_token=${encodeURIComponent(pageToken)}` : ""}`;
    let res: Response;
    try {
      res = await fetcher(url);
    } catch (err) {
      // network-level failure (DNS, TLS, timeout, offline) is a market-data
      // outage like any other — never an unhandled 500 at the API edge.
      throw new MarketDataError(err instanceof Error ? err.message : "network failure");
    }
    if (!res.ok) {
      let body: { code?: unknown; message?: unknown } = {};
      try {
        body = await res.json();
      } catch {
        // icon/prospectus endpoints use plain-text error bodies; tolerate non-JSON here too
      }
      const svc = typeof body.code === "number" ? body.code : res.status;
      throw new MarketDataError(`tokenized-stocks upstream error ${svc}: ${String(body.message ?? res.statusText)}`);
    }
    const json = (await res.json()) as { tokens?: RawToken[]; next_page_token?: string };
    // envelope validation — a missing key must fail loudly, not silently yield an empty market
    if (!json || !Array.isArray(json.tokens)) {
      throw new MarketDataError("response envelope has no tokens array");
    }
    for (const raw of json.tokens) {
      const token = toMarketToken(raw);
      if (token) out.push(token);
    }
    pageToken = json.next_page_token;
    pages++;
  } while (pageToken && pages < 10); // hard cap: 10 × 500 = 5,000 tokens is far beyond the universe

  // Enrich with the official feed map (documented 25 Nov: GET /nav-feeds).
  // Additive metadata — a failure here degrades to tokens without feeds, it
  // never blocks the universe.
  try {
    const feedsRes = await fetcher(`${API_BASE}/nav-feeds`);
    if (feedsRes.ok) {
      const feeds = (await feedsRes.json()) as {
        nav_feeds?: Array<{ contract_address?: string; nav_feed_address?: string }>;
      };
      const byContract = new Map(
        (feeds.nav_feeds ?? [])
          .filter((f) => f.contract_address && f.nav_feed_address)
          .map((f) => [f.contract_address!.toLowerCase(), f.nav_feed_address!]),
      );
      for (const t of out) {
        const feed = byContract.get(t.contract.toLowerCase());
        if (feed) t.navFeedAddress = feed as `0x${string}`;
      }
    }
  } catch {
    // enrichment only
  }
  return out;
}

// ---------------------------------------------------------------------------
// Staleness / verdicts
// ---------------------------------------------------------------------------

/** True when navUpdatedAt is a real timestamp within the 26h bound of `now`. */
export function isNavFresh(navUpdatedAt: string | null, now: Date): boolean {
  if (!navUpdatedAt) return false; // missing data is never fresh
  const t = Date.parse(navUpdatedAt);
  if (Number.isNaN(t)) return false;
  const age = now.getTime() - t;
  // small negative tolerance: a feed timestamp a few seconds ahead of local
  // clock skew is fresh, not stale (review M5)
  return age >= -CLOCK_SKEW_TOLERANCE_MS && age <= STALENESS_BOUND_MS;
}

const CLOCK_SKEW_TOLERANCE_MS = 120_000;

/**
 * Verdict for a holding. PAUSED only ever comes from the token contract
 * read — never from an absent pause flag (v0.9: the REST API returns
 * paused_features on 0 records, and "no data" must not read as "not paused").
 */
export function verdictOf(token: MarketToken, opts: { pausedOnchain?: boolean; now: Date }): Verdict {
  if (opts.pausedOnchain === true) return "PAUSED";
  return isNavFresh(token.navUpdatedAt, opts.now) ? "FRESH" : "STALE";
}

export type BlockedReason =
  | "STALE_FEED"
  | "NO_REFERENCE_PRICE"
  | "PAUSED"
  | "PAUSE_UNKNOWN"
  | "INELIGIBLE"
  | "NO_LIQUIDITY";

/**
 * The gate (workbook §8). Sits BEFORE the committee: a refused buy makes no
 * model call and prepares no transaction — there is no code path from a
 * refused state to a signable transaction.
 *
 * ONE gate, ONE policy (review C1/C2/I3): every caller goes through here.
 * Pause is TRI-STATE and fails CLOSED — unknown (RPC error, missing function)
 * blocks with PAUSE_UNKNOWN, never proceeds (review C2: unknown ≠ not paused).
 * A token WITHOUT a published reference value is refused as NO_REFERENCE_PRICE
 * — its own honest reason, not "stale": only 14 of 138 minted stocks have an
 * official NAV feed, and telling a user "the market is closed" about a token
 * that has never had a feed was a false explanation (audit 29 Nov).
 */
export function buyState(input: {
  navUpdatedAt: string | null;
  pausedOnchain: boolean | null;
  eligible: boolean;
  liquidityOk?: boolean;
  now: Date;
}): { canBuy: boolean; blockedReason: BlockedReason | null } {
  if (!input.eligible) return { canBuy: false, blockedReason: "INELIGIBLE" };
  if (input.pausedOnchain !== false) {
    return { canBuy: false, blockedReason: input.pausedOnchain === true ? "PAUSED" : "PAUSE_UNKNOWN" };
  }
  if (!input.navUpdatedAt) return { canBuy: false, blockedReason: "NO_REFERENCE_PRICE" };
  if (!isNavFresh(input.navUpdatedAt, input.now)) return { canBuy: false, blockedReason: "STALE_FEED" };
  if (input.liquidityOk === false) return { canBuy: false, blockedReason: "NO_LIQUIDITY" };
  return { canBuy: true, blockedReason: null };
}

// ---------------------------------------------------------------------------
// Multiplier-true arithmetic (FR-09) — string in, string out, no float output.
// ---------------------------------------------------------------------------

/**
 * Share-equivalent of a token balance: units × multiplier.
 * `units` is the raw integer balance in base units (as read from the contract).
 * All math is BigInt-scaled; the output is a plain decimal string.
 */
export function shareEquivalent(units: string, decimals: number, multiplier: number): string {
  const u = BigInt(units);
  if (u < 0n) throw new Error("negative balance");
  const mInt = BigInt(Math.round(multiplier * 10 ** NAV_SCALE)); // multiplier as scaled integer
  const scale = BigInt(10 ** NAV_SCALE);
  const den = BigInt(10 ** decimals);
  // value × 10^decimals, rounded to an integer at NAV_SCALE precision:
  const scaled = (u * mInt + scale / 2n) / scale;
  const whole = scaled / den;
  const frac = scaled % den;
  return `${whole}.${frac.toString().padStart(decimals, "0")}`;
}

// ---------------------------------------------------------------------------
// Committee boundary validation (workbook §8 — the non-optional Validate step)
// ---------------------------------------------------------------------------

/**
 * Every ticker the Scout returns is checked against the universe fetched by
 * MarketState; anything not present is dropped silently. A hallucinated ticker
 * can never reach a user.
 */
export function validateShortlist<T extends { symbol: string }>(shortlist: T[], universe: MarketToken[]): T[] {
  // case-insensitive on purpose: models write "nvdac" as often as "NVDAc",
  // and the B20 convention is a lowercase 'c' suffix that must survive
  const known = new Set(universe.map((t) => t.symbol.toLowerCase()));
  return shortlist.filter((c) => known.has(c.symbol.toLowerCase()));
}
