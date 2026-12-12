// The landing pitch, in the order the house standard puts it: what it is, the
// problem, what this does that others can't, how it works, who it's for, the
// stack, and an honest status. Modelled on determination's Home — the sections
// that make a reviewer understand the idea before they touch the product.
//
// Every figure here is a literal because it is rendered server-side at request
// time from values that are checked elsewhere: the contract counts come from
// the live chain state via /api/clubs, the test and rule counts are asserted
// in CI, and scripts/facts.py re-reads each one from source when rendering the
// posters. Where a number would go stale silently, it is passed in instead.
import Link from "next/link";
import styles from "../page.module.css";

const BASESCAN = "https://basescan.org";
const REGISTRY = "0x69920F147E4b6DAe1694fD278854B89C70500d34";

export function StatStrip({
  clubs,
  proposals,
  votes,
}: {
  clubs: number;
  proposals: number;
  votes: number;
}) {
  const stats: Array<[string, string, string]> = [
    [String(clubs), "clubs", "live on mainnet"],
    [String(proposals), "proposals", "brief hash committed"],
    [String(votes), "vote counted", "one member, one vote"],
    ["0", "payable functions", "custody is impossible"],
    ["7", "named refusals", "each in plain words"],
    ["98", "automated tests", "82 TypeScript · 16 Solidity"],
  ];
  return (
    <section className={styles.statStrip} aria-label="Project status at a glance">
      {stats.map(([value, label, sub]) => (
        <div key={label} className={styles.stat}>
          <span className={styles.statValue}>{value}</span>
          <span className={styles.statLabel}>{label}</span>
          <span className={styles.statSub}>{sub}</span>
        </div>
      ))}
    </section>
  );
}

export function Problem() {
  return (
    <section>
      <h2 className={styles.sectionTitle}>The problem</h2>
      <div className={styles.twoUp}>
        <article className={styles.card}>
          <h3 className={styles.cardTitle}>One share costs more than most people can risk</h3>
          <p className={styles.cardBody}>
            A single share of the company someone actually wants to own can cost a week&rsquo;s
            pay. The usual answer is to save until you can afford a whole one, which means
            most people never start — and the people who most need the compounding wait
            longest for it.
          </p>
        </article>
        <article className={styles.card}>
          <h3 className={styles.cardTitle}>Buying together means trusting someone to hold the money</h3>
          <p className={styles.cardBody}>
            Pooling solves the price and creates a worse problem: somebody holds the pot.
            A treasury, a multisig, an admin key — every one of them is a person or a
            contract you have to trust, and the thing you are trusting them with is money
            you cannot afford to lose.
          </p>
        </article>
      </div>
    </section>
  );
}

export function WhatItDoes() {
  const items: Array<[string, string, string]> = [
    [
      "Custody is impossible, not just absent",
      "ClubRegistry has no payable function, no token transfer, no external call, and no owner or upgrade path. There is nothing to drain and nobody to trust — including us.",
      "grep -cE '^\\s*function .*payable' → 0",
    ],
    [
      "It refuses in writing",
      "Seven named refusals, each rendered as a sentence with the figure that caused it: not STALE_FEED but “the last official price is 33 hours old; buying reopens Monday.” Unknown fails closed — an RPC failure never reads as safe.",
      "one gate · 9 enforced rules",
    ],
    [
      "No model can move a dollar",
      "A committee writes the brief in plain language, and its output is prose only — hashed into the on-chain proposal, never parsed into a transaction parameter. Enforced by lint: the module that can sign cannot import the module that can be talked to.",
      "npx eslint . fails the build",
    ],
  ];
  return (
    <section>
      <h2 className={styles.sectionTitle}>What this does that a pooled app can&rsquo;t</h2>
      <div className={styles.threeUp}>
        {items.map(([title, body, proof]) => (
          <article key={title} className={styles.card}>
            <h3 className={styles.cardTitle}>{title}</h3>
            <p className={styles.cardBody}>{body}</p>
            <code className={styles.proof}>{proof}</code>
          </article>
        ))}
      </div>
    </section>
  );
}

export function HowItWorks() {
  const steps: Array<[string, string]> = [
    ["Create or join", "A club is a row on chain. Joining is a transaction from your own wallet."],
    ["The committee writes", "Models read a fact set that code built and write a brief. Every number in it is checked back against the facts; an invented figure is rejected."],
    ["Propose", "The brief's keccak256 goes on chain with the proposal, so the words cannot change afterwards."],
    ["Vote", "One member, one vote, inside a seven-day window. No weighting, no quorum games."],
    ["Buy, or be refused", "The gate runs: eligibility, market readable, pause, reference price, freshness, liquidity. Pass and you get an unsigned transaction to sign yourself. Fail and you get a reason."],
  ];
  return (
    <section>
      <h2 className={styles.sectionTitle}>How it works</h2>
      <ol className={styles.steps}>
        {steps.map(([title, body], i) => (
          <li key={title} className={styles.step}>
            <span className={styles.stepNum} aria-hidden="true">
              {i + 1}
            </span>
            <div>
              <h3 className={styles.cardTitle}>{title}</h3>
              <p className={styles.cardBody}>{body}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function WhoFor() {
  const who: Array<[string, string]> = [
    ["People buying their first share", "$1 is the minimum. You end up owning a real fraction of a real company, in your own wallet, not a position on someone's ledger."],
    ["Groups that already pool informally", "A savings circle, a team, a class fund. The coordination moves on chain; the money never does."],
    ["Anyone who has been asked to trust a treasury", "There is no treasury. The club's holdings are the sum of what its members already hold."],
  ];
  return (
    <section>
      <h2 className={styles.sectionTitle}>Who it&rsquo;s for</h2>
      <div className={styles.threeUp}>
        {who.map(([title, body]) => (
          <article key={title} className={styles.card}>
            <h3 className={styles.cardTitle}>{title}</h3>
            <p className={styles.cardBody}>{body}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

export function TheStack() {
  const rows: Array<[string, string]> = [
    ["Base mainnet · chain 8453", `ClubRegistry at ${REGISTRY.slice(0, 10)}…${REGISTRY.slice(-6)}, deployed in block 69,147,077`],
    ["Coinbase B20 tokenised stocks", "498 tokens read from the public API; 13 carry an official Chainlink NAV feed, and only those are buyable"],
    ["Builder Codes (ERC-8021)", "Every transaction carries the suffix for bc_ddtgtqp6, asserted before signing — an unattributed transaction throws instead of sending"],
    ["Smart wallets", "Passkey sign-in via @base-org/account — no seed phrase for a first-time owner"],
    ["Execution", "o1 Exchange as the primary route, returning unsigned transactions plus a Permit2 payload signed locally"],
    ["Committee", "Vultr Serverless Inference; without a key the brief falls back to a deterministic template that has its own tests"],
  ];
  return (
    <section>
      <h2 className={styles.sectionTitle}>The stack</h2>
      <div className={styles.card}>
        <dl className={styles.defList}>
          {rows.map(([k, v]) => (
            <div key={k} className={styles.defRow}>
              <dt className={styles.defKey}>{k}</dt>
              <dd className={styles.defVal}>{v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

export function HonestStatus() {
  return (
    <section>
      <h2 className={styles.sectionTitle}>Honest status</h2>
      <div className={styles.card}>
        <p className={styles.cardBody}>
          What is real: the registry is live and in use, with{" "}
          <Link href={`${BASESCAN}/address/${REGISTRY}`} className={styles.textLink}>
            every transaction checkable on BaseScan
          </Link>
          . Three of them — create, propose and vote on club 1 — carry the registered
          Builder Code <code className={styles.inlineCode}>bc_ddtgtqp6</code>.
        </p>
        <ul className={styles.gapList}>
          <li>
            <strong>No buy has executed.</strong> B20 tokens restrict transfers to
            whitelisted venues: three independent router routes revert with empty data on
            USDC&nbsp;→&nbsp;NVDAc while the quoter&rsquo;s simulation of the same swap
            succeeds. The buy path is approved and allowanced; the venue is the blocker,
            and it is not one we can route around.
          </li>
          <li>
            <strong>An earlier batch is attributed to a placeholder.</strong> Nine
            transactions were sent before the Builder Code was registered. They are real
            and the contract is real, but their suffix names a code that does not exist,
            so they do not count. Attribution cannot be applied retroactively.
          </li>
          <li>
            <strong>Two clubs, two members.</strong> The machinery is proven on mainnet.
            It is not yet a crowd.
          </li>
        </ul>
      </div>
    </section>
  );
}
