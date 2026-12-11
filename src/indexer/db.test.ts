// Indexer read-model tests — idempotent upserts, no network, no chain.
import { describe, expect, it } from "vitest";
import {
  getClub,
  getTestDb,
  getBrief,
  isMember,
  listClubs,
  listMembers,
  listProposals,
  recordBuy,
  upsertBrief,
  upsertClub,
  upsertMember,
  upsertProposal,
  upsertVote,
} from "./db";

describe("indexer db — replay-safe upserts", () => {
  it("clubs and members upsert idempotently", () => {
    const db = getTestDb();
    upsertClub(db, { id: 0, name: "First Share Club", lang: "en", creator: "0xa", createdAt: 1, memberCount: 1 });
    upsertClub(db, { id: 0, name: "First Share Club", lang: "en", creator: "0xa", createdAt: 1, memberCount: 2 });
    const club = getClub(db, 0)!;
    expect(club.memberCount).toBe(2);

    upsertMember(db, 0, "0xAAA", 111);
    upsertMember(db, 0, "0xaaa", 222); // same address, different case — one row
    expect(listMembers(db, 0)).toHaveLength(1);
    expect(listMembers(db, 0)[0]!.joinedAt).toBe(111);
    expect(isMember(db, 0, "0xAAA")).toBe(true);
  });

  it("proposals update voteCount in place; votes are one per address (the recount is sync's job)", () => {
    const db = getTestDb();
    upsertProposal(db, { id: 5, clubId: 0, token: "0x1", briefHash: "0xh", proposer: "0xa", closesAt: 99, voteCount: 0 });
    upsertVote(db, 5, "0xB1", 1);
    upsertVote(db, 5, "0xb1", 2); // duplicate, case-insensitive — one row
    const n = db.prepare("SELECT COUNT(*) AS n FROM votes").get() as { n: number };
    expect(n.n).toBe(1);
    // the vote table alone does not touch the proposal; syncRegistry recounts
    // and re-upserts voteCount when it replays the Voted event:
    upsertProposal(db, { id: 5, clubId: 0, token: "0x1", briefHash: "0xh", proposer: "0xa", closesAt: 99, voteCount: n.n });
    const proposals = listProposals(db, 0);
    expect(proposals[0]!.voteCount).toBe(1);
    expect(listProposals(db, 0)).toHaveLength(1);
  });

  it("buys are keyed by tx hash; briefs keyed by club+symbol+lang", () => {
    const db = getTestDb();
    recordBuy(db, { txHash: "0xtx", clubId: 0, member: "0xm", symbol: "NVDAc", usdCents: 100, shareEquivalent: "0.0000047", at: 1 });
    recordBuy(db, { txHash: "0xtx", clubId: 0, member: "0xm", symbol: "NVDAc", usdCents: 100, shareEquivalent: "0.0000047", at: 2 });
    const buys = db.prepare("SELECT COUNT(*) AS n FROM buys").get() as { n: number };
    expect(buys.n).toBe(1);

    upsertBrief(db, { clubId: 0, symbol: "NVDAc", lang: "en", title: "t", body: "b", factsHash: "f", createdAt: 1, briefHash: "0xh1" });
    upsertBrief(db, { clubId: 0, symbol: "NVDAc", lang: "en", title: "t2", body: "b2", factsHash: "f2", createdAt: 2, briefHash: "0xh1", sourceHash: "0xh1" });
    expect(getBrief(db, 0, "NVDAc", "en")!.title).toBe("t2");
    expect(getBrief(db, 0, "NVDAc", "ur")).toBeNull(); // single language: only the en canonical exists
  });

  it("leaderboard orders by member count", () => {
    const db = getTestDb();
    upsertClub(db, { id: 0, name: "A", lang: "en", creator: "0xa", createdAt: 1, memberCount: 5 });
    upsertClub(db, { id: 1, name: "B", lang: "en", creator: "0xb", createdAt: 2, memberCount: 14 });
    const rows = listClubs(db);
    expect(rows[0]!.id).toBe(1);
  });
});
