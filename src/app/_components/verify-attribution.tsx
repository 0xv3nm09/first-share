"use client";

// "Every transaction carries our builder code" is the claim the traction
// criterion rests on, and until now the site only asserted it. This panel shows
// the bytes, says what each run of them means, and hands over a command that
// checks any listed transaction against a public RPC — no account, no key, no
// tooling beyond curl. A reader can disbelieve us and find out in 20 seconds.
import { useState } from "react";
import type { AttributionProof } from "@/core/attribution-proof";
import styles from "../page.module.css";

function Copy({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className={styles.copyButton}
      aria-label={label}
      onClick={() => {
        navigator.clipboard?.writeText(text).then(
          () => {
            setDone(true);
            setTimeout(() => setDone(false), 1600);
          },
          () => undefined,
        );
      }}
    >
      {done ? "Copied" : "Copy"}
    </button>
  );
}

export function VerifyAttribution({
  proof,
  command,
  txHash,
  attributedCount,
}: {
  proof: AttributionProof;
  command: string;
  txHash: string;
  attributedCount: number;
}) {
  return (
    <section id="verify">
      <h2 className={styles.sectionTitle}>Check the attribution yourself</h2>
      <div className={styles.card}>
        <p className={styles.cardBody}>
          Every transaction this project sends ends with the same {proof.bytes} bytes. They are
          not a hash of anything — the builder code is sitting in the calldata in ASCII, so you
          can read it without decoding anything.
        </p>

        <div className={styles.suffixStrip} role="img" aria-label={`The ${proof.bytes}-byte ERC-8021 suffix, broken into its parts`}>
          {proof.parts.map((part) => (
            <div key={part.kind} className={`${styles.suffixPart} ${styles[`suffix_${part.kind}`]}`}>
              <code className={styles.suffixHex}>{part.hex}</code>
              <span className={styles.suffixLabel}>{part.label}</span>
            </div>
          ))}
        </div>

        <dl className={styles.suffixKey}>
          {proof.parts.map((part) => (
            <div key={part.kind} className={styles.suffixKeyRow}>
              <dt className={`${styles.suffixSwatch} ${styles[`suffix_${part.kind}`]}`} aria-hidden="true" />
              <dd className={styles.note}>
                <strong>{part.label}</strong> — {part.meaning}
              </dd>
            </div>
          ))}
        </dl>

        <p className={styles.cardBody} style={{ marginTop: "var(--sp-5)" }}>
          Paste this at a terminal. It asks a public Base node for the buy transaction and prints
          back any part of the calldata matching that suffix. If the bytes above come back, the
          transaction carries the code. If nothing prints, either it does not — in which case our
          claim is wrong and you should say so — or the public node rate-limited you, so check the
          BaseScan link beside the hash before concluding. Swap the hash for any of the{" "}
          {attributedCount} attributed transactions listed above.
        </p>

        <div className={styles.commandBlock}>
          <pre className={styles.command}>{command}</pre>
          <Copy text={command} label="Copy the verification command" />
        </div>

        <p className={styles.note} style={{ marginTop: "var(--sp-4)" }}>
          The pre-registration transactions further down carry a different, placeholder code, so the
          same command run against one of those prints nothing — which is the point of listing them
          separately rather than folding them into the total. Transaction checked here:{" "}
          <span className={styles.hash}>{txHash}</span>.
        </p>
      </div>
    </section>
  );
}
