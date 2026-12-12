// What a create actually puts on chain — shown without a wallet.
//
// /create was a Connect button on an otherwise empty page. It is gated for a
// good reason (it writes a transaction) but a visitor who cannot connect right
// now should still be able to see exactly what they would be signing, and that
// clubs created this way already exist. Every byte below is taken from a real
// mainnet transaction, not invented for illustration.
import attribution from "../../../evidence/attribution.json";
import styles from "../page.module.css";

const BASESCAN = "https://basescan.org";
const CODE = attribution.builderCode;

/** The real suffix from tx 0x855444fd…, read backwards as ERC-8021 specifies. */
const SUFFIX_PARTS: Array<[string, string]> = [
  ["62635f6464746774717036", `"${CODE}" — the code itself, ASCII`],
  ["0b", "length: 11 bytes"],
  ["00", "schema id"],
  ["8021 8021 8021 8021 8021 8021 8021 8021", "the 16-byte marker an indexer scans for"],
];

export function CreateAnatomy() {
  const created = (attribution.transactions as Array<{ role: string; hash: string; detail?: string; code?: string }>)
    .filter((t) => t.role === "createClub");

  return (
    <>
      <section>
        <h2 className={styles.sectionTitle}>What you&rsquo;re signing</h2>
        <div className={styles.card}>
          <p className={styles.cardBody}>
            One transaction to <code className={styles.inlineCode}>ClubRegistry</code>. It
            records a name and a language tag and makes you member&nbsp;#1. It moves no
            value — the contract has no way to receive any.
          </p>
          <pre className={styles.pre}>{`function createClub(string name, string lang) external

→ to:    ${attribution.registry}
→ value: 0 ETH
→ gas:   ~123,757 (measured on the last mainnet create)`}</pre>

          <h3 className={styles.cardTitle} style={{ marginTop: "var(--sp-5)" }}>
            …and the bytes appended to it
          </h3>
          <p className={styles.cardBody}>
            Every transaction carries the ERC-8021 Builder Code suffix, which is how usage is
            attributed on chain. It is appended after the function arguments and read
            backwards. These are the actual trailing bytes of the last create:
          </p>
          <dl className={styles.defList} style={{ marginTop: "var(--sp-3)" }}>
            {SUFFIX_PARTS.map(([bytes, meaning]) => (
              <div key={bytes} className={styles.defRow}>
                <dt className={`${styles.defKey} ${styles.hash}`}>{bytes}</dt>
                <dd className={styles.defVal}>{meaning}</dd>
              </div>
            ))}
          </dl>
          <p className={styles.note} style={{ marginTop: "var(--sp-3)" }}>
            The suffix is verified to decode back to {CODE} before anything is signed. A
            transaction that would leave unattributed throws instead of sending.
          </p>
        </div>
      </section>

      <section>
        <h2 className={styles.sectionTitle}>Clubs created this way</h2>
        <div className={styles.card}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Club</th>
                <th>Attribution</th>
                <th>Transaction</th>
              </tr>
            </thead>
            <tbody>
              {created.map((t) => (
                <tr key={t.hash}>
                  <td data-label="Club" className={styles.symbol}>
                    {t.detail ?? "club"}
                  </td>
                  <td data-label="Attribution">
                    <span className={`pill ${t.code === CODE ? "pill--fresh" : "pill--stale"}`}>
                      {t.code === CODE ? CODE : "placeholder"}
                    </span>
                  </td>
                  <td data-label="Transaction">
                    <a
                      href={`${BASESCAN}/tx/${t.hash}`}
                      className={styles.verifyLink}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {t.hash.slice(0, 10)}…{t.hash.slice(-6)} ↗
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className={styles.note} style={{ marginTop: "var(--sp-4)" }}>
            Full ledger on <a href="/records" className={styles.textLink}>Records</a>.
          </p>
        </div>
      </section>
    </>
  );
}
