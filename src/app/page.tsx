// Home / landing (UC-01) — the pitch, then the seeded demo club *into* which
// the visitor lands (workbook §6: the landing page opens into the club, not a sign-up).
import Link from "next/link";
import type { ClubView } from "@/core/types";
import fixture from "@/data/fixtures/replay-club.json";
import { ClubViewCard } from "./_components/club-view-card";
import { JudgePath } from "./_components/judge-path";
import { OnchainRecord } from "./_components/onchain-record";
import {
  HonestStatus,
  HowItWorks,
  Problem,
  StatStrip,
  TheStack,
  WhatItDoes,
  WhoFor,
} from "./_components/landing-sections";
import styles from "./page.module.css";

export const dynamic = "force-dynamic";

const view = fixture as ClubView;

export default function Home() {
  // the replay is rendered as of the moment it was captured (fixture.replayAt),
  // never against the wall clock — see ClubView.replayAt
  const now = view.replayAt ? new Date(view.replayAt) : new Date();
  return (
    <main className={styles.page}>
      <section className={styles.hero}>
        <div className={styles.heroCopy}>
          <p className={styles.brand}>ClubRegistry live on Base mainnet</p>
          <h1 className={`${styles.clubName} ${styles.heroTitle}`}>
            Invest as a group.{" "}
            <span className={styles.heroAccent}>Nobody holds the money.</span>
          </h1>
          <p className={styles.heroLede}>
            A club is any group — friends, a team, a community. It proposes, commits the
            case in writing and votes, all on chain. Then every member executes from their
            own wallet into their own wallet. There is no pot, no organiser holding it, and
            no treasury to trust: the contract has no way to receive a token at all.
          </p>
        </div>
        {/* Three plates in perspective: one share, divided, each part held by
            someone. The front plate carries a real holding from the replay. */}
        <div className={styles.heroStack} aria-hidden="true">
          <div className={styles.heroPlate} />
          <div className={styles.heroPlate} />
          {/* The figure below is from the recorded replay, not from the live
              club, and says so. The eyebrow above claims the CONTRACT is live,
              which is true; letting a fixture number sit unlabelled beside that
              claim would read as live traction we do not have. */}
          <div className={styles.heroPlate}>
            <span className={styles.heroTicker}>NVDAc · recorded replay</span>
            <span className={styles.heroFigure}>0.03101668</span>
            <span className={styles.heroNote}>
              share-equivalent summed from 14 members&rsquo; own wallets — recorded
              22 Nov 2026. The live registry holds 2 clubs and 1 receipt-verified buy.
            </span>
          </div>
        </div>
      </section>
      <nav className={styles.navRow} style={{ marginTop: 0 }}>
        <Link className="btn btn--primary" href="/create">
          Start a club
        </Link>
        <Link className={styles.textLink} href={`/club/${view.club.id}`}>
          Open the recorded club
        </Link>
      </nav>

      <StatStrip clubs={2} proposals={2} votes={1} />

      {/* Placed against the stat strip deliberately: the numbers above are a
          claim, and the first thing offered after them is the way to check it. */}
      <JudgePath />

      <Problem />
      <WhatItDoes />
      <HowItWorks />

      {/* The live entry point: the pitch ends by opening INTO the product. */}
      <section>
        <h2 className={styles.sectionTitle}>See it work</h2>
        <p className={styles.cardBody} style={{ marginBottom: "var(--sp-4)" }}>
          A replay of a real club, captured from Base mainnet. Open the inspector on any
          holding to see the calls behind the number — and note the buy panel, which is
          disabled with the reason written out.
        </p>
      </section>
      <ClubViewCard view={view} now={now} />
      <OnchainRecord />
      <WhoFor />
      <TheStack />
      <HonestStatus />

      <footer className={styles.footer}>
        Non-custodial · Base mainnet · every club transaction carries our Builder Code (ERC-8021). Recorded replay of a live
        club — real mainnet data recorded 22 Nov 2026.
      </footer>
    </main>
  );
}
