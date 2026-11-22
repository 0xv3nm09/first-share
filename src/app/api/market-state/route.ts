// Market-state API — the deterministic facts the whole app renders from (workbook §7 C1).
import { NextResponse } from "next/server";
import { fetchUniverse, verdictOf } from "@/core/market-state";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const now = new Date();
    const universe = await fetchUniverse();
    const withVerdicts = universe.map((t) => ({
      symbol: t.symbol,
      name: t.name,
      contract: t.contract,
      multiplier: t.multiplier,
      navPrice: t.navPrice,
      navUpdatedAt: t.navUpdatedAt,
      verdict: verdictOf(t, { now }),
      totalSupply: t.totalSupply,
    }));
    return NextResponse.json({
      count: universe.length,
      fresh: withVerdicts.filter((t) => t.verdict === "FRESH").length,
      stale: withVerdicts.filter((t) => t.verdict === "STALE").length,
      paused: withVerdicts.filter((t) => t.verdict === "PAUSED").length,
      tokens: withVerdicts,
      now: now.toISOString(),
    });
  } catch (err) {
    // workbook §12: dependency-down → last-known with age, buys disabled, state why
    return NextResponse.json(
      { error: "UPSTREAM_DOWN", message: err instanceof Error ? err.message : "unknown" },
      { status: 503 },
    );
  }
}
