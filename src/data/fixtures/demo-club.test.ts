// The cold-start fixture must be internally consistent AS OF ITS OWN capture time.
// It is a replay, not a live view: if its clock is allowed to run against the wall
// clock it starts making false claims — on Wed 25 Nov 2026, with the market open,
// it told visitors the market was "closed for the weekend" with prices "113 hours old".
import { describe, expect, it } from "vitest";
import fixture from "./demo-club.json";
import { isNavFresh } from "@/core/market-state";
import type { ClubView } from "@/core/types";

const view = fixture as ClubView;

describe("demo-club fixture — a replay that stays truthful", () => {
  it("declares when it was captured", () => {
    expect(view.replayAt).toBeTruthy();
    expect(Number.isNaN(Date.parse(view.replayAt!))).toBe(false);
  });

  it("every holding's STALE verdict is stale as of the capture time", () => {
    const at = new Date(view.replayAt!);
    for (const h of view.holdings) {
      expect(isNavFresh(h.navUpdatedAt, at), h.symbol).toBe(false);
      expect(h.verdict).toBe("STALE");
    }
  });

  it("refuses to buy, with a typed reason", () => {
    expect(view.canBuy).toBe(false);
    expect(view.blockedReason).toBe("STALE_FEED");
  });

  it("is single-language: English canonical brief, no alternate rendering", () => {
    expect(view.brief?.lang).toBe("en");
    // alternate was removed from the contract entirely — assert on the raw object
    expect((view as Record<string, unknown>).alternate).toBeUndefined();
    expect(view.brief?.briefHash).toMatch(/^0x[0-9a-f]{64}$/);
  });

  it("was captured on a weekend, when the market really was closed", () => {
    const day = new Date(view.replayAt!).getUTCDay(); // 0 = Sunday, 6 = Saturday
    expect([0, 6]).toContain(day);
  });
});
