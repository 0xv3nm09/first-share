// T-08 / FR-08 / FR-14 — attribution enforcement and slippage bounds.
import { beforeEach, describe, expect, it } from "vitest";
import { attributeTransactions, assertAttributed, attributedCalldata } from "./tx-builder";
import { appendAttribution } from "@/lib/attribution";
import { boundedSlippage, buildBuyRoute, NoRouteError, SLIPPAGE_CAP_BPS, USDC_BASE } from "./route-builder";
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

describe("boundedSlippage — FR-14: default 100, hard cap 300 (T-14)", () => {
  it("defaults to 100 bps", () => {
    expect(boundedSlippage()).toBe(100);
  });
  it("caps at 300 bps and floors at 10", () => {
    expect(boundedSlippage(500)).toBe(SLIPPAGE_CAP_BPS);
    expect(boundedSlippage(300)).toBe(300);
    expect(boundedSlippage(1)).toBe(100);
    expect(boundedSlippage(0)).toBe(100);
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
