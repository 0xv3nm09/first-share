// Records — every transaction this project has put on chain, with what each
// one proves, and the raw artifact underneath.
//
// This page needs no wallet, no keys and no sign-in. That is the point: the
// evidence for "real usage, verified onchain" should be readable by someone
// who has just arrived, not gated behind an action they have to take first.
//
// Everything here renders from evidence/attribution.json, which is the same
// file scripts/facts.py reads when it renders the posters. One source, so the
// page and the poster cannot disagree.
import type { Metadata } from "next";
import attribution from "../../../evidence/attribution.json";
import testRun from "../../../evidence/tests.json";
import { DataLineage } from "../_components/data-lineage";
import { VerifyAttribution } from "../_components/verify-attribution";
import { attributionProof, verifyCommand } from "@/core/attribution-proof";
import styles from "../page.module.css";

export const metadata: Metadata = {
  title: "Records — First Share",
  description:
    "Every on-chain transaction, what it proves, and the raw evidence artifacts. No wallet required.",
};

const BASESCAN = "https://basescan.org";

type Tx = {
  role: string;
  hash: string;
  code?: string;
  detail?: string;
  proves?: string;
};

const REAL = attribution.builderCode;

export default function RecordsPage() {
  const txs = attribution.transactions as Tx[];
  const counts = attribution.counts;
  const real = txs.filter((t) => t.code === REAL);
  const placeholder = txs.filter((t) => t.code !== REAL);

  // The suffix is derived from the builder code at render time, never
  // transcribed, so the panel cannot drift from what the app actually sends.
  // The hash shown is the buy where there is one — it is the transaction a
  // reader most wants to test — and otherwise the first attributed one.
  const proof = attributionProof(REAL);
  const checkedHash = (real.find((t) => t.role.toLowerCase().includes("buy")) ?? real[0])?.hash ?? "";
  const command = verifyCommand(checkedHash, proof.suffix);

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <span className={styles.eyebrow}>Evidence</span>
        <h1 className={styles.clubName}>Records</h1>
        <p className={styles.clubMeta}>
          Every transaction this project has put on Base mainnet, what each one proves, and
          the artifacts the documents are rendered from. No wallet needed — open any hash
          and check it yourself.
        </p>
        <p className={styles.note} style={{ marginTop: "var(--sp-3)" }}>
          This page is a <strong>snapshot, not a live feed.</strong> It renders from the
          committed artifacts{" "}
          <code className={styles.inlineCode}>evidence/attribution.json</code> (written{" "}
          {new Date(attribution.generated_at).toISOString().replace("T", " ").slice(0, 16)} UTC)
          and <code className={styles.inlineCode}>evidence/tests.json</code>, which are bundled
          at build time and change only when the scripts re-run and the site redeploys — so what
          you read here is exactly what is in the repository at this commit, with no drift between
          the page, the posters and the docs. The pages that read chain state —{" "}
          <a className={styles.textLink} href="/clubs">
            the leaderboard
          </a>{" "}
          and{" "}
          <a className={styles.textLink} href="/stack">
            the stack
          </a>{" "}
          — re-read Base on every request instead, and print their own sync time. Neither kind
          auto-refreshes on screen; reload to pull again.
        </p>
      </header>

      <section className={styles.statStrip} aria-label="On-chain totals">
        {(
          [
            [String(counts.clubs), "clubs", "on chain"],
            [String(counts.proposals), "proposals", "brief hash committed"],
            [String(counts.votes), "vote counted", "one member, one vote"],
            [String(counts.attributed_real_code), "attributed", REAL],
            [String(counts.attributed_placeholder), "pre-registration", "placeholder code"],
            [String(counts.buys_executed), "buy executed", "o1 · receipt verified"],
          ] as Array<[string, string, string]>
        ).map(([v, l, sub]) => (
          <div key={l} className={styles.stat}>
            <span className={styles.statValue}>{v}</span>
            <span className={styles.statLabel}>{l}</span>
            <span className={styles.statSub}>{sub}</span>
          </div>
        ))}
      </section>

      <Ledger
        title={`Attributed to ${REAL}`}
        lede="These carry the registered Builder Code, so they count as attributed on-chain usage."
        rows={real}
        tone="ok"
      />

      <VerifyAttribution
        proof={proof}
        command={command}
        txHash={checkedHash}
        attributedCount={real.length}
      />

      <Ledger
        title="Sent before the Builder Code was registered"
        lede="Real transactions against the same contract, but their suffix names a placeholder code that does not exist. Attribution cannot be applied retroactively, so these do not count — recorded here rather than quietly folded into the total."
        rows={placeholder}
        tone="warn"
      />

      <section>
        <h2 className={styles.sectionTitle}>Contract</h2>
        <div className={styles.card}>
          <dl className={styles.defList}>
            <Row k="ClubRegistry" v={attribution.registry} link={`${BASESCAN}/address/${attribution.registry}`} />
            <Row k="Chain" v={`${attribution.network} · ${attribution.chainId}`} />
            <Row k="Deployer" v={attribution.wallet} link={`${BASESCAN}/address/${attribution.wallet}`} />
            <Row k="Builder Code" v={REAL} />
            <Row k="Holds funds" v="No — 0 payable functions, 0 transfers, 0 owner" />
          </dl>
        </div>
      </section>

      <section>
        <h2 className={styles.sectionTitle}>Test run</h2>
        <div className={styles.card}>
          <p className={styles.cardBody}>
            {testRun.passed}/{testRun.total} passed across {testRun.files.length} files in{" "}
            {testRun.duration_s}s on {testRun.node}, recorded{" "}
            {new Date(testRun.generated_at).toISOString().replace("T", " ").slice(0, 19)} UTC.
            Every test is hermetic — the market API and the on-chain pause read are stubbed —
            so this result does not depend on network conditions.
          </p>
          <table className={styles.table} style={{ marginTop: "var(--sp-4)" }}>
            <thead>
              <tr>
                <th>File</th>
                <th>Passed</th>
                <th>Failed</th>
              </tr>
            </thead>
            <tbody>
              {testRun.files.map((f) => (
                <tr key={f.file}>
                  <td data-label="File" className={styles.note}>
                    {f.file}
                  </td>
                  <td data-label="Passed" className={styles.num}>
                    {f.passed}
                  </td>
                  <td data-label="Failed" className={styles.num}>
                    {f.failed}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div id="lineage">
        <DataLineage />
      </div>

      <section>
        <h2 className={styles.sectionTitle}>Raw artifact</h2>
        <p className={styles.cardBody} style={{ marginBottom: "var(--sp-3)" }}>
          <code className={styles.inlineCode}>evidence/attribution.json</code> — the file this
          page and both posters render from.
        </p>
        <details className={styles.card}>
          <summary className={styles.summary}>Show JSON</summary>
          <pre className={styles.pre}>{JSON.stringify(attribution, null, 2)}</pre>
        </details>
      </section>

      <footer className={styles.footer}>
        Nothing on this page should be believed because this page says it. Believe it because
        the hash resolves: open any row on BaseScan and check the sender, the target, and the
        repeating 8021 marker at the end of the calldata.
      </footer>
    </main>
  );
}

function Row({ k, v, link }: { k: string; v: string; link?: string }) {
  return (
    <div className={styles.defRow}>
      <dt className={styles.defKey}>{k}</dt>
      <dd className={styles.defVal}>
        {link ? (
          <a href={link} className={styles.textLink} target="_blank" rel="noreferrer">
            <span className={styles.hash}>{v}</span> ↗
          </a>
        ) : (
          <span className={styles.hash}>{v}</span>
        )}
      </dd>
    </div>
  );
}

function Ledger({
  title,
  lede,
  rows,
  tone,
}: {
  title: string;
  lede: string;
  rows: Tx[];
  tone: "ok" | "warn";
}) {
  if (rows.length === 0) return null;
  return (
    <section>
      <h2 className={styles.sectionTitle}>{title}</h2>
      <p className={styles.cardBody} style={{ marginBottom: "var(--sp-4)" }}>
        {lede}
      </p>
      <div className={styles.card}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Action</th>
              <th>What it proves</th>
              <th>Transaction</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((t) => (
              <tr key={t.hash}>
                <td data-label="Action">
                  <span className={`pill ${tone === "ok" ? "pill--fresh" : "pill--stale"}`}>
                    {t.role}
                  </span>
                  {t.detail && <span className={styles.detailLine}>{t.detail}</span>}
                </td>
                <td data-label="What it proves" className={styles.cardBody}>
                  {t.proves}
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
      </div>
    </section>
  );
}
