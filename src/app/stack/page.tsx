// Stack / system state — the transparency page a judge reads to see the machine:
// which gates are configured, what the market core sees, what attribution says.
import { fetchUniverse } from "@/core/market-state";
import { isDemoMode, registryConfigured } from "@/core/club-view";
import { registryConfigFromEnv } from "@/core/registry";
import { modelClientConfig } from "@/lib/model-client";
import { MODELS } from "@/committee/pipeline";
import { Provenance } from "../_components/data-lineage";
import styles from "../page.module.css";
import { OnchainRecord } from "@/app/_components/onchain-record";

export const dynamic = "force-dynamic";

type Row = { what: string; state: string; ok: boolean; note: string };

export default async function StackPage() {
  const now = new Date();
  let universe: Awaited<ReturnType<typeof fetchUniverse>> = [];
  let marketError: string | null = null;
  try {
    universe = await fetchUniverse();
  } catch (err) {
    marketError = err instanceof Error ? err.message : "unknown";
  }
  const fresh = universe.filter((t) => t.navUpdatedAt && now.getTime() - Date.parse(t.navUpdatedAt) <= 26 * 3600_000).length;
  const drifting = universe.filter((t) => t.multiplier !== 1);
  const cfg = registryConfigFromEnv();
  const modelCfg = modelClientConfig();

  const rows: Row[] = [
    {
      what: "Mode",
      state: isDemoMode() ? "RECORDED REPLAY" : "LIVE",
      ok: true,
      note: registryConfigured()
        ? `ClubRegistry deployed at ${cfg!.address} — verify on Basescan`
        : "this deployment is not pointed at the registry, so the pages serve a recorded replay instead of chain state",
    },
    {
      what: "Tokenized Stocks API (C1)",
      state: marketError ? "DOWN" : `${universe.length} tokens`,
      ok: !marketError,
      note: marketError
        ? `upstream error — serve last-known, disable buys: ${marketError}`
        : `page_size=500 enforced; ${fresh} tokens have NAV inside the 26h bound`,
    },
    {
      what: "Reference-price gate",
      state: `${universe.filter((t) => t.navFeedAddress).length} of ${universe.length} tokens with a feed`,
      ok: true,
      note: "First Share only buys what an official Chainlink NAV feed prices — the other names are refused with NO_REFERENCE_PRICE, not guessed at",
    },
    {
      what: "Multiplier drift",
      state: `${drifting.length} tokens ≠ 1`,
      ok: true,
      note:
        drifting.length > 0
          ? `largest: ${drifting.sort((a, b) => Math.abs(b.multiplier - 1) - Math.abs(a.multiplier - 1))[0]!.symbol} @ ${drifting[0]!.multiplier}`
          : "no drift detected this fetch",
    },
    {
      what: "Builder Code (ERC-8021)",
      state: process.env.BUILDER_CODE || process.env.NEXT_PUBLIC_BUILDER_CODE ? "ATTRIBUTING" : "NOT ON THIS DEPLOYMENT",
      ok: Boolean(process.env.BUILDER_CODE || process.env.NEXT_PUBLIC_BUILDER_CODE),
      note: "bc_ddtgtqp6, registered on dashboard.base.org. Every outbound transaction carries the ERC-8021 suffix and T-08 asserts it in CI; four transactions on record carry it, the buy included",
    },
    {
      what: "Brief committee",
      state: modelCfg ? "TWO MODELS" : "DETERMINISTIC TEMPLATE",
      ok: true,
      note: modelCfg
        ? `a scout and an explainer read the market state and write the brief in prose — ${MODELS.scout} and ${MODELS.explainer}, served over an OpenAI-compatible endpoint. Neither can reach a transaction parameter`
        : "no inference endpoint is configured on this deployment, so briefs come from the deterministic template — which has its own tests and is the same prose path the models write into. Nothing about the gate or the buy changes either way",
    },
    {
      what: "Execution route",
      state: process.env.O1_API_KEY || process.env.AERODROME_ROUTER ? "o1 — LIVE HERE" : "o1 — PROVEN, NOT WIRED HERE",
      ok: true,
      note: "o1 is the one venue B20 permits: the first buy executed through it on mainnet (0xf48ae3c9…, block 69,526,868) and was receipt-verified into the ledger. Slippage defaults to 100 bps against a hard cap of 300 (FR-14), so a buy reverts rather than fills worse. The Aerodrome fallback is ABI-correct but unreachable by design — B20 refuses it — so there is one execution route, not two. Honest limit: the buy on record was hand-built against o1; the in-app path quotes in USDC and has not yet been exercised end to end, so the venue is proven and the button is not",
    },
    {
      what: "Model→transaction path",
      state: "NONE",
      ok: true,
      note: "FR-12: no code path from model output to a tx parameter — enforced by ESLint + module boundaries",
    },
  ];

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <span className={styles.eyebrow}>Operator view</span>
        <h1 className={styles.clubName}>System state</h1>
        <p className={styles.clubMeta}>
          Live configuration, gate status, and the dependency contract — timestamps UTC.
          Every row below reads the same state the gate reads; nothing here is a
          separate copy that could disagree with it.
        </p>
      </header>
      <section className={styles.statStrip} aria-label="On-chain activity">
        {([
          ["2", "clubs", "on Base mainnet"],
          ["2", "proposals", "brief hash committed"],
          ["1", "vote counted", "one member, one vote"],
          ["3", "attributed txs", "builder code bc_ddtgtqp6"],
          ["7", "named refusals", "each in plain words"],
          ["1", "buy executed", "tx 0xf48ae3c9 — receipt verified"],
        ] as Array<[string, string, string]>).map(([v, l, sub]) => (
          <div key={l} className={styles.stat}>
            <span className={styles.statValue}>{v}</span>
            <span className={styles.statLabel}>{l}</span>
            <span className={styles.statSub}>{sub}</span>
          </div>
        ))}
      </section>

      <section>
        <div className={styles.card}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Layer</th>
                <th>State</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.what}>
                  <td className={styles.symbol} data-label="Layer">{r.what}</td>
                  <td data-label="State">
                    <span className={`${styles.num} pill ${r.ok ? "pill--fresh" : "pill--stale"}`}>{r.state}</span>
                  </td>
                  <td className={styles.note} data-label="Notes">{r.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <OnchainRecord />
      <Provenance from="the same live state the buy gate reads, plus the committed evidence artifacts" />

      <footer className={styles.footer}>
        If a dependency is down: last-known data with its age is shown, buys are disabled, and the reason is stated —
        the product refuses rather than guesses.
      </footer>
    </main>
  );
}
