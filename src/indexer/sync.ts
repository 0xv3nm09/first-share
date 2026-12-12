// Indexer sync — reads ClubRegistry events from Base and upserts them into the
// read model (workbook §7 Zone 3; solidity guide §9 "index events; treat chain
// reads as eventually consistent"). Idempotent: safe to re-run any time.
import { createPublicClient, http, fallback, type Address } from "viem";
import { base } from "viem/chains";
import {
  getDb,
  setMeta,
  getMeta,
  upsertClub,
  upsertMember,
  upsertProposal,
  upsertVote,
  type ProposalRow,
} from "./db";
import { CLUB_REGISTRY_ABI, type RegistryConfig } from "@/core/registry";

export type SyncResult = {
  fromBlock: string;
  toBlock: string;
  clubs: number;
  joins: number;
  proposals: number;
  votes: number;
  /** false when the per-invocation budget ran out before reaching head */
  caughtUp?: boolean;
  /** how many blocks still unscanned — surfaced on /stack rather than hidden */
  behindBlocks?: number;
};

/**
 * Tuning, because the defaults are sized for a free public RPC and a free
 * public RPC cannot keep up with this chain.
 *
 * Base produces a block roughly every 2 seconds — about 43,200 a day. Scanning
 * from the deploy block in 100-block windows with a 300 ms pause between them
 * costs ~430 requests and over two minutes of sleeping per DAY of elapsed
 * chain, and it grows every day. On an ephemeral filesystem (Vercel), where a
 * cold instance has no database to resume from, that work restarts on every
 * cold start and never converges.
 *
 * So: the window and the pause are configurable, and the work done per
 * invocation is BOUNDED. A partial sync was already safe — meta only advances
 * to the last contiguous successful window — so stopping early is a shorter
 * sync, never a wrong one, and the next call resumes from there.
 *
 * With a provider that allows wide ranges (set INDEXER_WINDOW=10000 and
 * INDEXER_SYNC_DELAY_MS=0), the same gap is a handful of requests.
 */
const WINDOW_BLOCKS = BigInt(process.env.INDEXER_WINDOW ?? "100");
const SYNC_DELAY_MS = Number(process.env.INDEXER_SYNC_DELAY_MS ?? "300");
const MAX_WINDOWS = Number(process.env.INDEXER_MAX_WINDOWS ?? "40");
const RESYNC_AFTER_MS = Number(process.env.INDEXER_RESYNC_MS ?? "15000");

/** In-process memo: one instance serving many requests syncs once, not once
 *  per request. Does not survive a cold start, and is not meant to. */
let lastRun: { at: number; result: SyncResult } | null = null;

// Background-friendly: concurrent callers share one run, and a successful sync
// within the last 60 s short-circuits so page loads never block on 100+ RPC windows.
let inflight: Promise<SyncResult> | null = null;
let lastOk = 0;
const THROTTLE_MS = 60_000;

export function syncRegistry(cfg: RegistryConfig): Promise<SyncResult> {
  if (inflight) return inflight;
  if (Date.now() - lastOk < THROTTLE_MS) {
    return Promise.resolve({ fromBlock: "cached", toBlock: "cached", clubs: 0, joins: 0, proposals: 0, votes: 0 });
  }
  inflight = runSync(cfg)
    .then((r) => { lastOk = Date.now(); return r; })
    .finally(() => { inflight = null; });
  return inflight;
}

/**
 * Read the registry's CURRENT state directly, instead of deriving it from a
 * scan of history.
 *
 * This exists because the log scan cannot win the race it was in. Base is
 * producing blocks far faster than one every two seconds — between the deploy
 * at 69147077 and club 1 at ~69369209, roughly fifteen hours of wall clock,
 * the chain advanced ~222,000 blocks: about a quarter of a second per block,
 * on the order of 360,000 blocks a day. At a 100-block window that is ~3,600
 * requests for a single day of chain. With a per-invocation budget of 450
 * windows a cold instance covers 45,000 blocks — roughly three hours — and on
 * an ephemeral filesystem every cold start begins again at the deploy block.
 * It therefore could never reach club 1, which is exactly what production
 * showed: two clubs on chain, one in /api/clubs, the newer one invisible.
 *
 * The registry keeps its state in storage and exposes it: clubCount, getClub,
 * proposalCount, getProposal. Reading that is O(clubs + proposals) calls —
 * six, today — and it is current however far behind the scan is. So current
 * state now comes from state, and the event scan is demoted to what only it
 * can provide: per-member join records and timestamps.
 */
/** One place that builds the RPC client, so its exact type can be named. */
function registryClient(cfg: RegistryConfig) {
  return createPublicClient({
    chain: base,
    transport: fallback([
    http(cfg.rpcUrl),
    http('https://base-pokt.nodies.app'), // keyless, allows 100-block getLogs
    http('https://base.drpc.org'),
    ]),
  });
}
type RegistryClient = ReturnType<typeof registryClient>;

/**
 * The fast path, exported so a page can AWAIT it.
 *
 * reconcileFromState is ~6 RPC calls and finishes in well under a second, so
 * there is no reason for a page to render an empty table while it runs. The
 * slow part is the historical log scan, and only that needs backgrounding.
 * Previously /clubs did `void syncRegistry(...)` and then read the database on
 * the next line: on a cold instance it always read an empty one, and since
 * /tmp is ephemeral and instances are not shared, the "next visit" could land
 * on another cold instance and do the same thing again — which is why the page
 * sat on "syncing…" indefinitely while /api/clubs, which awaits, had data.
 */
export async function syncState(cfg: RegistryConfig): Promise<{ clubs: number; proposals: number }> {
  const db = getDb();
  const out = await reconcileFromState(registryClient(cfg), cfg, db);
  setMeta(db, "lastStateSyncAt", String(Date.now()));
  return out;
}

/** What the read model knows about its own freshness, for display. */
export function syncStatus(): { lastBlock: string | null; lastStateSyncAt: number | null } {
  const db = getDb();
  const at = getMeta(db, "lastStateSyncAt");
  return {
    lastBlock: getMeta(db, "lastSyncedBlock"),
    lastStateSyncAt: at ? Number(at) : null,
  };
}

async function reconcileFromState(
  client: RegistryClient,
  cfg: RegistryConfig,
  db: ReturnType<typeof getDb>,
): Promise<{ clubs: number; proposals: number }> {
  const clubCount = Number(
    await client.readContract({ address: cfg.address, abi: CLUB_REGISTRY_ABI, functionName: "clubCount" }),
  );
  for (let id = 0; id < clubCount; id++) {
    const c = await client.readContract({
      address: cfg.address,
      abi: CLUB_REGISTRY_ABI,
      functionName: "getClub",
      args: [BigInt(id)],
    });
    const createdAt = Number(c.createdAt);
    upsertClub(db, {
      id,
      name: c.name,
      lang: c.lang || "en",
      creator: c.creator,
      createdAt,
      memberCount: Number(c.memberCount),
    });
    // The creator is always a member; the event scan fills in the others.
    upsertMember(db, id, c.creator, createdAt);
  }

  const proposalCount = Number(
    await client.readContract({ address: cfg.address, abi: CLUB_REGISTRY_ABI, functionName: "proposalCount" }),
  );
  for (let id = 0; id < proposalCount; id++) {
    const pr = await client.readContract({
      address: cfg.address,
      abi: CLUB_REGISTRY_ABI,
      functionName: "getProposal",
      args: [BigInt(id)],
    });
    upsertProposal(db, {
      id,
      clubId: Number(pr.clubId),
      token: pr.token,
      briefHash: pr.briefHash,
      proposer: pr.proposer,
      closesAt: Number(pr.closesAt),
      voteCount: Number(pr.voteCount),
    });
  }
  return { clubs: clubCount, proposals: proposalCount };
}

async function runSync(cfg: RegistryConfig): Promise<SyncResult> {
  if (lastRun && Date.now() - lastRun.at < RESYNC_AFTER_MS) return lastRun.result;
  const db = getDb();
  const client = registryClient(cfg);

  // Current state first: cheap, authoritative, and independent of how far the
  // log scan has got. If the scan below fails or runs out of budget, the club
  // list is still correct.
  let stateClubs = 0;
  let stateProposals = 0;
  try {
    const st = await reconcileFromState(client, cfg, db);
    stateClubs = st.clubs;
    stateProposals = st.proposals;
  } catch {
    /* fall through to the event scan; it is the older, slower path */
  }

  const lastSynced = getMeta(db, "lastSyncedBlock");
  const fromBlock = lastSynced ? BigInt(lastSynced) + 1n : cfg.fromBlock;
  const toBlock = await client.getBlockNumber();
  if (toBlock < fromBlock) {
    const r: SyncResult = { fromBlock: fromBlock.toString(), toBlock: toBlock.toString(), clubs: stateClubs, joins: 0, proposals: stateProposals, votes: 0, caughtUp: true, behindBlocks: 0 };
    lastRun = { at: Date.now(), result: r };
    return r;
  }

  // Chunked log fetch — free public RPCs cap getLogs ranges (drpc: 100 blocks)
  // and the public default rate-limits bursts. Per-window failure is tolerated:
  // meta only advances to the last contiguous successful window, so a partial
  // sync is a *shorter* sync, never a wrong one.
  const WINDOW = WINDOW_BLOCKS;
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  let windowsUsed = 0;
  const logs: Array<{ eventName: string; args: Record<string, unknown>; blockNumber: bigint }> = [];
  let safeTo = fromBlock;
  for (let start = fromBlock; start <= toBlock; start += WINDOW) {
    // Bounded work per invocation: never risk the serverless timeout. What is
    // not covered now is covered by the next call, which resumes from safeTo.
    if (windowsUsed >= MAX_WINDOWS) break;
    windowsUsed++;
    const end = start + WINDOW - 1n > toBlock ? toBlock : start + WINDOW - 1n;
    let done = false;
    for (const wait of [0, 1200, 3000]) {
      try {
        if (wait) await sleep(wait);
        const windowLogs = (await client.getContractEvents({
          address: cfg.address,
          abi: CLUB_REGISTRY_ABI,
          fromBlock: start,
          toBlock: end,
        })) as Array<{ eventName: string; args: Record<string, unknown>; blockNumber: bigint }>;
        logs.push(...windowLogs);
        safeTo = end;
        done = true;
        if (SYNC_DELAY_MS > 0) await sleep(SYNC_DELAY_MS); // free RPCs rate-limit per second
        break;
      } catch {
        /* retry with backoff; after the last attempt, stop at the last safe block */
      }
    }
    if (!done) break; // partial sync is a *shorter* sync, never a wrong one
  }
  const effectiveTo = safeTo;

  let clubs = 0;
  let joins = 0;
  let proposals = 0;
  let votes = 0;

  for (const log of logs) {
    const name = log.eventName;
    const args = log.args as Record<string, unknown>;
    const blockTime = await blockTimestamp(client, log.blockNumber);
    if (name === "ClubCreated") {
      const id = Number(args.clubId);
      const creator = args.creator as Address;
      const lang = String(args.lang ?? "en");
      const nameStr = String(args.name ?? "");
      // memberCount authoritative via getClub; event carries no count
      const memberCount = 1;
      try {
        const club = (await client.readContract({
          address: cfg.address,
          abi: CLUB_REGISTRY_ABI,
          functionName: "getClub",
          args: [BigInt(id)],
        })) as { name: string; lang: string; creator: string; createdAt: bigint; memberCount: number };
        upsertClub(db, {
          id,
          name: club.name || nameStr,
          lang: club.lang || lang,
          creator: club.creator.toLowerCase(),
          createdAt: Number(club.createdAt),
          memberCount: Number(club.memberCount),
        });
      } catch {
        upsertClub(db, {
          id,
          name: nameStr,
          lang,
          creator: creator.toLowerCase(),
          createdAt: blockTime,
          memberCount,
        });
      }
      clubs++;
    } else if (name === "Joined") {
      upsertMember(db, Number(args.clubId), args.member as string, blockTime);
      joins++;
    } else if (name === "Proposed") {
      const row: ProposalRow = {
        id: Number(args.proposalId),
        clubId: Number(args.clubId),
        token: args.token as string,
        briefHash: args.briefHash as string,
        proposer: args.proposer as string,
        closesAt: Number(args.closesAt),
        voteCount: 0,
      };
      upsertProposal(db, row);
      proposals++;
    } else if (name === "Voted") {
      upsertVote(db, Number(args.proposalId), args.voter as string, blockTime);
      // voteCount via recount of votes table — the event carries no count
      const n = db.prepare("SELECT COUNT(*) AS n FROM votes WHERE proposalId = ?").get(Number(args.proposalId)) as {
        n: number;
      };
      const p = db.prepare("SELECT * FROM proposals WHERE id = ?").get(Number(args.proposalId)) as
        | ProposalRow
        | undefined;
      if (p) upsertProposal(db, { ...p, voteCount: n.n });
      votes++;
    }
  }

  setMeta(db, "lastSyncedBlock", effectiveTo.toString());
  const result: SyncResult = {
    fromBlock: fromBlock.toString(),
    toBlock: effectiveTo.toString(),
    // Report what the read model actually holds, which is the state read, not
    // only what this window of logs happened to contain.
    clubs: Math.max(clubs, stateClubs),
    joins,
    proposals: Math.max(proposals, stateProposals),
    votes,
    caughtUp: effectiveTo >= toBlock,
    behindBlocks: Number(toBlock - effectiveTo),
  };
  lastRun = { at: Date.now(), result };
  return result;
}

const tsCache = new Map<bigint, number>();

async function blockTimestamp(
  client: { getBlock: (args: { blockNumber: bigint }) => Promise<{ timestamp: bigint }> },
  blockNumber: bigint,
): Promise<number> {
  const cached = tsCache.get(blockNumber);
  if (cached) return cached;
  const block = await client.getBlock({ blockNumber });
  const ts = Number(block.timestamp) * 1000;
  tsCache.set(blockNumber, ts);
  return ts;
}
