// The ClubView contract — build-workbook §20, amended:
//   v0.9  — PAUSED pill reads contract state, never C1 absence;
//   review — blockedReason adopts the core's BlockedReason union (incl.
//           PAUSE_UNKNOWN, fail-closed), brief carries a real keccak256
//           `briefHash` of the ENGLISH canonical text (09 guide §2/T-L7),
//           and `alternate` is the derived non-en rendering behind the toggle.
// The UI is a pure function of this object. No component computes facts.

export type Verdict = "FRESH" | "STALE" | "PAUSED";

/**
 * The Inspector's evidence bundle (dashboard spec §9, cut to three tabs per doc 10):
 * what was called, how the number was derived, and what to verify on chain.
 * Built server-side from the same facts the view renders — the drawer is a pure
 * function of this object, no client-side fetching (FR-12 keeps holding).
 */
export type Evidence = {
  subject: string;
  calls: Array<{ api: string; endpoint: string; detail: string; link?: string }>;
  derivation: Array<{ label: string; value: string }>;
  proofs: Array<{ label: string; value: string; link?: string; note?: string }>;
};

export type ClubView = {
  club: { id: string; name: string; lang: string; memberCount: number };
  holdings: Array<{
    symbol: string;
    contract: `0x${string}`;
    /** raw summed units behind shareEquivalent — Inspector Derivation input */
    unitsTotal?: string;
    /** token decimals as resolved (API or chain) — Inspector Derivation input */
    decimals?: number | null;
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
  /** Inspector evidence per subject key: `holding:<SYMBOL>` and `brief` */
  evidence?: Record<string, Evidence>;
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
