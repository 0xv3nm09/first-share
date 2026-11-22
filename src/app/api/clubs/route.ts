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
  await syncRegistry(cfg);
  return NextResponse.json({ demoMode: false, clubs: buildLeaderboard() });
}
