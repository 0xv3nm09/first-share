// Indexer sync — reads ClubRegistry events from Base and upserts them into the
// read model (workbook §7 Zone 3; solidity guide §9 "index events; treat chain
// reads as eventually consistent"). Idempotent: safe to re-run any time.
import { createPublicClient, http, type Address } from "viem";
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
};

export async function syncRegistry(cfg: RegistryConfig): Promise<SyncResult> {
  const db = getDb();
  const client = createPublicClient({ chain: base, transport: http(cfg.rpcUrl) });

  const lastSynced = getMeta(db, "lastSyncedBlock");
  const fromBlock = lastSynced ? BigInt(lastSynced) + 1n : cfg.fromBlock;
  const toBlock = await client.getBlockNumber();
  if (toBlock < fromBlock) {
    return { fromBlock: fromBlock.toString(), toBlock: toBlock.toString(), clubs: 0, joins: 0, proposals: 0, votes: 0 };
  }

  const logs = await client.getContractEvents({
    address: cfg.address,
    abi: CLUB_REGISTRY_ABI,
    fromBlock,
    toBlock,
  });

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

  setMeta(db, "lastSyncedBlock", toBlock.toString());
  return {
    fromBlock: fromBlock.toString(),
    toBlock: toBlock.toString(),
    clubs,
    joins,
    proposals,
    votes,
  };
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
