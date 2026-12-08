// Home / landing (UC-01) — the pitch, then the seeded demo club *into* which
// the visitor lands (workbook §6: the landing page opens into the club, not a sign-up).
import Link from "next/link";
import type { ClubView } from "@/core/types";
import fixture from "@/data/fixtures/demo-club.json";
import { ClubViewCard } from "./_components/club-view-card";
import styles from "./page.module.css";

export const dynamic = "force-dynamic";

const view = fixture as ClubView;

export default function Home() {
  // the replay is rendered as of the moment it was captured (fixture.replayAt),
  // never against the wall clock — see ClubView.replayAt
  const now = view.replayAt ? new Date(view.replayAt) : new Date();
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <p className={styles.brand}>First Share</p>
        <h1 className={styles.clubName}>
          Buy real shares together, from $1.
        </h1>
        <p className={styles.clubMeta}>
          A club is any group: friends, a team, a community. The club votes on what to buy. Each member buys from
          their own wallet, and the shares stay there. First Share never holds anyone&rsquo;s money.
        </p>
        <nav className={styles.navRow}>
          <Link className="btn btn--primary" href="/create">
            Start a club
          </Link>
          <Link className={styles.textLink} href={`/club/${view.club.id}`}>
            Open the demo club
          </Link>
          <Link className={styles.textLink} href="/clubs">
            Leaderboard
          </Link>
          <Link className={styles.textLink} href="/stack">
            System state
          </Link>
        </nav>
      </header>

      <ClubViewCard view={view} now={now} lang="en" />

      <footer className={styles.footer}>
        Non-custodial · Base mainnet · every club transaction carries our Builder Code (ERC-8021). Demo replay of a live
        club — real mainnet data recorded 22 Nov 2026.
      </footer>
    </main>
  );
}
