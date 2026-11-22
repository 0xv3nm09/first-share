// UC-01 — a judge opens this cold, with no wallet, and understands it in 20 seconds.
// The view is a pure function of the ClubView fixture (workbook §6: replayable cold start).
// When the real control plane ships, this page consumes the same ClubView shape from it.
// Rendered at request time so the NAV age in the fixture is honest — it grows in real time,
// which is exactly what a judge sees on a weekend.
export const dynamic = "force-dynamic";

import type { ClubView, Verdict } from "@/core/types";
import fixture from "@/data/fixtures/demo-club.json";
import styles from "./page.module.css";

const view = fixture as ClubView;

function ageHours(iso: string, now = new Date()): number {
  return (now.getTime() - Date.parse(iso)) / 3600_000;
}

const PILL: Record<Verdict, string> = {
  FRESH: `${styles.num} pill pill--fresh`,
  STALE: `${styles.num} pill pill--stale`,
  PAUSED: `${styles.num} pill pill--paused`,
};

const REASONS: Record<string, string> = {
  STALE_FEED: "امریکی مارکیٹ ہفتے کے آخر میں بند ہے۔ آخری سرکاری قیمت جمعہ کی ہے اور اب {h} گھنٹے سے پرانی ہے۔ سومر کو مارکیٹ کھلنے پر خریداری دوبارہ شروع ہو جائے گی۔",
  PAUSED: "یہ حصہ عارضی طور پر روکا گیا ہے۔",
  INELIGIBLE: "خریداری سے پہلے تصدیق ضروری ہے۔",
  NO_LIQUIDITY: "ابھی اتنی خریداری کے لیے مارکیٹ تیار نہیں ہے۔",
};

export default function Home() {
  const blockedReason = view.canBuy ? null : (view.blockedReason ?? "STALE_FEED");
  const oldestNav = view.holdings
    .map((h) => (h.navUpdatedAt ? ageHours(h.navUpdatedAt) : Infinity))
    .reduce((a, b) => Math.max(a, b), 0);
  const reason =
    blockedReason === null
      ? null
      : (REASONS[blockedReason] ?? "").replace("{h}", Number.isFinite(oldestNav) ? Math.floor(oldestNav).toString() : "—");

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <p className={styles.brand}>Hissa · حصّہ</p>
        <h1 className={styles.clubName}>{view.club.name}</h1>
        <p className={styles.clubMeta}>
          {view.club.memberCount} members · {view.holdings.length} holdings · every share sits in a member&apos;s own wallet
        </p>
        <span className={styles.replayTag}>Demo replay — real mainnet data, recorded 22 Nov 2026</span>
      </header>

      <section>
        <h2 className={styles.sectionTitle}>Club holdings</h2>
        <div className={styles.card}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Token</th>
                <th>Share-equivalent</th>
                <th>Multiplier</th>
                <th>NAV</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {view.holdings.map((h) => (
                <tr key={h.symbol}>
                  <td>
                    <span className={styles.symbol}>{h.symbol}</span>
                    <br />
                    <span className={styles.muted}>real share, regulated custody</span>
                  </td>
                  <td className={styles.num}>{h.shareEquivalent}</td>
                  <td className={`${styles.num} ${styles.muted}`}>{h.multiplier}</td>
                  <td className={styles.num}>
                    {h.navPrice ?? "—"}
                    {h.navUpdatedAt && (
                      <br />
                    )}
                    {h.navUpdatedAt && <span className={styles.muted}>{Math.floor(ageHours(h.navUpdatedAt))}h old</span>}
                  </td>
                  <td>
                    <span className={PILL[h.verdict]}>{h.verdict}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {view.brief && (
        <section>
          <h2 className={styles.sectionTitle}>Committee brief</h2>
          <div className={styles.card}>
            <h3 lang={view.brief.lang} style={{ margin: 0, fontWeight: 700 }}>
              {view.brief.title}
            </h3>
            <p lang={view.brief.lang} className={styles.briefBody}>
              {view.brief.body}
            </p>
            <p className={styles.muted} style={{ marginTop: "var(--sp-3)", fontSize: "var(--fs-xs)" }}>
              facts: {view.brief.factsHash} — code computes every number; models only write the words
            </p>
          </div>
        </section>
      )}

      <section>
        <h2 className={styles.sectionTitle}>Next buy — proposal open</h2>
        <div className={styles.card}>
          {view.proposals.map((p) => (
            <div className={styles.proposal} key={p.id}>
              <span>
                <span className={styles.symbol}>{p.symbol}</span>{" "}
                <span className={styles.muted}>proposed by a member</span>
              </span>
              <span className={styles.voteCount}>{p.votes} votes · closes {p.closesAt.slice(0, 10)}</span>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className={styles.sectionTitle}>Buy $1 of the club&apos;s pick</h2>
        <div className={styles.card + " " + styles.buyPanel}>
          <button className="btn btn--primary" disabled aria-disabled>
            Buy $1 — join {view.club.name}
          </button>
          {reason && (
            <span lang="ur" className="btn__reason">
              {reason}
            </span>
          )}
          <span className={styles.muted} style={{ fontSize: "var(--fs-xs)" }}>
            Hissa never holds your money. Tokens land in your own wallet; the club&apos;s holdings are the sum of its
            members.
          </span>
        </div>
      </section>

      <footer className={styles.footer}>
        Non-custodial · Base mainnet · every club transaction carries our Builder Code (ERC-8021). Read-only demo replay
        of a live club.
      </footer>
    </main>
  );
}
