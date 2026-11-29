// Club page (UC-01..UC-06) — read-only everything without a wallet; acting
// unlocks with one (workbook §6). Renders the ClubView JSON from the builder.
// Language (09 guide §1): ?lang= wins, then the viewer's saved choice (the
// toggle redirects with the param), then English — never the club's own lang.
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { buildClubView, isDemoMode } from "@/core/club-view";
import { ClubViewCard } from "@/app/_components/club-view-card";
import { ClubActions } from "@/app/_components/club-actions";
import { BuyPanel } from "@/app/_components/buy-panel";
import { LangToggle } from "@/app/_components/lang-toggle";
import { alternateFor, resolveLang, type Lang } from "@/core/lang";
import { registryConfigFromEnv } from "@/core/registry";
import type { Address } from "viem";
import styles from "../../page.module.css";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ lang?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  // FR-13 — shareable URL with a preview card (the OG image route draws it)
  return {
    title: `Hissa club #${id}`,
    openGraph: { title: `Hissa club #${id}`, description: "A shareholders' club on Base mainnet." },
  };
}

export default async function ClubPage({ params, searchParams }: Props) {
  const { id } = await params;
  const sp = await searchParams;
  const now = new Date();
  const demo = isDemoMode();
  // demo mode serves the seeded fixture for its string id ("demo-first-share");
  // live mode requires a numeric club id from the registry
  const clubId = Number(id);
  if (!demo && (!Number.isInteger(clubId) || clubId < 0)) notFound();
  const viewId = demo ? 0 : clubId;

  let view;
  let memberCount = 0;
  try {
    view = await buildClubView(viewId, now);
    memberCount = view.club.memberCount;
  } catch {
    notFound();
  }

  const lang = resolveLang({ query: sp.lang });
  const ur = lang === "ur";
  // the toggle's second option is the club's OTHER language — a constant, never
  // swapped with the current one (swapping rendered "English · English" in Urdu view)
  const toggleAlt = (view.alternate?.lang ?? alternateFor(view.club.lang, "en")) as Lang | null;

  // a replayed fixture renders as of the moment it was captured, not the wall clock
  const shownAt = demo && view.replayAt ? new Date(view.replayAt) : now;

  const cfg = registryConfigFromEnv();
  const registryAddress = (cfg?.address ?? null) as Address | null;
  const briefSymbol = view.brief
    ? (view.proposals.sort((a, b) => b.votes - a.votes)[0]?.symbol ?? view.holdings[0]?.symbol ?? null)
    : null;

  return (
    <main className={styles.page} lang={lang} dir={ur ? "rtl" : "ltr"}>
      <header className={styles.header}>
        <p className={styles.brand}>Hissa</p>
        <h1 className={styles.clubName}>{view.club.name}</h1>
        <p className={styles.clubMeta} dir="ltr">
          {memberCount} members · {view.holdings.length} holdings · every share sits in a member&apos;s own wallet
        </p>
        {demo && <span className={styles.replayTag}>Demo replay — real mainnet data, recorded 22 Nov 2026</span>}
        <LangToggle current={lang} alternate={toggleAlt} />
      </header>

      <ClubViewCard view={view} now={shownAt} lang={lang} />

      <section>
        <h2 className={styles.sectionTitle}>{ur ? "کارروائی" : "Act"}</h2>
        <div className={styles.card + " " + styles.buyPanel}>
          <ClubActions
            registryAddress={registryAddress}
            clubId={viewId}
            isMember={false}
            lang={ur ? "ur" : "en"}
            briefHash={view.brief?.briefHash ?? null}
            briefSymbol={briefSymbol}
            briefToken={
              view.holdings.find((h) => h.symbol === briefSymbol)?.contract ??
              view.holdings[0]?.contract ??
              null
            }
            openProposals={view.proposals.map((p) => ({ id: p.id, symbol: p.symbol, votes: p.votes }))}
          />
        </div>
      </section>

      <section>
        <h2 className={styles.sectionTitle}>{ur ? "خریداری پر عمل" : "Execute the buy"}</h2>
        <div className={styles.card}>
          <BuyPanel
            symbol={view.proposals.sort((a, b) => b.votes - a.votes)[0]?.symbol ?? view.holdings[0]?.symbol ?? null}
            canBuy={view.canBuy}
            blockedReason={view.blockedReason}
            registryConfigured={!demo}
            clubId={viewId}
            lang={ur ? "ur" : "en"}
          />
        </div>
      </section>

      <footer className={styles.footer} dir="ltr">
        Non-custodial · Base mainnet · every club transaction carries our Builder Code (ERC-8021).
      </footer>
    </main>
  );
}
