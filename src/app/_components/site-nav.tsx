"use client";

// The navigation, split out as a client component for one reason: a reader
// needs to know which page they are on. Mandate's console marks the active
// section and First Share did not, which is the difference between a navbar
// and a row of links.
import Link from "next/link";
import type { ReactElement } from "react";
import { usePathname } from "next/navigation";
import styles from "./site-header.module.css";

const LINKS: Array<{ href: string; label: string; icon: ReactElement }> = [
  {
    href: "/clubs",
    label: "Clubs",
    icon: (
      <svg viewBox="0 0 16 16" aria-hidden="true" className={styles.navIcon}>
        <circle cx="5.5" cy="6" r="2.4" />
        <circle cx="11" cy="6" r="2" />
        <path d="M1.6 13c0-2 1.7-3.2 3.9-3.2S9.4 11 9.4 13" />
        <path d="M11 9.9c1.9 0 3.4 1 3.4 2.6" />
      </svg>
    ),
  },
  {
    href: "/create",
    label: "Start a club",
    icon: (
      <svg viewBox="0 0 16 16" aria-hidden="true" className={styles.navIcon}>
        <circle cx="8" cy="8" r="6.2" />
        <path d="M8 5.2v5.6M5.2 8h5.6" />
      </svg>
    ),
  },
  {
    href: "/records",
    label: "Records",
    icon: (
      <svg viewBox="0 0 16 16" aria-hidden="true" className={styles.navIcon}>
        <path d="M3.4 2.2h7l2.2 2.2v9.4H3.4V2.2Z" />
        <path d="M10 2.2v2.6h2.6M5.6 8h4.8M5.6 10.8h4.8" />
      </svg>
    ),
  },
  {
    href: "/stack",
    label: "System state",
    icon: (
      <svg viewBox="0 0 16 16" aria-hidden="true" className={styles.navIcon}>
        <path d="M8 1.8 14.4 5 8 8.2 1.6 5 8 1.8Z" />
        <path d="M1.6 8.2 8 11.4l6.4-3.2M1.6 11.3 8 14.5l6.4-3.2" />
      </svg>
    ),
  },
];

export function SiteNav() {
  const pathname = usePathname();
  return (
    <nav className={styles.nav} aria-label="Main">
      {LINKS.map((l) => {
        const active = pathname === l.href || pathname.startsWith(l.href + "/");
        return (
          <Link
            key={l.href}
            href={l.href}
            className={active ? styles.navLinkActive : styles.navLink}
            aria-current={active ? "page" : undefined}
          >
            {l.icon}
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
