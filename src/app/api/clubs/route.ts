// Clubs API — leaderboard/list rows from the indexer read model.
import { NextResponse } from "next/server";
import { buildLeaderboard, isDemoMode } from "@/core/club-view";
import { syncRegistry } from "@/indexer/sync";
import { registryConfigFromEnv } from "@/core/registry";

export const dynamic = "force-dynamic";

export async function GET() {
  if (isDemoMode()) {
    return NextResponse.json({ demoMode: true, clubs: [] });
  }
  const cfg = registryConfigFromEnv()!;
  try {
    await syncRegistry(cfg);
  } catch (err) {
    // dependency-down (workbook §12): serve the read model + say why
    return NextResponse.json({
      demoMode: false,
      clubs: buildLeaderboard(),
      syncError: err instanceof Error ? err.message.slice(0, 80) : "sync unavailable",
    });
  }
  return NextResponse.json({ demoMode: false, clubs: buildLeaderboard() });
}
