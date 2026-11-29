// Shared ClubView renderer — server component. Pure function of the ClubView
// object (workbook §20) plus the resolved language (09 guide): English is what
// a stranger sees; the alternate rendering appears only when toggled, and a
// derived brief whose sourceHash no longer matches the canonical commitment
// renders with a stale-translation flag instead of silently disagreeing.
import type { ClubView } from "@/core/types";
import { InspectorTrigger } from "./inspector";
import type { Lang } from "@/core/lang";
import styles from "../page.module.css";

function ageHours(iso: string, now = new Date()): number {
  return (now.getTime() - Date.parse(iso)) / 3600_000;
}

const PILL: Record<string, string> = {
  FRESH: `${styles.num} pill pill--fresh`,
  STALE: `${styles.num} pill pill--stale`,
  PAUSED: `${styles.num} pill pill--paused`,
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Display form of the multiplier: 6 dp, trailing zeros stripped — the exact
 * value stays in the title attribute (FR-09 is about the arithmetic, the
 * 16-decimal raw float is inspector material, not page copy). */
function fmtMult(m: string): string {
  const n = Number(m);
  if (!Number.isFinite(n)) return m;
  if (n === 1) return "1";
  return n.toFixed(6).replace(/0+$/, "").replace(/\.$/, "");
}

/** "2026-11-25T18:00:00Z" → "25 Nov, 18:00 UTC" (year omitted — always the season year) */
function fmtWhen(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}, ${hh}:${mm} UTC`;
}

const REASONS: Record<string, { en: string; ur: string }> = {
  NO_REFERENCE_PRICE: {
    en: "The club only buys stocks it can price from an official feed — {sym} has no feed yet. When Coinbase publishes one, this unlocks.",
    ur: "کلب صرف وہی حصے خریدتا ہے جن کی سرکاری فیڈ سے قیمت معلوم ہو۔ {sym} کی فیڈ ابھی نہیں آئی — جب آئے گی تو یہ کھل جائے گا۔",
  },
  STALE_FEED: {
    en: "The US market is closed for the weekend. The last official price is {h} hours old. Buying reopens Monday.",
    ur: "امریکی مارکیٹ ہفتے کے آخر میں بند ہے۔ آخری سرکاری قیمت {h} گھنٹے پرانی ہے۔ سومر کو مارکیٹ کھلنے پر خریداری دوبارہ شروع ہو جائے گی۔",
  },
  PAUSED: {
    en: "This token is temporarily paused.",
    ur: "یہ حصہ عارضی طور پر روکا گیا ہے۔",
  },
  PAUSE_UNKNOWN: {
    en: "We could not verify this token's pause state just now — buying is held until we can. This is the safe direction: we refuse rather than guess.",
    ur: "ہم ابھی یہ تصدیق نہیں کر سکے کہ یہ حصہ روکا گیا ہے یا نہیں — اس لیے خریداری روکی ہوئی ہے۔ یہ محفوظ سمت ہے: شک میں رک جانا۔",
  },
  INELIGIBLE: {
    en: "One confirmation is required before your first buy.",
    ur: "خریداری سے پہلے تصدیق ضروری ہے۔",
  },
  NO_LIQUIDITY: {
    en: "Not enough liquidity right now for this size.",
    ur: "ابھی اتنی خریداری کے لیے مارکیٹ تیار نہیں ہے۔",
  },
};

export function ClubViewCard({
  view,
  now,
  lang,
}: {
  view: ClubView;
  now: Date;
  lang: Lang;
}) {
  const oldestNav = view.holdings
    .map((h) => (h.navUpdatedAt ? ageHours(h.navUpdatedAt, now) : Infinity))
    .reduce((a, b) => Math.max(a, b), 0);
  const ur = lang === "ur";

  // the brief in the resolved language, with the stale-derivation check (T-L7)
  const brief =
    lang === "en"
      ? (view.brief ?? null)
      : view.alternate && (!view.brief || view.alternate.sourceHash === view.brief.briefHash)
        ? {
            lang: view.alternate.lang,
            title: view.alternate.title,
            body: view.alternate.body,
            briefHash: view.brief?.briefHash ?? "",
            factsHash: view.brief?.factsHash ?? "",
          }
        : view.brief; // derivation out of date → fall back to the canonical, flagged below
  const translationStale =
    lang !== "en" && !!view.alternate && !!view.brief && view.alternate.sourceHash !== view.brief.briefHash;

  return (
    <>
      <section>
        <h2 className={styles.sectionTitle}>Club holdings</h2>
        {view.replayAt && (
          <p className={styles.muted} style={{ fontSize: "var(--fs-xs)", margin: "0 0 var(--sp-3)" }}>
            {`Replay captured ${new Date(view.replayAt).toUTCString().replace(" GMT", " UTC")} — prices, ages and status are as of that moment.`}
          </p>
        )}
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
                  <td data-label="Token">
                    <span className={styles.symbol}>{h.symbol}</span>
                    <br />
                    <a
                      href={`https://basescan.org/token/${h.contract}`}
                      target="_blank"
                      rel="noreferrer"
                      className={styles.verifyLink}
                    >
                      verify on BaseScan ↗
                    </a>
                  </td>
                  <td data-label="Share-equivalent" className={styles.num}>{h.shareEquivalent}</td>
                  <td data-label="Multiplier" className={`${styles.num} ${styles.muted}`} title={h.multiplier}>
                    {fmtMult(h.multiplier)}
                  </td>
                  <td data-label="NAV" className={styles.num}>
                    {h.navPrice ?? "—"}
                    {h.navUpdatedAt && (
                      <>
                        <br />
                        <span className={styles.muted}>{Math.floor(ageHours(h.navUpdatedAt, now))}h old</span>
                      </>
                    )}
                  </td>
                  <td data-label="Status">
                    <div style={{ display: "flex", alignItems: "center", gap: "var(--sp-2)", justifyContent: "flex-end" }}>
                      <span className={PILL[h.verdict]}>{h.verdict}</span>
                      {view.evidence?.[`holding:${h.symbol}`] && (
                        <InspectorTrigger evidence={view.evidence[`holding:${h.symbol}`]!} label={h.symbol} />
                      )}
                    </div>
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

      {brief && (
        <section>
          <h2 className={styles.sectionTitle}>Committee brief</h2>
          <div className={styles.card}>
            <h3 lang={brief.lang} style={{ margin: 0, fontWeight: 700 }}>
              {brief.title}
            </h3>
            <p lang={brief.lang} className={styles.briefBody}>
              {brief.body}
            </p>
            {translationStale && (
              <span className={styles.staleTranslation} lang={lang}>
                {lang === "ur"
                  ? "یہ ترجمہ انگریزی متن کے پرانے ورژن سے ہے — اصل انگریزی متن معیاری ہے۔"
                  : "This translation is derived from an earlier English version — the canonical English text above is authoritative."}
              </span>
            )}
            <div style={{ display: "flex", alignItems: "center", gap: "var(--sp-2)", marginTop: "var(--sp-3)", flexWrap: "wrap" }}>
              <p className={`${styles.muted} ${styles.hash}`} style={{ fontSize: "var(--fs-xs)", margin: 0, flex: 1 }} dir="ltr">
                {`briefHash ${brief.briefHash || "—"} — keccak256 of the English canonical; on-chain at proposal time · facts: ${brief.factsHash}`}
              </p>
              {view.evidence?.brief && <InspectorTrigger evidence={view.evidence.brief} label="brief commitment" />}
            </div>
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
                <span className={styles.voteCount} dir="ltr">
                  {p.votes} votes · closes {fmtWhen(p.closesAt)}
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
            {view.canBuy ? "Buy $1" : ur ? "خریداری اس وقت بند ہے" : "Buying is disabled right now"}
          </button>
          {view.blockedReason && (
            <span lang={ur ? "ur" : "en"} className="btn__reason">
              {(REASONS[view.blockedReason]?.[ur ? "ur" : "en"] ?? "")
                .replace("{h}", Number.isFinite(oldestNav) ? Math.floor(oldestNav).toString() : "—")
                .replace("{sym}", view.proposals[0]?.symbol ?? view.holdings[0]?.symbol ?? "this token")}
            </span>
          )}
          <span className={styles.muted} style={{ fontSize: "var(--fs-xs)" }} dir="ltr">
            Hissa never holds your money. Tokens land in your own wallet; the club&apos;s holdings are the sum of its
            members.
          </span>
        </div>
      </section>
    </>
  );
}
