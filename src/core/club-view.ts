// ClubView builder — composes the read model into the object the UI renders.
// Deterministic: DB (indexer) + market state + on-chain balance reads. No model
// client imports (FR-12 boundary, enforced by ESLint).
//
// Pre-deploy demo mode: when REGISTRY_ADDRESS is unset, builders fall back to the
// seeded demo fixture so every page is alive (workbook §6 cold start).
import { createPublicClient, http, type Address } from "viem";
import { base } from "viem/chains";
import {
  buyState,
  fetchUniverse,
  shareEquivalent,
  verdictOf,
  type MarketToken,
} from "./market-state";
import { readPausedFor, readDecimalsFor } from "./pause";
import type { ClubView } from "./types";
import { getDb, getClub, listClubs, listMembers, listProposals, getBrief, type ClubRow } from "@/indexer/db";
import { registryConfigFromEnv } from "./registry";
import demoFixture from "@/data/fixtures/demo-club.json";

const ERC20_BALANCE_ABI = [
  {
    type: "function",
    name: "balanceOf",
    stateMutability: "view",
    inputs: [{ name: "", type: "address" }],
    outputs: [{ type: "uint256" }],
  },
] as const;

export function registryConfigured(): boolean {
  return registryConfigFromEnv() != null;
}

export function isDemoMode(): boolean {
  return !registryConfigured();
}

type HoldingToken = { token: Address; symbol: string | null };

/** Tokens a club's members could hold: the distinct tokens ever proposed (buys target proposals). */
function holdingTokensFor(clubId: number): HoldingToken[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT DISTINCT token FROM proposals WHERE clubId = ? ORDER BY id ASC")
    .all(clubId) as unknown as Array<{ token: string }>;
  return rows.map((r) => ({ token: r.token as Address, symbol: null }));
}

/** Resolve symbols for token contracts from the live universe. */
function symbolFor(token: string, universe: MarketToken[]): string {
  const t = universe.find((u) => u.contract.toLowerCase() === token.toLowerCase());
  return t?.symbol ?? "UNKNOWN";
}

async function readBalances(rpcUrl: string, token: Address, members: string[]): Promise<bigint[]> {
  if (members.length === 0) return [];
  const client = createPublicClient({ chain: base, transport: http(rpcUrl) });
  const results = await client.multicall({
    contracts: members.map((m) => ({ address: token, abi: ERC20_BALANCE_ABI, functionName: "balanceOf", args: [m as Address] }) as const),
    allowFailure: false,
  });
  // allowFailure: false → every entry is the raw value
  return results as bigint[];
}

export async function buildClubView(clubId: number, now = new Date()): Promise<ClubView> {
  if (isDemoMode()) return demoFixture as ClubView;

  const cfg = registryConfigFromEnv()!;
  const db = getDb();
  const club = getClub(db, clubId);
  if (!club) throw new Error(`no such club ${clubId} — sync the indexer first`);
  const members = listMembers(db, clubId);
  const proposals = listProposals(db, clubId);
  const universe = await fetchUniverse();

  // Holdings: sum every member's raw balance per token, then apply the CURRENT
  // multiplier in our own string math (FR-09). The multiplier is never cached.
  // All token reads run in parallel — a club page must render fast on 3G (FR-15).
  const tokens = holdingTokensFor(clubId);
  const built = await Promise.all(
    tokens.map(async (t) => {
      const balances = await readBalances(cfg.rpcUrl, t.token, members.map((m) => m.address as Address));
      const totalUnits = balances.reduce((a, b) => a + b, 0n);
      const market = universe.find((u) => u.contract.toLowerCase() === t.token.toLowerCase());
      const symbol = symbolFor(t.token, universe);
      const multiplier = market?.multiplier ?? 1;
      // review M3: the API omitting decimals means UNKNOWN — read the chain
      const decimals = market?.decimals ?? (await readDecimalsFor(t.token, cfg.rpcUrl));
      // review C3: pause state feeds the verdict — PAUSED is now reachable,
      // read from the contract's real pausedFeatures() surface
      const paused = await readPausedFor(t.token, cfg.rpcUrl);
      const shareEquivalentValue =
        decimals != null ? shareEquivalent(totalUnits.toString(), decimals, multiplier) : "—";
      const holding = {
        symbol,
        contract: t.token,
        unitsTotal: totalUnits.toString(),
        decimals,
        shareEquivalent: shareEquivalentValue,
        multiplier: String(multiplier),
        navPrice: market?.navPrice ?? null,
        navUpdatedAt: market?.navUpdatedAt ?? null,
        verdict: verdictOf(market ?? { ...EMPTY_TOKEN, symbol, contract: t.token, decimals }, {
          now,
          pausedOnchain: paused ?? undefined,
        }),
      };
      // evidence assembled where the facts were produced — the drawer renders it
      const evidence = buildHoldingEvidence({
        symbol,
        contract: t.token,
        members: members.length,
        unitsTotal: totalUnits.toString(),
        decimals,
        multiplier,
        market,
        paused,
      });
      return { holding, evidence };
    }),
  );
  const holdings = built.map((b) => b.holding);
  const evidenceMap = Object.fromEntries(built.map((b) => [`holding:${b.holding.symbol}`, b.evidence]));

  // Leading open proposal drives the buy state.
  const open = proposals.filter((p) => p.closesAt * 1000 > now.getTime());
  const leading = open.sort((a, b) => b.voteCount - a.voteCount)[0];
  let canBuy = false;
  let blockedReason: ClubView["blockedReason"] = null;
  if (leading) {
    const market = universe.find((u) => u.contract.toLowerCase() === leading.token.toLowerCase());
    const paused = await readPausedFor(leading.token as Address, cfg.rpcUrl);
    const state = buyState({
      navUpdatedAt: market?.navUpdatedAt ?? null,
      pausedOnchain: paused, // tri-state, fail closed — same gate as the buy route
      eligible: true, // eligibility is per-user, applied in /api/buy-intent
      now,
    });
    canBuy = state.canBuy;
    blockedReason = state.blockedReason;
  }

  const briefSymbol = leading ? symbolFor(leading.token, universe) : holdings[0]?.symbol;
  const briefRow = briefSymbol ? getBrief(db, clubId, briefSymbol, "en") : null; // EN canonical (09 guide §2)
  const altRow = briefSymbol ? getBrief(db, clubId, briefSymbol, club.lang) : null;

  return {
    club: { id: String(clubId), name: club.name, lang: club.lang, memberCount: club.memberCount },
    holdings,
    brief: briefRow
      ? {
          lang: briefRow.lang,
          title: briefRow.title,
          body: briefRow.body,
          briefHash: briefRow.briefHash ?? "",
          factsHash: briefRow.factsHash,
        }
      : null,
    alternate:
      altRow && altRow.lang !== "en"
        ? {
            lang: altRow.lang,
            title: altRow.title,
            body: altRow.body,
            sourceHash: altRow.sourceHash ?? "",
          }
        : null,
    proposals: proposals.map((p) => ({
      id: String(p.id),
      symbol: symbolFor(p.token, universe),
      votes: p.voteCount,
      closesAt: new Date(p.closesAt * 1000).toISOString(),
    })),
    evidence: evidenceMap,
    canBuy,
    blockedReason,
  };
}

import type { Evidence } from "./types";

/** Assemble the Inspector bundle for one holding from the facts already produced. */
function buildHoldingEvidence(i: {
  symbol: string;
  contract: Address;
  members: number;
  unitsTotal: string;
  decimals: number | null;
  multiplier: number;
  market: MarketToken | undefined;
  paused: boolean | null;
}): Evidence {
  const nav = i.market?.navPrice ?? null;
  const navAt = i.market?.navUpdatedAt ?? null;
  const calls: Evidence["calls"] = [
    {
      api: "Coinbase Tokenized Stocks API",
      endpoint: "GET /v1/tokenized-stocks?page_size=500",
      detail: i.market
        ? `root record for ${i.symbol}: multiplier ${i.multiplier}, NAV ${nav ?? "none"}, updated ${navAt ?? "never"}`
        : `no root record — token resolved from the registry only`,
    },
    {
      api: "Base RPC",
      endpoint: `eth_call balanceOf ×${i.members} (multicall) @ ${i.contract}`,
      detail: `summed ${i.members} member balances → ${i.unitsTotal} raw units`,
      link: `https://basescan.org/token/${i.contract}`,
    },
    {
      api: "Base RPC",
      endpoint: "eth_call pausedFeatures()",
      detail:
        i.paused === true
          ? "paused features present — token refused"
          : i.paused === false
            ? "no paused features — token tradeable"
            : "could not confirm — gate refuses rather than guess",
    },
  ];
  if (i.decimals == null) {
    calls.push({ api: "Base RPC", endpoint: "eth_call decimals()", detail: "no decimals available — share-equivalent withheld rather than mis-scaled" });
  } else {
    calls.push({ api: "Base RPC", endpoint: "eth_call decimals()", detail: `decimals ${i.decimals}${i.market?.decimals == null ? " (read on chain — the API omitted it)" : ""}` });
  }

  const derivation: Evidence["derivation"] = [
    { label: "Σ member balances (raw units)", value: i.unitsTotal },
    { label: "Multiplier (current)", value: String(i.multiplier) },
    { label: "Decimals", value: i.decimals != null ? String(i.decimals) : "unknown" },
    {
      label: "Formula",
      value:
        i.decimals != null
          ? `units × multiplier ÷ 10^decimals = ${i.unitsTotal} × ${i.multiplier} ÷ 10^${i.decimals}`
          : "withheld — decimals unknown",
    },
  ];

  const proofs: Evidence["proofs"] = [
    {
      label: "Token contract (B20)",
      value: i.contract,
      link: `https://basescan.org/token/${i.contract}`,
      note: "real ERC-20 issued under Coinbase Onchain SPV Ltd (ADGM)",
    },
  ];
  if (i.market?.navFeedAddress) {
    proofs.push({
      label: "Official NAV feed (Chainlink)",
      value: i.market.navFeedAddress,
      note: "the reference value above is this feed's last published answer",
    });
  } else {
    proofs.push({
      label: "Official NAV feed",
      value: "none configured",
      note: "no feed → no reference price → the gate refuses a buy for this token",
    });
  }
  if (nav && navAt) {
    proofs.push({ label: "NAV freshness", value: `${nav} @ ${navAt} (${Math.floor((Date.now() - Date.parse(navAt)) / 3600_000)}h ago, bound 26h)` });
  }
  return { subject: `${i.symbol} holding`, calls, derivation, proofs };
}

export type LeaderRow = { id: string; name: string; lang: string; memberCount: number; buys: number };

export function buildLeaderboard(): LeaderRow[] {
  const db = getDb();
  const clubs: ClubRow[] = listClubs(db);
  return clubs.map((c) => {
    const buys = db.prepare("SELECT COUNT(*) AS n FROM buys WHERE clubId = ?").get(c.id) as { n: number };
    return {
      id: String(c.id),
      name: c.name,
      lang: c.lang,
      memberCount: c.memberCount,
      buys: buys.n,
    };
  });
}


const EMPTY_TOKEN: MarketToken = {
  contract: "0x",
  symbol: "?",
  name: "?",
  decimals: null,
  isin: null,
  adgmIsin: null,
  multiplier: 1,
  navPrice: null,
  navUpdatedAt: null,
  totalSupply: null,
  firstMintDate: null,
  navFeedAddress: null,
};

// re-export for the route handlers
export { listClubs };
