// Shared ClubView renderer — server component. Pure function of the ClubView
// object (workbook §20). Used by the home page (demo replay) and /club/[id].
import type { ClubView } from "@/core/types";
import styles from "../page.module.css";

function ageHours(iso: string, now = new Date()): number {
  return (now.getTime() - Date.parse(iso)) / 3600_000;
}

const PILL: Record<string, string> = {
  FRESH: `${styles.num} pill pill--fresh`,
  STALE: `${styles.num} pill pill--stale`,
  PAUSED: `${styles.num} pill pill--paused`,
};

export function ClubViewCard({ view, now }: { view: ClubView; now: Date }) {
  const oldestNav = view.holdings
    .map((h) => (h.navUpdatedAt ? ageHours(h.navUpdatedAt, now) : Infinity))
    .reduce((a, b) => Math.max(a, b), 0);
  const ur = view.club.lang === "ur";

  return (
    <>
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
                <tr key={h.symbol + h.contract}>
                  <td>
                    <span className={styles.symbol}>{h.symbol}</span>
                    <br />
                    <a
                      href={`https://basescan.org/token/${h.contract}`}
                      target="_blank"
                      rel="noreferrer"
                      className={styles.muted}
                    >
                      verify on BaseScan ↗
                    </a>
                  </td>
                  <td className={styles.num}>{h.shareEquivalent}</td>
                  <td className={`${styles.num} ${styles.muted}`}>{h.multiplier}</td>
                  <td className={styles.num}>
                    {h.navPrice ?? "—"}
                    {h.navUpdatedAt && <br />}
                    {h.navUpdatedAt && (
                      <span className={styles.muted}>{Math.floor(ageHours(h.navUpdatedAt, now))}h old</span>
                    )}
                  </td>
                  <td>
                    <span className={PILL[h.verdict]}>{h.verdict}</span>
                  </td>
                </tr>
              ))}
              {view.holdings.length === 0 && (
                <tr>
                  <td colSpan={5} className={styles.muted}>
                    {ur ? "کلب نے ابھی خریداری شروع نہیں کی" : "The club has not bought its first share yet"}
                  </td>
                </tr>
              )}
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

      {view.proposals.length > 0 && (
        <section>
          <h2 className={styles.sectionTitle}>Next buy — proposal open</h2>
          <div className={styles.card}>
            {view.proposals.map((p) => (
              <div className={styles.proposal} key={p.id}>
                <span>
                  <span className={styles.symbol}>{p.symbol}</span>{" "}
                  <span className={styles.muted}>proposed by a member</span>
                </span>
                <span className={styles.voteCount}>
                  {p.votes} votes · closes {p.closesAt.slice(0, 10)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      <section>
        <h2 className={styles.sectionTitle}>Buy $1 of the club&apos;s pick</h2>
        <div className={styles.card + " " + styles.buyPanel}>
          <button className="btn btn--primary" disabled aria-disabled>
            {view.canBuy ? "Buy $1" : "Buying is disabled right now"}
          </button>
          {view.blockedReason === "STALE_FEED" && Number.isFinite(oldestNav) && (
            <span lang={view.club.lang} className="btn__reason">
              {ur
                ? `امریکی مارکیٹ ہفتے کے آخر میں بند ہے۔ آخری سرکاری قیمت ${Math.floor(oldestNav)} گھنٹے پرانی ہے۔ سومر کو مارکیٹ کھلنے پر خریداری دوبارہ شروع ہو جائے گی۔`
                : `The US market is closed for the weekend. The last official price is ${Math.floor(oldestNav)} hours old. Buying reopens Monday.`}
            </span>
          )}
          {view.blockedReason === "PAUSED" && <span className="btn__reason">This token is temporarily paused.</span>}
          {view.blockedReason === "NO_LIQUIDITY" && (
            <span className="btn__reason">Not enough liquidity right now for this size.</span>
          )}
          <span className={styles.muted} style={{ fontSize: "var(--fs-xs)" }}>
            Hissa never holds your money. Tokens land in your own wallet; the club&apos;s holdings are the sum of its
            members.
          </span>
        </div>
      </section>
    </>
  );
}
