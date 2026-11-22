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
  const tokens = holdingTokensFor(clubId);
  const holdings: ClubView["holdings"] = [];
  for (const t of tokens) {
    const balances = await readBalances(cfg.rpcUrl, t.token, members.map((m) => m.address as Address));
    const totalUnits = balances.reduce((a, b) => a + b, 0n);
    const market = universe.find((u) => u.contract.toLowerCase() === t.token.toLowerCase());
    const symbol = symbolFor(t.token, universe);
    const multiplier = market?.multiplier ?? 1;
    holdings.push({
      symbol,
      contract: t.token,
      shareEquivalent: shareEquivalent(totalUnits.toString(), market?.decimals ?? 8, multiplier),
      multiplier: String(multiplier),
      navPrice: market?.navPrice ?? null,
      navUpdatedAt: market?.navUpdatedAt ?? null,
      verdict: verdictOf(market ?? { ...EMPTY_TOKEN, symbol, contract: t.token }, { now }),
    });
  }

  // Leading open proposal drives the buy state.
  const open = proposals.filter((p) => p.closesAt * 1000 > now.getTime());
  const leading = open.sort((a, b) => b.voteCount - a.voteCount)[0];
  let canBuy = false;
  let blockedReason: ClubView["blockedReason"] = null;
  if (leading) {
    const market = universe.find((u) => u.contract.toLowerCase() === leading.token.toLowerCase());
    const paused = await readPaused(cfg.rpcUrl, leading.token as Address);
    const state = buyState({
      navUpdatedAt: market?.navUpdatedAt ?? null,
      pausedOnchain: paused === true,
      eligible: true, // eligibility is per-user, applied in /api/buy-intent
      now,
    });
    canBuy = state.canBuy;
    blockedReason = state.blockedReason;
  }

  const briefSymbol = leading ? symbolFor(leading.token, universe) : holdings[0]?.symbol;
  const brief = briefSymbol ? getBrief(db, clubId, briefSymbol, club.lang) : null;

  return {
    club: { id: String(clubId), name: club.name, lang: club.lang, memberCount: club.memberCount },
    holdings,
    brief: brief
      ? { lang: brief.lang, title: brief.title, body: brief.body, factsHash: brief.factsHash }
      : null,
    proposals: proposals.map((p) => ({
      id: String(p.id),
      symbol: symbolFor(p.token, universe),
      votes: p.voteCount,
      closesAt: new Date(p.closesAt * 1000).toISOString(),
    })),
    canBuy,
    blockedReason,
  };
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

async function readPaused(rpcUrl: string, token: Address): Promise<boolean | null> {
  try {
    const client = createPublicClient({ chain: base, transport: http(rpcUrl) });
    const paused = (await client.readContract({
      address: token,
      abi: [
        {
          type: "function",
          name: "paused",
          stateMutability: "view",
          inputs: [],
          outputs: [{ type: "bool" }],
        },
      ] as const,
      functionName: "paused",
    })) as boolean;
    return paused;
  } catch {
    return null; // unknown — v0.9 rule: never read absence as "not paused"
  }
}

const EMPTY_TOKEN: MarketToken = {
  contract: "0x",
  symbol: "?",
  name: "?",
  decimals: 8,
  isin: null,
  adgmIsin: null,
  multiplier: 1,
  navPrice: null,
  navUpdatedAt: null,
  totalSupply: null,
  firstMintDate: null,
};

// re-export for the route handlers
export { listClubs };
