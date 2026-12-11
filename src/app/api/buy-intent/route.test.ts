// Route-level tests for the buy gate. Every case here is hermetic: the upstream
// is stubbed, so the suite proves the same thing on a judge's laptop, in CI and
// on an offline machine. (It previously reached the live Coinbase API and so
// returned a different status depending on the network — a test that passes for
// reasons it does not state is worse than no test.)
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/buy-intent/route";

// The on-chain pause read is its own gate with its own tests (src/core/pause).
// Here it is pinned to "not paused" so each case proves the ONE gate it names;
// left live it fails closed on a stubbed network and masks everything after it.
vi.mock("@/core/pause", () => ({ readPausedFor: async () => false }));

function req(body: unknown): Request {
  return new Request("http://localhost/api/buy-intent", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

const GOOD_SIGNER = "0x" + "11".repeat(20);
const TOKEN = "0x" + "22".repeat(20);

/** Stub the tokenized-stocks upstream with one NAV-fed, unpaused token. */
function stubUniverse(navUpdatedAt: string) {
  vi.stubGlobal("fetch", async (url: string) =>
    String(url).includes("/nav-feeds")
      ? new Response(
          JSON.stringify({
            nav_feeds: [{ contract_address: TOKEN, nav_feed_address: "0x" + "33".repeat(20) }],
          }),
          { status: 200 },
        )
      : new Response(
          JSON.stringify({
            tokens: [
              {
                symbol: "NVDAc",
                contract_address: TOKEN,
                decimals: 8,
                multiplier: "1",
                nav_price: "100.00",
                nav_price_updated_at: navUpdatedAt,
              },
            ],
          }),
          { status: 200 },
        ),
  );
}

beforeEach(() => {
  delete process.env.O1_API_KEY;
  delete process.env.AERODROME_ROUTER;
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("POST /api/buy-intent — the gate comes FIRST (FR-11, T-11)", () => {
  it("403 INELIGIBLE without affirmation — nothing below the gate runs", async () => {
    const res = await POST(req({ affirmedEligibility: false, symbol: "NVDAc", usdCents: 100, signerAddress: "0x" + "11".repeat(20) }));
    expect(res.status).toBe(403);
    const json = (await res.json()) as { blockedReason?: string };
    expect(json.blockedReason).toBe("INELIGIBLE");
  });

  it("400 on a malformed body", async () => {
    const res = await POST(new Request("http://localhost/api/buy-intent", { method: "POST", body: "not json" }));
    expect(res.status).toBe(400);
  });

  it("400 on a bad signer before any upstream call", async () => {
    const res = await POST(req({ affirmedEligibility: true, symbol: "NVDAc", usdCents: 100, signerAddress: "0xdead" }));
    expect(res.status).toBe(400);
    const json = (await res.json()) as { error?: string };
    expect(json.error).toBe("BAD_SIGNER");
  });

  it("400 on an out-of-range amount", async () => {
    const res = await POST(req({ affirmedEligibility: true, symbol: "NVDAc", usdCents: 5, signerAddress: "0x" + "11".repeat(20) }));
    expect(res.status).toBe(400);
    const json = (await res.json()) as { error?: string };
    expect(json.error).toBe("BAD_AMOUNT");
  });

  it("400 on a malformed symbol — either case of the c suffix is fine, garbage is not", async () => {
    const res = await POST(req({ affirmedEligibility: true, symbol: "NVDAX", usdCents: 100, signerAddress: "0x" + "11".repeat(20) }));
    expect(res.status).toBe(400);
    const json = (await res.json()) as { error?: string };
    expect(json.error).toBe("BAD_SYMBOL");
  });

  it("refuses, never prepares a transaction, when no route is configured", async () => {
    // Valid shape passes every input gate and the market gate (fresh feed), so
    // execution reaches route building — which has no o1 key and no verified
    // router, and must refuse rather than improvise.
    stubUniverse(new Date().toISOString());
    const res = await POST(req({ affirmedEligibility: true, symbol: "NVDAc", usdCents: 100, signerAddress: GOOD_SIGNER }));
    expect([409, 503]).toContain(res.status);
    const json = (await res.json()) as Record<string, unknown>;
    expect(json.transactions).toBeUndefined(); // no signable transaction on ANY refusal path
  });

  it("503 MARKET_DATA_UNAVAILABLE when the market cannot be read — stated, not an unhandled 500", async () => {
    // The gate cannot be evaluated without the market, so the only safe answer
    // is a refusal that names itself. Regression test: this path used to fall
    // through to a generic 500 that also relayed the internal error text.
    vi.stubGlobal("fetch", async () => {
      throw new TypeError("fetch failed");
    });
    const res = await POST(req({ affirmedEligibility: true, symbol: "NVDAc", usdCents: 100, signerAddress: GOOD_SIGNER }));
    expect(res.status).toBe(503);
    const json = (await res.json()) as Record<string, unknown>;
    expect(json.blockedReason).toBe("MARKET_DATA_UNAVAILABLE");
    expect(json.transactions).toBeUndefined();
    expect(JSON.stringify(json)).not.toContain("fetch failed"); // no internal text crosses the edge
  });

  it("refuses a stale feed with the reason and the age, on stubbed data", async () => {
    // 40 h old: past the 26 h bound. Deterministic, so it proves the bound
    // rather than whatever the live feed happens to be doing today.
    stubUniverse(new Date(Date.now() - 40 * 3600_000).toISOString());
    const res = await POST(req({ affirmedEligibility: true, symbol: "NVDAc", usdCents: 100, signerAddress: GOOD_SIGNER }));
    expect(res.status).toBe(409);
    const json = (await res.json()) as Record<string, unknown>;
    expect(json.blockedReason).toBe("STALE_FEED");
    expect(json.navAgeHours).toBe(40);
    expect(json.transactions).toBeUndefined();
  });
});
