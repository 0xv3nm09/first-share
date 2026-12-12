// Clubs API — leaderboard/list rows from the indexer read model.
import { NextResponse } from "next/server";
import { buildLeaderboard, isDemoMode } from "@/core/club-view";
import { syncRegistry, syncState, syncStatus } from "@/indexer/sync";
import { registryConfigFromEnv } from "@/core/registry";

export const dynamic = "force-dynamic";

export async function GET() {
  if (isDemoMode()) {
    return NextResponse.json({ demoMode: true, clubs: [] });
  }
  const cfg = registryConfigFromEnv()!;
  // Current state first and awaited; the historical scan may lag without
  // making the list wrong (see syncState).
  try {
    await syncState(cfg);
  } catch (err) {
    return NextResponse.json({
      demoMode: false,
      clubs: buildLeaderboard(),
      sync: syncStatus(),
      syncError: err instanceof Error ? err.message.slice(0, 120) : "chain unreachable",
    });
  }
  void syncRegistry(cfg).catch(() => {});
  return NextResponse.json({ demoMode: false, clubs: buildLeaderboard(), sync: syncStatus() });
}
