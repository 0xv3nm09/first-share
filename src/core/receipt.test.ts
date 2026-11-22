// C5 tests — a client-reported buy is proven on chain or rejected.
import { describe, expect, it } from "vitest";
import { verifyBuyReceipt, ReceiptError, type ReceiptClient } from "./receipt";
import type { Hash } from "viem";

const MEMBER = "0x1111000000000000000000000000000000000001" as const;
const TOKEN = "0x2222000000000000000000000000000000000002" as const;
const TX = ("0x" + "ab".repeat(32)) as `0x${string}` as Hash;
const TRANSFER_TOPIC = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";

function clientWith(overrides: Partial<Record<string, unknown>> = {}, logs: Array<{ address: string; topics: string[]; data: string }> = []): ReceiptClient {
  const base = {
    status: "success" as const,
    from: MEMBER,
    blockNumber: 100n,
    logs,
    ...overrides,
  };
  return {
    getTransactionReceipt: async () => base as Awaited<ReturnType<ReceiptClient["getTransactionReceipt"]>>,
  };
}

const transferLog = (units: bigint, to: string) => ({
  address: TOKEN,
  topics: [TRANSFER_TOPIC, "0x" + "00".repeat(32), "0x" + to.slice(2).toLowerCase().padStart(64, "0")],
  data: "0x" + units.toString(16).padStart(64, "0"),
});

describe("verifyBuyReceipt — every amount comes from the chain", () => {
  const opts = { decimals: 8, multiplier: 1.0005 };

  it("sums the B20 Transfer logs and recomputes share-equivalent server-side", async () => {
    const client = clientWith({}, [transferLog(470n, MEMBER), transferLog(30n, MEMBER)]);
    const v = await verifyBuyReceipt(client, TX, MEMBER, TOKEN, opts);
    expect(v.units).toBe(500n);
    expect(v.shareEquivalent).toBe("0.00000500");
  });

  it("ignores transfers on other tokens and to other recipients", async () => {
    const other = { ...transferLog(999n, MEMBER), address: "0x9999999999999999999999999999999999999999" as const };
    const toSomeoneElse = transferLog(123n, "0x3333000000000000000000000000000000000003");
    const client = clientWith({}, [other, toSomeoneElse, transferLog(470n, MEMBER)]);
    const v = await verifyBuyReceipt(client, TX, MEMBER, TOKEN, opts);
    expect(v.units).toBe(470n);
  });

  it("rejects a missing receipt", async () => {
    const client: ReceiptClient = { getTransactionReceipt: async () => null };
    await expect(verifyBuyReceipt(client, TX, MEMBER, TOKEN, opts)).rejects.toThrow(ReceiptError);
  });

  it("rejects a reverted transaction", async () => {
    const client = clientWith({ status: "reverted" });
    await expect(verifyBuyReceipt(client, TX, MEMBER, TOKEN, opts)).rejects.toMatchObject({ reason: "REVERTED" });
  });

  it("rejects when the sender is not the claimed member", async () => {
    const client = clientWith({ from: "0x9999000000000000000000000000000000000099" });
    await expect(verifyBuyReceipt(client, TX, MEMBER, TOKEN, opts)).rejects.toMatchObject({ reason: "SENDER_MISMATCH" });
  });

  it("rejects when no token transfer reached the member — no invented holdings", async () => {
    const client = clientWith({}, []);
    await expect(verifyBuyReceipt(client, TX, MEMBER, TOKEN, opts)).rejects.toMatchObject({ reason: "NO_TOKEN_TRANSFER" });
  });
});
