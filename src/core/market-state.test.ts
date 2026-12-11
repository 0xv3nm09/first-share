// Deterministic unit tests for the market-state core. No network, no models.
import { describe, expect, it } from "vitest";
import {
  buyState,
  fetchUniverse,
  MarketDataError,
  isNavFresh,
  shareEquivalent,
  toMarketToken,
  validateShortlist,
  verdictOf,
  type Fetcher,
  type MarketToken,
} from "./market-state";

const NOW = new Date("2026-11-22T13:30:00Z");

const NVDA: MarketToken = {
  contract: "0xb20000000000000000000078ee7ce2fE4908108C",
  symbol: "NVDAc",
  name: "NVIDIA Corporation",
  decimals: 8,
  isin: "US67066G1040",
  adgmIsin: null,
  multiplier: 1.0005379395763694,
  navPrice: "129.82480034",
  navUpdatedAt: "2026-11-20T23:42:40Z",
  totalSupply: "62019.7",
  firstMintDate: "2026-08-24",
  navFeedAddress: null,
};

const hoursAgo = (h: number) => new Date(NOW.getTime() - h * 3600_000).toISOString();

describe("isNavFresh — the 26h bound (FR-10)", () => {
  it("fresh at 1h, at 25h59m, and exactly at 26h", () => {
    expect(isNavFresh(hoursAgo(1), NOW)).toBe(true);
    expect(isNavFresh(hoursAgo(25 + 59 / 60), NOW)).toBe(true);
    expect(isNavFresh(hoursAgo(26), NOW)).toBe(true);
  });
  it("stale past 26h — the weekend case (dry run B: 43h old)", () => {
    expect(isNavFresh(hoursAgo(26 + 1 / 60), NOW)).toBe(false);
    expect(isNavFresh(hoursAgo(43), NOW)).toBe(false);
  });
  it("missing or unparseable timestamps are never fresh", () => {
    expect(isNavFresh(null, NOW)).toBe(false);
    expect(isNavFresh("not-a-date", NOW)).toBe(false);
  });
  it("a timestamp minutes into the future is clock skew, not stale (review M5)", () => {
    expect(isNavFresh(new Date(NOW.getTime() + 30_000).toISOString(), NOW)).toBe(true);
  });
  it("a timestamp far into the future is not fresh", () => {
    expect(isNavFresh(new Date(NOW.getTime() + 3600_000).toISOString(), NOW)).toBe(false);
  });
});

describe("verdictOf — PAUSED only ever comes from the contract (v0.9)", () => {
  it("FRESH within bound", () => {
    const t = { ...NVDA, navUpdatedAt: hoursAgo(1) };
    expect(verdictOf(t, { now: NOW })).toBe("FRESH");
  });
  it("STALE past bound or without NAV data — absence is never freshness", () => {
    expect(verdictOf(NVDA, { now: NOW })).toBe("STALE"); // real 2026-11-20 timestamp, 37h old
    const noNav = { ...NVDA, navUpdatedAt: null, navPrice: null };
    expect(verdictOf(noNav, { now: NOW })).toBe("STALE");
  });
  it("PAUSED when the onchain read says paused, overriding freshness", () => {
    const t = { ...NVDA, navUpdatedAt: hoursAgo(1) };
    expect(verdictOf(t, { now: NOW, pausedOnchain: true })).toBe("PAUSED");
  });
  it("an absent pause flag never yields PAUSED", () => {
    expect(verdictOf(NVDA, { now: NOW, pausedOnchain: undefined })).toBe("STALE");
  });
});

describe("buyState — the gate sits before the committee (FR-10, FR-11)", () => {
  it("refuses an ineligible user before anything else (UC-07)", () => {
    const s = buyState({ navUpdatedAt: hoursAgo(1), pausedOnchain: false, eligible: false, now: NOW });
    expect(s).toEqual({ canBuy: false, blockedReason: "INELIGIBLE" });
  });
  it("refuses a paused token", () => {
    const s = buyState({ navUpdatedAt: hoursAgo(1), pausedOnchain: true, eligible: true, now: NOW });
    expect(s).toEqual({ canBuy: false, blockedReason: "PAUSED" });
  });
  it("refuses an UNKNOWN pause state — fail closed, never fail open (review C2)", () => {
    const s = buyState({ navUpdatedAt: hoursAgo(1), pausedOnchain: null, eligible: true, now: NOW });
    expect(s).toEqual({ canBuy: false, blockedReason: "PAUSE_UNKNOWN" });
  });
  it("refuses a stale feed with a typed reason — dry run B", () => {
    const s = buyState({ navUpdatedAt: hoursAgo(43), pausedOnchain: false, eligible: true, now: NOW });
    expect(s).toEqual({ canBuy: false, blockedReason: "STALE_FEED" });
  });
  it("refuses a token with NO published reference value as its own reason — not a weekend lie", () => {
    const s = buyState({ navUpdatedAt: null, pausedOnchain: false, eligible: true, now: NOW });
    expect(s).toEqual({ canBuy: false, blockedReason: "NO_REFERENCE_PRICE" });
  });
  it("refuses thin liquidity last", () => {
    const s = buyState({ navUpdatedAt: hoursAgo(1), pausedOnchain: false, eligible: true, liquidityOk: false, now: NOW });
    expect(s).toEqual({ canBuy: false, blockedReason: "NO_LIQUIDITY" });
  });
  it("allows a fresh, eligible, unpaused buy", () => {
    const s = buyState({ navUpdatedAt: hoursAgo(1), pausedOnchain: false, eligible: true, liquidityOk: true, now: NOW });
    expect(s).toEqual({ canBuy: true, blockedReason: null });
  });
});

describe("shareEquivalent — multiplier-true arithmetic (FR-09)", () => {
  it("dry run A: $1 of NVDAc (470 base units) with the live multiplier", () => {
    expect(shareEquivalent("470", 8, 1.0005379395763694)).toBe("0.00000470");
  });
  it("one whole share with dividend-adjusted multiplier", () => {
    expect(shareEquivalent("100000000", 8, 1.0005379395763694)).toBe("1.00053794");
  });
  it("PMc at multiplier 1.5588 — ignoring this is a 55% error", () => {
    expect(shareEquivalent("100000000", 8, 1.558821201905387)).toBe("1.55882120");
  });
  it("zero balance and negative balance", () => {
    expect(shareEquivalent("0", 8, 1.5)).toBe("0.00000000");
    expect(() => shareEquivalent("-1", 8, 1)).toThrow(/negative/);
  });
});

describe("toMarketToken — omitted JSON fields get honest defaults", () => {
  it("maps a full record", () => {
    const t = toMarketToken({
      contract_address: "0xabc",
      symbol: "NVDAc",
      name: "NVIDIA Corporation",
      decimals: 8,
      multiplier: 1.5,
      nav_price: 129.82,
      nav_price_updated_at: "2026-11-22T12:00:00Z",
      total_supply: 62019.7,
      first_mint_date: "2026-08-24",
      isin: "US67066G1040",
    });
    expect(t).toMatchObject({ symbol: "NVDAc", multiplier: 1.5, navPrice: "129.82" });
  });
  it("defaults multiplier to 1, NAV to null; drops records without a contract", () => {
    const t = toMarketToken({ contract_address: "0xabc", symbol: "KOc" });
    expect(t?.multiplier).toBe(1);
    expect(t?.navPrice).toBeNull();
    expect(toMarketToken({ symbol: "NOCONTRACT" })).toBeNull();
  });
});

describe("fetchUniverse — page_size=500, always (v0.9: the default page lies)", () => {
  const tokens = Array.from({ length: 415 }, (_, i) => ({ contract_address: `0x${i}`, symbol: `T${i}c` }));
  const fetcher: Fetcher = async (url) => {
    expect(url).toContain("page_size=500");
    return new Response(JSON.stringify({ tokens }), { status: 200 });
  };
  it("fetches and parses the full universe in one call", async () => {
    const universe = await fetchUniverse(fetcher);
    expect(universe).toHaveLength(415);
    expect(universe[0].symbol).toBe("T0c");
  });
  it("surfaces the service error code from the error contract", async () => {
    const bad: Fetcher = async () =>
      new Response(JSON.stringify({ code: 14, message: "Required data temporarily unavailable" }), { status: 503 });
    // The thrown error's message is the stable, client-safe code; the service
    // code stays in `detail`, which is logged and never returned to a caller.
    const err = await fetchUniverse(bad).then(() => null, (e: unknown) => e);
    expect(err).toBeInstanceOf(MarketDataError);
    expect((err as MarketDataError).message).toBe("MARKET_DATA_UNAVAILABLE");
    expect((err as MarketDataError).detail).toMatch(/14/);
  });
});

describe("validateShortlist — hallucinated tickers never reach a user (FR-06/FR-12)", () => {
  const universe = [NVDA, { ...NVDA, symbol: "AAPLc", contract: "0xb200000000000000000000C2e324d24d7eEcd1fb" as `0x${string}` }];
  it("keeps real tickers, silently drops invented ones", () => {
    const out = validateShortlist([{ symbol: "NVDAc" }, { symbol: "FAKEc" }, { symbol: "AAPLc" }], universe);
    expect(out.map((s) => s.symbol)).toEqual(["NVDAc", "AAPLc"]);
  });
});

describe("fetchUniverse — pagination follows next_page_token (review M1)", () => {
  it("walks all pages and concatenates, then enriches with the feed map", async () => {
    let pagesServed = 0;
    const fetcher: Fetcher = async (url) => {
      if (url.includes("/nav-feeds")) {
        // one of the 1,000 tokens has a configured feed
        return new Response(
          JSON.stringify({ nav_feeds: [{ contract_address: "0x20", nav_feed_address: "0xfeed" }] }),
          { status: 200 },
        );
      }
      pagesServed++;
      const tokens = Array.from({ length: 500 }, (_, i) => ({ contract_address: `0x${pagesServed}${i}`, symbol: `T${pagesServed}${i}c` }));
      return new Response(
        JSON.stringify({ tokens, ...(pagesServed < 2 ? { next_page_token: "page3" } : {}) }),
        { status: 200 },
      );
    };
    const universe = await fetchUniverse(fetcher);
    expect(pagesServed).toBe(2);
    expect(universe).toHaveLength(1000);
    expect(universe.find((t) => t.contract === "0x20")?.navFeedAddress).toBe("0xfeed");
    expect(universe.find((t) => t.contract === "0x21")?.navFeedAddress).toBeNull();
  });

  it("a /nav-feeds failure degrades to tokens without feeds — never blocks the universe", async () => {
    const fetcher: Fetcher = async (url) => {
      if (url.includes("/nav-feeds")) return new Response("boom", { status: 503 });
      return new Response(JSON.stringify({ tokens: [{ contract_address: "0xa", symbol: "TAc" }] }), { status: 200 });
    };
    const universe = await fetchUniverse(fetcher);
    expect(universe).toHaveLength(1);
    expect(universe[0]!.navFeedAddress).toBeNull();
  });

  it("a missing tokens envelope fails loudly, never as an empty market", async () => {
    const fetcher: Fetcher = async () => new Response(JSON.stringify({ oops: true }), { status: 200 });
    const err = await fetchUniverse(fetcher).then(() => null, (e: unknown) => e);
    expect(err).toBeInstanceOf(MarketDataError);
    expect((err as MarketDataError).detail).toMatch(/envelope/);
  });
});
