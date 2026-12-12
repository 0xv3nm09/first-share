// Buy completion — o1 orders are completed server-side (signatures were made
// by the user's wallet; we only relay). Direct-route receipts are recorded
// ONLY after the chain proves them (review C5): the receipt is fetched, the
// sender must be the claimed member, and the share-equivalent is recomputed
// server-side from the actual Transfer logs — no client-supplied amount is
// ever trusted. An open write into the traction surface is a rules exposure.
import { NextResponse } from "next/server";
import type { Address, Hash } from "viem";
import { fetchUniverse } from "@/core/market-state";
import { readDecimalsFor } from "@/core/pause";
import { verifyBuyReceipt, defaultReceiptClient, ReceiptError } from "@/core/receipt";
import { getDb, recordBuy } from "@/indexer/db";

export const dynamic = "force-dynamic";

const O1_BASE = process.env.O1_BASE_URL ?? "https://api.o1.exchange";

type CompleteBody = {
  mode: "o1" | "receipt";
  // o1 completion
  batchId?: string;
  transactions?: Array<{ id: string; signed: `0x${string}`; permit2?: unknown }>;
  // direct-route receipt — the claim to be PROVEN, not recorded
  txHash?: string;
  clubId?: number;
  member?: string;
  symbol?: string;
  usdCents?: number;
};

export async function POST(req: Request) {
  let body: CompleteBody;
  try {
    body = (await req.json()) as CompleteBody;
  } catch {
    return NextResponse.json({ error: "BAD_BODY" }, { status: 400 });
  }

  if (body.mode === "receipt") {
    if (!body.txHash || !body.symbol || !body.member) {
      return NextResponse.json({ error: "BAD_RECEIPT" }, { status: 400 });
    }
    if (!/^0x[0-9a-fA-F]{64}$/.test(body.txHash) || !/^0x[0-9a-fA-F]{40}$/.test(body.member)) {
      return NextResponse.json({ error: "BAD_RECEIPT" }, { status: 400 });
    }
    const txHashClaim = body.txHash as Hash;
    const memberClaim = body.member as Address;
    const symbolClaim = body.symbol;
    try {
      const universe = await fetchUniverse();
      const token = universe.find((t) => t.symbol.toLowerCase() === symbolClaim.toLowerCase());
      if (!token) return NextResponse.json({ error: "UNKNOWN_SYMBOL" }, { status: 404 });

      const rpcUrl = process.env.RPC_URL ?? "https://mainnet.base.org";
      const decimals = token.decimals ?? (await readDecimalsFor(token.contract, rpcUrl));
      if (decimals == null) {
        return NextResponse.json({ error: "DECIMALS_UNAVAILABLE" }, { status: 503 });
      }
      // every amount below comes from the receipt, never from the body
      const verified = await verifyBuyReceipt(
        defaultReceiptClient(rpcUrl),
        txHashClaim,
        memberClaim,
        token.contract,
        { decimals, multiplier: token.multiplier },
      );

      const db = getDb();
      recordBuy(db, {
        txHash: txHashClaim,
        clubId: body.clubId ?? 0,
        member: verified.member,
        symbol: token.symbol,
        usdCents: body.usdCents ?? 0, // display-only context; the units above are the truth
        shareEquivalent: verified.shareEquivalent,
        at: Date.now(),
      });
      return NextResponse.json({
        recorded: true,
        verified: {
          member: verified.member,
          token: verified.token,
          units: verified.units.toString(),
          shareEquivalent: verified.shareEquivalent,
          blockNumber: verified.blockNumber.toString(),
        },
      });
    } catch (err) {
      if (err instanceof ReceiptError) {
        return NextResponse.json({ error: err.reason }, { status: 400 });
      }
      return NextResponse.json(
        { error: "UPSTREAM_DOWN", message: err instanceof Error ? err.message : "unknown" },
        { status: 503 },
      );
    }
  }

  // o1 completion
  if (!process.env.O1_API_KEY) {
    return NextResponse.json({ error: "O1_NOT_CONFIGURED" }, { status: 503 });
  }
  if (!body.batchId || !body.transactions?.length) {
    return NextResponse.json({ error: "BAD_COMPLETION" }, { status: 400 });
  }
  try {
    const res = await fetch(`${O1_BASE}/api/v2/order/complete`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${process.env.O1_API_KEY}` },
      body: JSON.stringify({ id: body.batchId, transactions: body.transactions }),
    });
    if (!res.ok) {
      return NextResponse.json({ error: "COMPLETE_FAILED", status: res.status }, { status: 502 });
    }
    const json = (await res.json()) as { success?: boolean; transactions?: Array<{ hash?: string; status?: string; tokenDelta?: string }> };
    return NextResponse.json({ success: json.success === true, transactions: json.transactions ?? [] });
  } catch (err) {
    return NextResponse.json(
      { error: "UPSTREAM_DOWN", message: err instanceof Error ? err.message : "unknown" },
      { status: 503 },
    );
  }
}
