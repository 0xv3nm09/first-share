// Site header — on every page, because every page except the landing one was
// a dead end. A judge is told to open /club/demo-dollar-club and then, four
// steps later, to open /stack; until now there was no link between them.
//
// It also carries the one piece of state a reader needs before trusting
// anything on the page: whether they are looking at a replay or at live chain
// data. That is read from the same `isDemoMode()` the pages themselves use, so
// the chip cannot disagree with the content under it.
import Link from "next/link";
import { isDemoMode } from "@/core/club-view";
import { SiteNav } from "./site-nav";
import styles from "./site-header.module.css";

export function SiteHeader() {
  const demo = isDemoMode();
  return (
    <header className={styles.bar}>
      <div className={styles.inner}>
        <Link href="/" className={styles.brand} aria-label="First Share — home">
          <svg className={styles.mark} viewBox="0 0 40 40" aria-hidden="true" focusable="false">
            <circle cx="20" cy="20" r="18" className={styles.markDisc} />
            <g className={styles.markCut}>
              <path d="M20 2 L20 20" />
              <path d="M20 20 L35.6 29" />
              <path d="M20 20 L4.4 29" />
            </g>
          </svg>
          <span className={styles.wordmark}>First Share</span>
        </Link>
        {/* The tagline rides with the wordmark, as in Mandate's header: a
            reader learns what this is before they learn where to click. */}
        <span className={styles.tagline}>one share, split many ways</span>

        <SiteNav />

        <span
          className={demo ? styles.chipDemo : styles.chipLive}
          title={
            demo
              ? "No registry configured — the pages render a recorded replay of real mainnet data."
              : "A ClubRegistry address is configured; clubs and holdings are read from Base mainnet."
          }
        >
          <span className={styles.dot} aria-hidden="true" />
          {demo ? "Demo replay" : "Base mainnet · live"}
        </span>
      </div>
    </header>
  );
}
