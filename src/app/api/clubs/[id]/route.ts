// Club detail API — the ClubView JSON the UI renders from (workbook §20 contract).
import { NextResponse } from "next/server";
import { buildClubView, isDemoMode } from "@/core/club-view";
import { syncRegistry } from "@/indexer/sync";
import { registryConfigFromEnv } from "@/core/registry";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  // demo mode serves the seeded fixture for its string id too — the API must
  // accept exactly what the UI links to (audit A5)
  if (isDemoMode()) {
    return NextResponse.json({ demoMode: true, club: await buildClubView(0) });
  }
  const clubId = Number(id);
  if (!Number.isInteger(clubId) || clubId < 0) {
    return NextResponse.json({ error: "BAD_CLUB_ID" }, { status: 400 });
  }
  try {
    const cfg = registryConfigFromEnv()!;
    await syncRegistry(cfg);
    return NextResponse.json({ demoMode: false, club: await buildClubView(clubId) });
  } catch (err) {
    return NextResponse.json(
      { error: "CLUB_VIEW_FAILED", message: err instanceof Error ? err.message : "unknown" },
      { status: 500 },
    );
  }
}
