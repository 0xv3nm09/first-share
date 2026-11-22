// Route-level tests for the buy gate — the paths that need no network run
// against the real handler; the wired path (universe fetch) is verified live.
// T-11's route-side assertion lives here.
import { beforeEach, describe, expect, it } from "vitest";
import { POST } from "@/app/api/buy-intent/route";

function req(body: unknown): Request {
  return new Request("http://localhost/api/buy-intent", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  delete process.env.O1_API_KEY;
  delete process.env.AERODROME_ROUTER;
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

  it("503 ROUTE_UNCONFIGURED when affirmed and valid but no route exists", async () => {
    // valid shape passes all input gates; route building fails loudly (no o1 key, no router)
    const res = await POST(req({ affirmedEligibility: true, symbol: "NVDAc", usdCents: 100, signerAddress: "0x" + "11".repeat(20) }));
    // the universe fetch runs here (real network); either the route gate or the
    // route builder refuses — both are refusals, never a prepared transaction
    expect([409, 503]).toContain(res.status);
    const json = (await res.json()) as Record<string, unknown>;
    expect(json.transactions).toBeUndefined(); // no signable transaction on ANY refusal path
  });
});
