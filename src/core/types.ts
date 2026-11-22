// The ClubView contract — build-workbook §20.
// The UI is a pure function of this object. No component computes facts.
// (Workbook: "The UI renders from a results JSON.")

export type Verdict = "FRESH" | "STALE" | "PAUSED";

export type ClubView = {
  club: { id: string; name: string; lang: string; memberCount: number };
  holdings: Array<{
    symbol: string;
    contract: `0x${string}`;
    /** from balanceOfUI — a string, never a float */
    shareEquivalent: string;
    /** WAD */
    multiplier: string;
    navPrice: string | null;
    /** ISO UTC */
    navUpdatedAt: string | null;
    verdict: Verdict;
  }>;
  brief: { lang: string; title: string; body: string; factsHash: string } | null;
  proposals: Array<{ id: string; symbol: string; votes: number; closesAt: string }>;
  canBuy: boolean;
  blockedReason: "STALE_FEED" | "PAUSED" | "INELIGIBLE" | "NO_LIQUIDITY" | null;
};
