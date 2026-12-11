// Club leaderboard (UC-03 referral loop) — clubs by member count with buy counts.
import Link from "next/link";
import { buildLeaderboard, isDemoMode } from "@/core/club-view";
import { getDb, getMeta } from "@/indexer/db";
import { syncRegistry } from "@/indexer/sync";
import { registryConfigFromEnv } from "@/core/registry";
import styles from "../page.module.css";

export const dynamic = "force-dynamic";

export default async function ClubsPage() {
  const demo = isDemoMode();
  const liveError: string | null = null;
  if (!demo) {
    // sync runs in the background (throttled inside syncRegistry) — the page
    // renders the read model instantly; the next visit sees chain updates
    const cfg = registryConfigFromEnv()!;
    void syncRegistry(cfg).catch(() => {});
  }
  const clubs = demo ? [] : buildLeaderboard();
  const liveSyncWarmed = demo ? true : getDb().prepare("SELECT COUNT(*) AS n FROM clubs").get() !== null &&
    (getDb().prepare("SELECT COUNT(*) AS n FROM clubs").get() as { n: number }).n > 0;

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
                : clubs.length === 0 && !liveSyncWarmed
                  ? "Syncing the first clubs from Base mainnet… (this page fills within a minute of the first visit)"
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
