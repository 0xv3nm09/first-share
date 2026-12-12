// Club leaderboard (UC-03 referral loop) — clubs by member count with buy counts.
import Link from "next/link";
import { buildLeaderboard, isDemoMode } from "@/core/club-view";
import { syncRegistry, syncState, syncStatus } from "@/indexer/sync";
import { registryConfigFromEnv } from "@/core/registry";
import styles from "../page.module.css";

export const dynamic = "force-dynamic";

export default async function ClubsPage() {
  const demo = isDemoMode();
  let liveError: string | null = null;
  if (!demo) {
    const cfg = registryConfigFromEnv()!;
    // AWAIT the state read — it is ~6 RPC calls and sub-second, so there is no
    // reason to render an empty table while it runs. Only the historical log
    // scan is slow, and only that is backgrounded.
    try {
      await syncState(cfg);
    } catch (err) {
      liveError = err instanceof Error ? err.message.slice(0, 120) : "chain unreachable";
    }
    void syncRegistry(cfg).catch(() => {});
  }
  const clubs = demo ? [] : buildLeaderboard();
  const status = demo ? null : syncStatus();

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.clubName}>Club leaderboard</h1>
        <p className={styles.clubMeta}>Clubs compete on real members and real, attributed buys — never on paper numbers.</p>
      </header>
      <section>
        <div className={styles.card}>
          {clubs.length === 0 ? (
            // Never promise a time we cannot keep. State what is known: the
            // error if there was one, otherwise that the registry really is
            // empty — which is a fact, not a loading state.
            <p className={styles.muted}>
              {demo
                ? "Demo mode — the leaderboard fills with real clubs once ClubRegistry is deployed and configured."
                : liveError
                  ? `Could not read the registry just now: ${liveError}. Showing what was last indexed.`
                  : "No clubs on the registry yet — create the first one."}
            </p>
          ) : (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Club</th>
                  <th>Language</th>
                  <th>Members</th>
                  <th>Attributed buys</th>
                </tr>
              </thead>
              <tbody>
                {clubs.map((c, i) => (
                  <tr key={c.id}>
                    <td className={styles.num} data-label="#">{i + 1}</td>
                    <td data-label="Club">
                      <Link href={`/club/${c.id}`} className={styles.symbol}>
                        {c.name}
                      </Link>
                    </td>
                    <td data-label="Language">{c.lang}</td>
                    <td className={styles.num} data-label="Members">{c.memberCount}</td>
                    <td className={styles.num} data-label="Attributed buys">{c.buys}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
      {status && (
        <p className={styles.note}>
          {status.lastStateSyncAt
            ? `Read from chain state ${new Date(status.lastStateSyncAt).toISOString().replace("T", " ").slice(0, 19)} UTC`
            : "Not yet read from chain state"}
          {status.lastBlock ? ` · events indexed to block ${Number(status.lastBlock).toLocaleString("en-US")}` : " · no event scan yet"}
          {liveError ? " · last attempt failed" : ""}
        </p>
      )}

      <footer className={styles.footer}>
        The club is the referral loop: clubs need members to feel alive; members recruit.
      </footer>
    </main>
  );
}
