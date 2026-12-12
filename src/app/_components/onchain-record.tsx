// On-chain record — a compact, linked proof strip: the deployed registry, the
// first real club, and its attributed transactions. Every value is a permanent
// mainnet fact from core/mainnet-facts; every line links to Basescan.
import { MAINNET } from "@/core/mainnet-facts";
import styles from "../page.module.css";

export function OnchainRecord() {
  const m = MAINNET;
  return (
    <section>
      <h2 className={styles.sectionTitle}>On-chain record — live on Base mainnet</h2>
      <div className={styles.card}>
        <div className={styles.proposal}>
          <span>
            <span className={styles.symbol}>ClubRegistry</span>{" "}
            <span className={styles.muted}>holds no funds — coordination only</span>
          </span>
          <a
            href={m.basescan.address(m.registry)}
            target="_blank"
            rel="noreferrer"
            className={`${styles.num} ${styles.hash} ${styles.verifyLink}`}
            dir="ltr"
          >
            {m.registry.slice(0, 10)}…{m.registry.slice(-6)} ↗
          </a>
        </div>
        <div className={styles.proposal}>
          <span>
            <span className={styles.symbol}>First club created</span>{" "}
            <span className={styles.muted}>
              club #{m.firstClub.id} · block {m.deployBlock}
            </span>
          </span>
          <a href={m.basescan.tx(m.firstClub.createTx)} target="_blank" rel="noreferrer" className={styles.verifyLink}>
            createClub tx ↗
          </a>
        </div>
        <div className={styles.proposal}>
          <span>
            <span className={styles.symbol}>Proposal {m.proposal.id}</span>{" "}
            <span className={styles.muted}>
              {m.proposal.token} · commits the committee brief&apos;s keccak256
            </span>
          </span>
          <a href={m.basescan.tx(m.proposal.tx)} target="_blank" rel="noreferrer" className={styles.verifyLink}>
            propose tx ↗
          </a>
        </div>
        <div className={styles.proposal}>
          <span>
            <span className={styles.symbol}>Vote counted</span>{" "}
            <span className={styles.muted}>one vote per member, enforced by the contract</span>
          </span>
          <a href={m.basescan.tx(m.proposal.voteTx)} target="_blank" rel="noreferrer" className={styles.verifyLink}>
            vote tx ↗
          </a>
        </div>
        <div className={styles.proposal}>
          <span>
            <span className={styles.symbol}>Buy executed</span>{" "}
            <span className={styles.muted}>
              {m.buy.shareEquivalent} {m.buy.token} into the member&apos;s own wallet — receipt verified
            </span>
          </span>
          <a href={m.basescan.tx(m.buy.tx)} target="_blank" rel="noreferrer" className={styles.verifyLink}>
            buy tx ↗
          </a>
        </div>
        <p className={styles.muted} style={{ marginTop: "var(--sp-3)", fontSize: "var(--fs-xs)" }}>
          Every transaction carries our Builder Code (ERC-8021 suffix) — the last 16 bytes of
          calldata on Basescan prove attribution.
        </p>
      </div>
    </section>
  );
}
