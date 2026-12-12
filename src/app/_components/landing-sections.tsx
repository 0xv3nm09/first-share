// The landing pitch, in the order the house standard puts it: what it is, the
// problem, what this does that others can't, how it works, who it's for, the
// stack, and an honest status — the sections that make a reviewer understand
// the idea before they touch the product.
//
// Figures here are rendered server-side at request time from values checked
// elsewhere: contract counts come from live chain state via /api/clubs, and
// scripts/facts.py re-reads each one from source when rendering the posters.
// The test count is read from evidence/tests.json rather than typed, because
// typed it drifted — the strip said 98 while the poster said 104, which is
// exactly the disagreement this project claims to make impossible.
import Link from "next/link";
import testRun from "../../../evidence/tests.json";
import { UNIVERSE_SNAPSHOT } from "@/core/market-state";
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
    [
      String(testRun.passed + testRun.sol_tests),
      "automated tests",
      `${testRun.passed} TypeScript · ${testRun.sol_tests} Solidity`,
    ],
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
          <h3 className={styles.cardTitle}>Tokenisation solved the price. It did not solve the trust.</h3>
          <p className={styles.cardBody}>
            A tokenised share is divisible, so anyone can already buy a dollar of one on
            their own. What nobody has solved is the part that actually stops groups: the
            moment several people want to act <em>together</em>, somebody has to hold the
            money while they decide.
          </p>
        </article>
        <article className={styles.card}>
          <h3 className={styles.cardTitle}>Every group fund has a person you have to trust</h3>
          <p className={styles.cardBody}>
            A treasury, a multisig, an organiser with the spreadsheet. Each one is a
            custodian, and the thing you are trusting them with is money you cannot afford
            to lose. That is why most informal investment groups stay informal — and why
            the ones that don&rsquo;t end badly, end badly in the same way.
          </p>
        </article>
      </div>
    </section>
  );
}

export function WhatItDoes() {
  const items: Array<[string, string, string]> = [
    [
      "The coordination is on chain; the money never is",
      "The club votes, commits the brief hash and records the decision — and ClubRegistry has no payable function, no token transfer, no external call and no owner. There is nothing to drain and nobody to trust, us included.",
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
      <h2 className={styles.sectionTitle}>What this does that a pooled fund can&rsquo;t</h2>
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
    ["Groups that already invest together informally", "A savings circle, a team, a group of friends with a spreadsheet. The deciding moves on chain; the money never does, so nobody has to be the one holding it."],
    ["Anyone who has been asked to trust a treasury", "There is no treasury. The club's holdings are the sum of what its members already hold in their own wallets, read from chain."],
    ["People making their first equity decision", "$1 is the minimum, and the brief explains the stock in plain language — with every number in it checked against the fact set before you see it."],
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
    ["Coinbase B20 tokenised stocks", `${UNIVERSE_SNAPSHOT.tokens} tokens read from the public API at the ${UNIVERSE_SNAPSHOT.measured} capture, of which ${UNIVERSE_SNAPSHOT.withNavFeed} carry an official Chainlink NAV feed — only those are buyable. The universe moves; /stack reads the live count`],
    ["Builder Codes (ERC-8021)", "Every transaction carries the suffix for bc_ddtgtqp6, asserted before signing — an unattributed transaction throws instead of sending"],
    ["Smart wallets", "Passkey sign-in via @base-org/account — no seed phrase for a first-time owner"],
    ["Execution", "o1 Exchange as the primary route, returning unsigned transactions plus a Permit2 payload signed locally"],
    ["Brief committee", "two models over an OpenAI-compatible endpoint write the brief in prose; with no endpoint configured it falls back to a deterministic template that has its own tests. Neither path can reach a transaction parameter"],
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
          What is real: the whole loop has run on mainnet — create, propose, vote and a
          receipt-verified buy, with{" "}
          <Link href={`${BASESCAN}/address/${REGISTRY}`} className={styles.textLink}>
            every transaction checkable on BaseScan
          </Link>
          . Four of them — create, propose, vote and the buy — carry the registered
          Builder Code <code className={styles.inlineCode}>bc_ddtgtqp6</code>.
        </p>
        <ul className={styles.gapList}>
          <li>
            <strong>One execution venue, not two.</strong> B20 restricts which venues may
            initiate a transfer: three independent router routes revert with empty data on
            USDC&nbsp;→&nbsp;NVDAc while the quoter simulates the same swap successfully.
            o1 is whitelisted and the first buy went through it. The Aerodrome fallback is
            unreachable by design, so if o1 is down the gate refuses rather than routing
            elsewhere — the safe failure, but a single point of execution.
          </li>
          <li>
            <strong>An earlier batch is attributed to a placeholder.</strong> Nine
            transactions were sent before the Builder Code was registered. They are real
            and the contract is real, but their suffix names a code that does not exist,
            so they do not count. Attribution cannot be applied retroactively.
          </li>
          <li>
            <strong>Two clubs, two members, one buy.</strong> The machinery is proven on
            mainnet end to end. It is not yet a crowd.
          </li>
        </ul>
      </div>
    </section>
  );
}
