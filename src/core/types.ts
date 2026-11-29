// The ClubView contract — build-workbook §20, amended:
//   v0.9  — PAUSED pill reads contract state, never C1 absence;
//   review — blockedReason adopts the core's BlockedReason union (incl.
//           PAUSE_UNKNOWN, fail-closed), brief carries a real keccak256
//           `briefHash` of the ENGLISH canonical text (09 guide §2/T-L7),
//           and `alternate` is the derived non-en rendering behind the toggle.
// The UI is a pure function of this object. No component computes facts.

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
  brief: {
    lang: string;
    title: string;
    body: string;
    /** keccak256 of the ENGLISH canonical brief — the on-chain commitment */
    briefHash: string;
    /** identifies the fact set the brief was rendered from (not the commitment) */
    factsHash: string;
  } | null;
  /** derived non-en rendering; sourceHash must match brief.briefHash or it renders stale-flagged */
  alternate?: {
    lang: string;
    title: string;
    body: string;
    sourceHash: string;
  } | null;
  proposals: Array<{ id: string; symbol: string; votes: number; closesAt: string }>;
  canBuy: boolean;
  blockedReason:
    | "STALE_FEED"
    | "NO_REFERENCE_PRICE"
    | "PAUSED"
    | "PAUSE_UNKNOWN"
    | "INELIGIBLE"
    | "NO_LIQUIDITY"
    | null;
  /**
   * Present only on replayed fixtures: the moment this view was captured (ISO UTC).
   * Ages, verdicts and refusal copy render AS OF this moment, never against the wall
   * clock — a weekend replay must not tell a Wednesday visitor the market is closed.
   */
  replayAt?: string;
};
