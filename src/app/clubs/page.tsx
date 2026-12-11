// Club leaderboard (UC-03 referral loop) — clubs by member count with buy counts.
import Link from "next/link";
import { buildLeaderboard, isDemoMode } from "@/core/club-view";
import { syncRegistry } from "@/indexer/sync";
import { registryConfigFromEnv } from "@/core/registry";
import styles from "../page.module.css";

export const dynamic = "force-dynamic";

export default async function ClubsPage() {
  const demo = isDemoMode();
  let liveError: string | null = null;
  if (!demo) {
    try {
      const cfg = registryConfigFromEnv()!;
      await syncRegistry(cfg);
    } catch (err) {
      // dependency-down: show what the read model has, say why nothing moved
      liveError = err instanceof Error ? err.message : "sync unavailable";
    }
  }
  const clubs = demo ? [] : buildLeaderboard();

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.clubName}>Club leaderboard</h1>
        <p className={styles.clubMeta}>Clubs compete on real members and real, attributed buys — never on paper numbers.</p>
      </header>
      <section>
        <div className={styles.card}>
          {clubs.length === 0 ? (
            <p className={styles.muted}>
              {demo
                ? "Demo mode — the leaderboard fills with real clubs once ClubRegistry is deployed and configured."
                : liveError
                  ? `Live sync is unavailable right now (${liveError.slice(0, 60)}…) — clubs still exist onchain; retry shortly.`
                  : "No clubs yet — create the first one."}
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
      <footer className={styles.footer}>
        The club is the referral loop: clubs need members to feel alive; members recruit.
      </footer>
    </main>
  );
}
