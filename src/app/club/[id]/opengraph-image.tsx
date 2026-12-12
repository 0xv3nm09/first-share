// FR-13 — the share card: an OG image drawn from the ClubView facts.
// File convention: default export renders the image for /club/[id].
import { ImageResponse } from "next/og";
import { buildClubView } from "@/core/club-view";
import fixture from "@/data/fixtures/replay-club.json";
import type { ClubView } from "@/core/types";

export const dynamic = "force-dynamic";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const clubId = Number(id);
  let view: ClubView;
  if (Number.isInteger(clubId) && clubId >= 0) {
    try {
      view = await buildClubView(clubId);
    } catch {
      view = fixture as ClubView;
    }
  } else {
    view = fixture as ClubView;
  }
  const holdings = view.holdings
    .map((h) => `${h.symbol} ${h.shareEquivalent}`)
    .join("  ·  ");

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "linear-gradient(135deg, #072a20 0%, #0b3d2e 60%, #11543d 100%)",
          color: "#ffffff",
          padding: 64,
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ fontSize: 30, fontWeight: 700, letterSpacing: 0 }}>First Share</div>
          <div style={{ fontSize: 24, opacity: 0.8 }}>Base mainnet</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ fontSize: 72, fontWeight: 700, lineHeight: 1.1 }}>{view.club.name}</div>
          <div style={{ fontSize: 34, opacity: 0.9 }}>
            {`${view.club.memberCount} members owning real shares together, from $1 each`}
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ fontSize: 28, opacity: 0.95 }}>{holdings || "first buy pending"}</div>
          <div style={{ fontSize: 22, opacity: 0.65 }}>
            {`Non-custodial · every transaction Builder-Code attributed · ${new Date().toISOString().slice(0, 10)}`}
          </div>
        </div>
      </div>
    ),
    size,
  );
}
