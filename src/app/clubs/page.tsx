// Club leaderboard (UC-03 referral loop) — clubs by member count with buy counts.
import Link from "next/link";
import { buildLeaderboard, isDemoMode } from "@/core/club-view";
import { syncRegistry, syncState, syncStatus } from "@/indexer/sync";
import { registryConfigFromEnv } from "@/core/registry";
import attribution from "../../../evidence/attribution.json";
import { Provenance } from "../_components/data-lineage";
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
  // In demo mode the leaderboard used to be a sentence apologising for itself.
  // The seeded club is real recorded mainnet data, so show it — labelled.
  const clubs = demo
    ? [{ id: "replay-dollar-club", name: "The Dollar Club", lang: "en", memberCount: 14, buys: 0 }]
    : buildLeaderboard();
  const status = demo ? null : syncStatus();

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <span className={styles.eyebrow}>Leaderboard</span>
        <h1 className={styles.clubName}>Club leaderboard</h1>
        <p className={styles.clubMeta}>Clubs compete on real members and real, attributed buys — never on paper numbers.</p>
      </header>
      <section className={styles.statStrip} aria-label="Registry totals">
        {(
          [
            [String(attribution.counts.clubs), "clubs", "on the registry"],
            [String(attribution.counts.members), "members", "creators are member #1"],
            [String(attribution.counts.proposals), "proposals", "brief hash committed"],
            [String(attribution.counts.votes), "votes", "one member, one vote"],
            [String(attribution.counts.attributed_real_code), "attributed txs", String(attribution.builderCode)],
            [String(attribution.counts.buys_executed), "attributed buy", "o1 · receipt verified"],
          ] as Array<[string, string, string]>
        ).map(([v, l, sub]) => (
          <div key={l} className={styles.stat}>
            <span className={styles.statValue}>{v}</span>
            <span className={styles.statLabel}>{l}</span>
            <span className={styles.statSub}>{sub}</span>
          </div>
        ))}
      </section>

      <section>
        <div className={styles.card}>
          {clubs.length === 0 ? (
            // Never promise a time we cannot keep. State what is known: the
            // error if there was one, otherwise that the registry really is
            // empty — which is a fact, not a loading state.
            <p className={styles.muted}>
              {demo
                ? "Recorded replay — this deployment is not pointed at the live registry. The leaderboard fills with real clubs once it is."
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
                    <td className={styles.num} data-label="Members">
                      {c.memberCount}
                      {demo && <span className={styles.note}> (replay)</span>}
                    </td>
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

      <Provenance from="the ClubRegistry contract's own state, read fresh, and from evidence/attribution.json" />

      <section>
        <h2 className={styles.sectionTitle}>How a club gets counted</h2>
        <div className={styles.card}>
          <dl className={styles.defList}>
            <div className={styles.defRow}>
              <dt className={styles.defKey}>Members</dt>
              <dd className={styles.defVal}>
                Read from the contract, not from a database we control. The creator is
                member&nbsp;#1; every join is its own transaction from that member&rsquo;s own
                wallet.
              </dd>
            </div>
            <div className={styles.defRow}>
              <dt className={styles.defKey}>Attributed buys</dt>
              <dd className={styles.defVal}>
                Counted only after the receipt is fetched and checked: the sender must be the
                member, the units come from the Transfer logs, and the share-equivalent is
                recomputed server-side. A claimed buy counts for nothing.
              </dd>
            </div>
            <div className={styles.defRow}>
              <dt className={styles.defKey}>Why not totals we could inflate</dt>
              <dd className={styles.defVal}>
                There is no pooled balance to report, so nothing here can be made to look
                larger than the chain says. Every figure traces to a transaction on{" "}
                <a href="/records" className={styles.textLink}>Records</a>.
              </dd>
            </div>
          </dl>
        </div>
      </section>


      <footer className={styles.footer}>
        The club is the referral loop: clubs need members to feel alive; members recruit.
      </footer>
    </main>
  );
}
