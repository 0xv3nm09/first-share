// Indexer database — SQLite via node:sqlite (workbook §9: "SQLite, Postgres rejected").
// Single process, no infra. The chain is the source of truth; this is a read model.
// Idempotent: every upsert can be replayed from events without duplication.
import { DatabaseSync } from "node:sqlite";
import type { Address } from "viem";

let db: DatabaseSync | null = null;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS meta (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS clubs (
  id          INTEGER PRIMARY KEY,
  name        TEXT NOT NULL,
  lang        TEXT NOT NULL,
  creator     TEXT NOT NULL,
  createdAt   INTEGER NOT NULL,
  memberCount INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS members (
  clubId   INTEGER NOT NULL,
  address  TEXT NOT NULL,
  joinedAt INTEGER NOT NULL,
  PRIMARY KEY (clubId, address)
);
CREATE TABLE IF NOT EXISTS proposals (
  id        INTEGER PRIMARY KEY,
  clubId    INTEGER NOT NULL,
  token     TEXT NOT NULL,
  briefHash TEXT NOT NULL,
  proposer  TEXT NOT NULL,
  closesAt  INTEGER NOT NULL,
  voteCount INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS votes (
  proposalId INTEGER NOT NULL,
  address    TEXT NOT NULL,
  votedAt    INTEGER NOT NULL,
  PRIMARY KEY (proposalId, address)
);
CREATE TABLE IF NOT EXISTS buys (
  txHash    TEXT PRIMARY KEY,
  clubId    INTEGER NOT NULL,
  member    TEXT NOT NULL,
  symbol    TEXT NOT NULL,
  usdCents  INTEGER NOT NULL,
  shareEquivalent TEXT NOT NULL,
  at        INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS briefs (
  clubId     INTEGER NOT NULL,
  symbol     TEXT NOT NULL,
  lang       TEXT NOT NULL,
  title      TEXT NOT NULL,
  body       TEXT NOT NULL,
  factsHash  TEXT NOT NULL,
  createdAt  INTEGER NOT NULL,
  briefHash  TEXT,                                  -- keccak256 of the EN canonical (the commitment)
  sourceLang TEXT NOT NULL DEFAULT 'en',            -- 09 guide §2: en is canonical, others derive
  sourceHash TEXT,                                  -- must match the en row's briefHash or render stale-flagged
  PRIMARY KEY (clubId, symbol, lang)
);
`;

// older db files predate the brief-commitment columns; add them in place
function migrateBriefs(d: DatabaseSync): void {
  const cols = d.prepare("PRAGMA table_info(briefs)").all() as Array<{ name: string }>;
  const names = new Set(cols.map((c) => c.name));
  if (!names.has("briefHash")) d.exec("ALTER TABLE briefs ADD COLUMN briefHash TEXT");
  if (!names.has("sourceLang")) d.exec("ALTER TABLE briefs ADD COLUMN sourceLang TEXT NOT NULL DEFAULT 'en'");
  if (!names.has("sourceHash")) d.exec("ALTER TABLE briefs ADD COLUMN sourceHash TEXT");
}

export function getDb(path = process.env.INDEXER_DB ?? "hissa-indexer.db"): DatabaseSync {
  if (!db) {
    db = new DatabaseSync(path);
    db.exec(SCHEMA);
    migrateBriefs(db);
  }
  return db;
}

/** Only for tests: hand back a fresh in-memory store. */
export function getTestDb(): DatabaseSync {
  const d = new DatabaseSync(":memory:");
  d.exec(SCHEMA);
  return d;
}

export type ClubRow = {
  id: number;
  name: string;
  lang: string;
  creator: string;
  createdAt: number;
  memberCount: number;
};

export type ProposalRow = {
  id: number;
  clubId: number;
  token: string;
  briefHash: string;
  proposer: string;
  closesAt: number;
  voteCount: number;
};

export function upsertClub(
  d: DatabaseSync,
  c: { id: number; name: string; lang: string; creator: string; createdAt: number; memberCount: number },
): void {
  d.prepare(
    `INSERT INTO clubs (id, name, lang, creator, createdAt, memberCount)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET name=excluded.name, lang=excluded.lang,
       createdAt=excluded.createdAt, memberCount=excluded.memberCount`,
  ).run(c.id, c.name, c.lang, c.creator, c.createdAt, c.memberCount);
}

export function upsertMember(d: DatabaseSync, clubId: number, address: string, joinedAt: number): void {
  d.prepare(
    `INSERT INTO members (clubId, address, joinedAt) VALUES (?, ?, ?)
     ON CONFLICT(clubId, address) DO NOTHING`,
  ).run(clubId, address.toLowerCase(), joinedAt);
}

export function upsertProposal(d: DatabaseSync, p: ProposalRow): void {
  d.prepare(
    `INSERT INTO proposals (id, clubId, token, briefHash, proposer, closesAt, voteCount)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET voteCount=excluded.voteCount`,
  ).run(p.id, p.clubId, p.token.toLowerCase(), p.briefHash, p.proposer.toLowerCase(), p.closesAt, p.voteCount);
}

export function upsertVote(d: DatabaseSync, proposalId: number, address: string, votedAt: number): void {
  d.prepare(
    `INSERT INTO votes (proposalId, address, votedAt) VALUES (?, ?, ?)
     ON CONFLICT(proposalId, address) DO NOTHING`,
  ).run(proposalId, address.toLowerCase(), votedAt);
}

export function recordBuy(
  d: DatabaseSync,
  b: { txHash: string; clubId: number; member: string; symbol: string; usdCents: number; shareEquivalent: string; at: number },
): void {
  d.prepare(
    `INSERT INTO buys (txHash, clubId, member, symbol, usdCents, shareEquivalent, at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(txHash) DO NOTHING`,
  ).run(b.txHash.toLowerCase(), b.clubId, b.member.toLowerCase(), b.symbol, b.usdCents, b.shareEquivalent, b.at);
}

export function upsertBrief(
  d: DatabaseSync,
  b: {
    clubId: number;
    symbol: string;
    lang: string;
    title: string;
    body: string;
    factsHash: string;
    createdAt: number;
    /** keccak256 of the EN canonical — same value for every rendering */
    briefHash: string;
    /** 'en' for the canonical row; the derived language otherwise (09 guide §2) */
    sourceLang?: string;
    /** for derived rows: the en canonical's briefHash */
    sourceHash?: string | null;
  },
): void {
  d.prepare(
    `INSERT INTO briefs (clubId, symbol, lang, title, body, factsHash, createdAt, briefHash, sourceLang, sourceHash)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(clubId, symbol, lang) DO UPDATE SET title=excluded.title, body=excluded.body,
       factsHash=excluded.factsHash, createdAt=excluded.createdAt, briefHash=excluded.briefHash,
       sourceLang=excluded.sourceLang, sourceHash=excluded.sourceHash`,
  ).run(b.clubId, b.symbol, b.lang, b.title, b.body, b.factsHash, b.createdAt, b.briefHash, b.sourceLang ?? "en", b.sourceHash ?? null);
}

export function getClub(d: DatabaseSync, clubId: number): ClubRow | null {
  const row = d.prepare("SELECT * FROM clubs WHERE id = ?").get(clubId) as Record<string, unknown> | undefined;
  return row ? (row as unknown as ClubRow) : null;
}

export function listClubs(d: DatabaseSync): ClubRow[] {
  return d.prepare("SELECT * FROM clubs ORDER BY memberCount DESC, createdAt ASC").all() as unknown as ClubRow[];
}

export function listMembers(d: DatabaseSync, clubId: number): Array<{ address: string; joinedAt: number }> {
  return d
    .prepare("SELECT address, joinedAt FROM members WHERE clubId = ? ORDER BY joinedAt ASC")
    .all(clubId) as unknown as Array<{ address: string; joinedAt: number }>;
}

export function listProposals(d: DatabaseSync, clubId: number): ProposalRow[] {
  return d
    .prepare("SELECT * FROM proposals WHERE clubId = ? ORDER BY id ASC")
    .all(clubId) as unknown as ProposalRow[];
}

export function getBrief(
  d: DatabaseSync,
  clubId: number,
  symbol: string,
  lang: string,
): { title: string; body: string; factsHash: string; lang: string; briefHash: string | null; sourceHash: string | null } | null {
  const row = d
    .prepare("SELECT title, body, factsHash, lang, briefHash, sourceHash FROM briefs WHERE clubId = ? AND symbol = ? AND lang = ?")
    .get(clubId, symbol, lang) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    title: String(row.title ?? ""),
    body: String(row.body ?? ""),
    factsHash: String(row.factsHash ?? ""),
    lang: String(row.lang ?? lang),
    briefHash: row.briefHash != null ? String(row.briefHash) : null,
    sourceHash: row.sourceHash != null ? String(row.sourceHash) : null,
  };
}

export function isMember(d: DatabaseSync, clubId: number, address: string): boolean {
  return (
    d.prepare("SELECT 1 FROM members WHERE clubId = ? AND address = ?").get(clubId, address.toLowerCase()) != null
  );
}

export function getMeta(d: DatabaseSync, key: string): string | null {
  const row = d.prepare("SELECT value FROM meta WHERE key = ?").get(key) as { value: string } | undefined;
  return row?.value ?? null;
}

export function setMeta(d: DatabaseSync, key: string, value: string): void {
  d.prepare(
    `INSERT INTO meta (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value=excluded.value`,
  ).run(key, value);
}

export function holdingsTokens(d: DatabaseSync, clubId: number): Array<{ token: Address; symbol: string | null }> {
  const rows = d
    .prepare("SELECT DISTINCT token FROM proposals WHERE clubId = ? ORDER BY id ASC")
    .all(clubId) as unknown as Array<{ token: string }>;
  const buys = d
    .prepare("SELECT DISTINCT symbol FROM buys WHERE clubId = ?")
    .all(clubId) as unknown as Array<{ symbol: string }>;
  // tokens from proposals (address) union symbol-only entries from buys resolved later
  const out: Array<{ token: Address; symbol: string | null }> = rows.map((r) => ({
    token: r.token as Address,
    symbol: null,
  }));
  for (const b of buys) out.push({ token: "0x" as Address, symbol: b.symbol });
  return out;
}
