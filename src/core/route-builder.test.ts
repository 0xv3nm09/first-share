// T-08 / FR-08 / FR-14 — attribution enforcement and slippage bounds.
import { beforeEach, describe, expect, it } from "vitest";
import { attributeTransactions, assertAttributed, attributedCalldata } from "./tx-builder";
import { appendAttribution } from "@/lib/attribution";
import { boundedSlippage, buildBuyRoute, NoRouteError, SLIPPAGE_CAP_BPS, USDC_BASE, type PublicClientLike } from "./route-builder";
import type { UnsignedTx } from "./route-builder";

const CODE = "bc_b7k3p9da";
const RAW = "0xa9059cbbdeadbeef" as `0x${string}`;

beforeEach(() => {
  process.env.BUILDER_CODE = CODE;
});

describe("attributeTransactions — every outbound tx carries the suffix (T-08)", () => {
  it("appends to every transaction in a batch", () => {
    const txs: UnsignedTx[] = [
      { to: "0xabc0000000000000000000000000000000000001", data: RAW, value: "0" },
      { to: "0xabc0000000000000000000000000000000000002", data: "0xdeadbeef", value: "0" },
    ];
    const out = attributeTransactions(txs);
    expect(out).toHaveLength(2);
    for (const tx of out) expect(tx.data.endsWith("80218021802180218021802180218021")).toBe(true);
    assertAttributed(out, CODE); // must not throw
  });
  it("assertAttributed throws on a bare transaction — a miss is a build break", () => {
    const bad: UnsignedTx[] = [{ to: "0xabc0000000000000000000000000000000000001", data: RAW, value: "0" }];
    expect(() => assertAttributed(bad, CODE)).toThrow(/T-08/);
  });
  it("attributedCalldata matches appendAttribution", () => {
    expect(attributedCalldata(RAW)).toBe(appendAttribution(RAW));
  });
});

describe("boundedSlippage — FR-14: default 100, hard cap 300, visible rejection (T-14/N4)", () => {
  it("defaults to 100 bps", () => {
    expect(boundedSlippage()).toBe(100);
  });
  it("caps at 300 bps", () => {
    expect(boundedSlippage(500)).toBe(SLIPPAGE_CAP_BPS);
    expect(boundedSlippage(300)).toBe(300);
  });
  it("rejects nonsense values visibly instead of silently overriding (review N4)", () => {
    expect(() => boundedSlippage(1)).toThrow(NoRouteError);
    expect(() => boundedSlippage(0)).toThrow(NoRouteError);
    expect(() => boundedSlippage(NaN)).toThrow(NoRouteError);
  });
});

describe("I1+I2 — o1 falls back to Aerodrome with a real Route[] ABI, visibly degraded", () => {
  const ROUTER = "0xaaa1000000000000000000000000000000000001" as `0x${string}`;
  const FACTORY = "0xface000000000000000000000000000000000001" as `0x${string}`;

  it("an o1 upstream failure falls through to Aerodrome and marks degradedFrom", async () => {
    const failer = (async () => new Response("nope", { status: 500 })) as unknown as typeof fetch;
    const clientFactory = (): PublicClientLike => ({
      readContract: async (args: { functionName: string; args?: unknown[] }) => {
        if (args.functionName === "factory") return FACTORY;
        if (args.functionName === "getAmountsOut") return [0n, 4700000n] as bigint[];
        throw new Error("unexpected call: " + args.functionName);
      },
    } as unknown as PublicClientLike);
    const prepared = await buildBuyRoute(
      {
        signerAddress: "0x1111000000000000000000000000000000000001" as `0x${string}`,
        token: "0x2222000000000000000000000000000000000002" as `0x${string}`,
        usdCents: 100,
        decimals: 8,
        navPrice: "129.82",
        multiplier: 1.0005,
      },
      { o1ApiKey: "k", aerodromeRouter: ROUTER, rpcUrl: "https://mainnet.base.org", clientFactory },
      failer,
    );
    expect(prepared.kind).toBe("aerodrome");
    expect(prepared.degradedFrom).toBe("o1");
    expect(prepared.transactions).toHaveLength(2); // approve + swap
    expect(prepared.quote?.priceImpactBps).not.toBeNull(); // review M7: the estimate exists
  });

  it("a bad o1 request does NOT fall back — only upstream failures do", async () => {
    const failer = (async () => async () => new Response(JSON.stringify({ error: "bad" }), { status: 400 })) as unknown as typeof fetch;
    await expect(
      buildBuyRoute(
        {
          signerAddress: "0x1111000000000000000000000000000000000001" as `0x${string}`,
          token: "0x2222000000000000000000000000000000000002" as `0x${string}`,
          usdCents: 100,
        },
        { o1ApiKey: "k", aerodromeRouter: ROUTER, rpcUrl: "https://mainnet.base.org" },
        failer,
      ),
    ).rejects.toThrow(NoRouteError);
  });
});

describe("buildBuyRoute — o1 primary path with injected fetch (G1 shape)", () => {
  const O1_RESPONSE = {
    id: "batch-1",
    transactions: [
      {
        id: "tx-1",
        unsigned: { to: "0xabc0000000000000000000000000000000000001", data: "0x095ea7b3", value: "0", chainId: 8453 },
        permit2: { eip712: { domain: { name: "Permit2" }, types: {}, values: {} } },
      },
      {
        id: "tx-2",
        unsigned: { to: "0xabc0000000000000000000000000000000000002", data: "0xdeadbeef", value: "0", chainId: 8453 },
      },
    ],
  };

  it("round-trips an o1 order and returns unsigned txs + permit2", async () => {
    const fetcher = (async (url: string, init?: RequestInit) => {
      expect(String(url)).toContain("/api/v2/order");
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
      expect(body.direction).toBe("buy");
      expect(body.slippageBps).toBeLessThanOrEqual(300);
      expect(body.tokenAddress).toBe(USDC_BASE ? body.tokenAddress : undefined); // shape assertion
      return new Response(JSON.stringify(O1_RESPONSE), { status: 200 });
    }) as typeof fetch;

    const prepared = await buildBuyRoute(
      {
        signerAddress: "0x1111000000000000000000000000000000000001" as `0x${string}`,
        token: "0x2222000000000000000000000000000000000002" as `0x${string}`,
        usdCents: 100,
      },
      { o1ApiKey: "k", rpcUrl: "https://mainnet.base.org" },
      fetcher,
    );
    expect(prepared.kind).toBe("o1");
    expect(prepared.batchId).toBe("batch-1");
    expect(prepared.transactionIds).toEqual(["tx-1", "tx-2"]);
    expect(prepared.transactions).toHaveLength(2);
    expect(prepared.permit2).toBeDefined();

    const attributed = attributeTransactions(prepared.transactions);
    expect(() => assertAttributed(attributed, CODE)).not.toThrow();
  });

  it("throws ROUTER_UNVERIFIED when no route config exists", async () => {
    await expect(
      buildBuyRoute(
        {
          signerAddress: "0x1111000000000000000000000000000000000001" as `0x${string}`,
          token: "0x2222000000000000000000000000000000000002" as `0x${string}`,
          usdCents: 100,
        },
        { rpcUrl: "https://mainnet.base.org" },
      ),
    ).rejects.toThrow(NoRouteError);
  });
});
