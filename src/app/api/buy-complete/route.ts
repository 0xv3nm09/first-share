// Buy completion — o1 orders are completed server-side (signatures were made
// by the user's wallet; we only relay). Direct-route receipts (Aerodrome) are
// recorded here too so the club's holdings history stays honest.
import { NextResponse } from "next/server";
import { getDb, recordBuy } from "@/indexer/db";

export const dynamic = "force-dynamic";

const O1_BASE = process.env.O1_BASE_URL ?? "https://api.o1.exchange";

type CompleteBody = {
  mode: "o1" | "receipt";
  // o1 completion
  batchId?: string;
  transactions?: Array<{ id: string; signed: `0x${string}`; permit2?: unknown }>;
  // direct-route receipt (broadcast by the wallet itself)
  txHash?: string;
  clubId?: number;
  member?: string;
  symbol?: string;
  usdCents?: number;
  shareEquivalent?: string;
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
    const db = getDb();
    recordBuy(db, {
      txHash: body.txHash,
      clubId: body.clubId ?? 0,
      member: body.member,
      symbol: body.symbol.trim(),
      usdCents: body.usdCents ?? 0,
      shareEquivalent: body.shareEquivalent ?? "0",
      at: Date.now(),
    });
    return NextResponse.json({ recorded: true });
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
