// A reviewer arrives cold, time-boxed, and with no reason to trust the page.
// The strongest evidence here is spread across three routes, so this is the
// shortest path through it — each step is something they do, not something we
// claim, and each names what it would look like if we were wrong.
import Link from "next/link";
import styles from "../page.module.css";

const STEPS: Array<{ do_: string; href: string; cta: string; falsifies: string }> = [
  {
    do_: "Check that a real on-chain transaction carries our builder code — the claim everything else rests on.",
    href: "/records#verify",
    cta: "Records — the suffix, byte by byte",
    falsifies: "One curl against a public node. If the bytes do not come back, the claim is false.",
  },
  {
    do_: "Check that the contract cannot hold anyone's money, rather than promising it won't.",
    href: "/records",
    cta: "Records — contract",
    falsifies: "0 payable functions, 0 transfers, 0 owner — each one a single grep over ClubRegistry.sol.",
  },
  {
    do_: "Read what does not work, written by us before you found it.",
    href: "/stack",
    cta: "System state — honest limits",
    falsifies: "One execution venue, two clubs, two members. The gaps are named on the page, not in a footnote.",
  },
];

export function JudgePath() {
  return (
    <section aria-labelledby="judge-path-title">
      <h2 className={styles.sectionTitle} id="judge-path-title">
        Reviewing this? Start here — about a minute
      </h2>
      <ol className={styles.judgePath}>
        {STEPS.map((s, i) => (
          <li key={s.href + i} className={styles.judgeStep}>
            <span className={styles.judgeNum} aria-hidden="true">
              {i + 1}
            </span>
            <div>
              <p className={styles.judgeDo}>{s.do_}</p>
              <p className={styles.note}>{s.falsifies}</p>
              <Link className={styles.textLink} href={s.href}>
                {s.cta}
              </Link>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
