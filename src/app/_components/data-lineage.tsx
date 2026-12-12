// How a number gets onto a page.
//
// Every surface in this project now carries real data, which raises the
// question a careful reader asks next: where did it come from, and could two
// pages disagree? This answers both in one place, names the module at each
// step, and is linked from the pages that show figures.
//
// The shape of the answer is the whole architecture in miniature: chain and
// API are the only sources, deterministic code is the only thing that reads
// them, every surface renders from what that code produced — and the model
// sits beside the pipeline, never inside it.
import styles from "../page.module.css";

const STAGES: Array<{ step: string; title: string; detail: string; files: string[] }> = [
  {
    step: "01",
    title: "Sources",
    detail:
      "Two, both read-only, both public. Nothing here is a number we keep: it is a number we fetch.",
    files: [
      "ClubRegistry storage · Base mainnet",
      "Coinbase Tokenized Stocks API",
      "Chainlink NAV feeds",
    ],
  },
  {
    step: "02",
    title: "Deterministic core",
    detail:
      "The only code that reads those sources. It owns every fact — the gate's verdict, the share arithmetic, whether a buy happened at all. No model can import it, and it can import no model.",
    files: [
      "core/market-state.ts — the gate",
      "indexer/sync.ts — reconcileFromState",
      "core/receipt.ts — chain-verified buys",
    ],
  },
  {
    step: "03",
    title: "Artifacts",
    detail:
      "What the core produced, written down. Committed, so a figure in a document can be traced to the run that produced it rather than to whoever typed it.",
    files: [
      "evidence/attribution.json — the ledger",
      "evidence/tests.json — the recorded run",
      "SQLite read model — clubs, members, votes",
    ],
  },
  {
    step: "04",
    title: "Surfaces",
    detail:
      "Every page, poster and document renders from step 03. None of them computes its own version of a number, which is why they cannot drift apart.",
    files: [
      "Records · Clubs · System state · club pages",
      "scripts/facts.py → both posters",
      "README, docs/ — same figures",
    ],
  },
];

export function DataLineage() {
  return (
    <section>
      <h2 className={styles.sectionTitle}>How this fits together</h2>
      <p className={styles.cardBody} style={{ marginBottom: "var(--sp-4)", maxWidth: "70ch" }}>
        Every figure on this site follows the same path, and only this path. That is the
        reason the club page, the leaderboard, the posters and the README agree with each
        other: they are not four opinions about the chain, they are four renderings of one
        artifact.
      </p>

      <ol className={styles.lineage}>
        {STAGES.map((s, i) => (
          <li key={s.step} className={styles.lineageStage}>
            <div className={styles.lineageHead}>
              <span className={styles.lineageStep}>{s.step}</span>
              <h3 className={styles.cardTitle} style={{ margin: 0 }}>
                {s.title}
              </h3>
            </div>
            <p className={styles.cardBody}>{s.detail}</p>
            <ul className={styles.lineageFiles}>
              {s.files.map((f) => (
                <li key={f} className={styles.note}>
                  {f}
                </li>
              ))}
            </ul>
            {i < STAGES.length - 1 && (
              <span className={styles.lineageArrow} aria-hidden="true">
                ↓
              </span>
            )}
          </li>
        ))}
      </ol>

      <div className={styles.card} style={{ marginTop: "var(--sp-5)" }}>
        <h3 className={styles.cardTitle}>Where the model sits</h3>
        <p className={styles.cardBody}>
          Beside that pipeline, never inside it. The committee reads the fact set step 02
          built and writes prose; the prose is hashed into the on-chain proposal and shown to
          people. It never becomes a transaction parameter, and the boundary is a lint rule
          rather than a convention — <code className={styles.inlineCode}>core/**</code> and{" "}
          <code className={styles.inlineCode}>app/api/**</code> cannot import the model
          client, and <code className={styles.inlineCode}>committee/**</code> cannot import
          viem, wagmi or the transaction builder. <code className={styles.inlineCode}>npx
          eslint .</code> fails the build if any of that is crossed.
        </p>
      </div>
    </section>
  );
}

/** One line naming where a page's figures came from. Used under data tables. */
export function Provenance({ from }: { from: string }) {
  return (
    <p className={styles.note}>
      Figures on this page come from {from}. The path they took is on{" "}
      <a href="/records#lineage" className={styles.textLink}>
        Records
      </a>
      .
    </p>
  );
}
