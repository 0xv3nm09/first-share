// Buy intent — the gated, attributed, unsigned-transaction endpoint.
// Order of operations is the security property (workbook §8):
//   eligibility affirmation → market gate (freshness/pause) → route → attribute → present.
// A refused state has NO code path to a signable transaction.
import { NextResponse } from "next/server";
import { fetchUniverse } from "@/core/market-state";
import { buildBuyRoute, NoRouteError, type BuyParams } from "@/core/route-builder";
import { attributeTransactions, assertAttributed } from "@/core/tx-builder";
import { builderCode } from "@/lib/attribution";
import { readPausedFor } from "@/core/pause";

export const dynamic = "force-dynamic";

type IntentBody = {
  symbol?: string;
  usdCents?: number;
  slippageBps?: number;
  signerAddress?: string;
  affirmedEligibility?: boolean;
};

export async function POST(req: Request) {
  let body: IntentBody;
  try {
    body = (await req.json()) as IntentBody;
  } catch {
    return NextResponse.json({ error: "BAD_BODY" }, { status: 400 });
  }

  // FR-11 / T-11 — the gate comes FIRST. Without affirmation nothing below runs.
  if (body.affirmedEligibility !== true) {
    return NextResponse.json({ error: "INELIGIBLE", blockedReason: "INELIGIBLE" }, { status: 403 });
  }
  const signer = body.signerAddress as `0x${string}` | undefined;
  if (!signer || !/^0x[0-9a-fA-F]{40}$/.test(signer)) {
    return NextResponse.json({ error: "BAD_SIGNER" }, { status: 400 });
  }
  const usdCents = Math.floor(body.usdCents ?? 0);
  if (!Number.isFinite(usdCents) || usdCents < 100 || usdCents > 10_000) {
    return NextResponse.json({ error: "BAD_AMOUNT", message: "buys are $1–$100" }, { status: 400 });
  }
  // keep the ticker's own case — B20 symbols carry a lowercase 'c' suffix
  // ("NVDAc"); uppercasing breaks both the format check and the universe match
  const symbol = (body.symbol ?? "").trim();
  if (!/^[A-Za-z0-9.]{2,10}c$/.test(symbol)) {
    return NextResponse.json({ error: "BAD_SYMBOL" }, { status: 400 });
  }

  try {
    const universe = await fetchUniverse();
    const token = universe.find((t) => t.symbol.toLowerCase() === symbol.toLowerCase());
    if (!token) return NextResponse.json({ error: "UNKNOWN_SYMBOL" }, { status: 404 });

    // Market gate — the market-state core decides, not the model, not the UI.
    const paused = await readPausedFor(token.contract);
    if (paused === true) {
      return NextResponse.json({ blockedReason: "PAUSED" }, { status: 409 });
    }
    // Freshness: C1 NAV where present; tokens without C1 NAV route via o1 price
    // discovery but we still require SOME published price to explain the buy.
    const now = new Date();
    if (token.navUpdatedAt) {
      const age = now.getTime() - Date.parse(token.navUpdatedAt);
      if (age > 26 * 3600_000) {
        return NextResponse.json({ blockedReason: "STALE_FEED", navAgeHours: Math.floor(age / 3600_000) }, { status: 409 });
      }
    }

    const rpcUrl = process.env.RPC_URL ?? "https://mainnet.base.org";
    const params: BuyParams = {
      signerAddress: signer,
      token: token.contract,
      usdCents,
      slippageBps: body.slippageBps,
      mevProtection: true,
    };
    const prepared = await buildBuyRoute(params, {
      o1ApiKey: process.env.O1_API_KEY,
      aerodromeRouter: process.env.AERODROME_ROUTER as `0x${string}` | undefined,
      rpcUrl,
    });

    // FR-08 — every transaction leaves with the suffix, asserted before responding.
    const attributed = attributeTransactions(prepared.transactions);
    assertAttributed(attributed, builderCode());

    return NextResponse.json({
      kind: prepared.kind,
      batchId: prepared.batchId,
      transactionIds: prepared.transactionIds,
      transactions: attributed,
      permit2: prepared.permit2 ?? null,
      quote: prepared.quote ?? null,
    });
  } catch (err) {
    if (err instanceof NoRouteError) {
      return NextResponse.json({ blockedReason: err.reason === "NO_LIQUIDITY" ? "NO_LIQUIDITY" : "STALE_FEED" }, { status: 409 });
    }
    return NextResponse.json(
      { error: "INTENT_FAILED", message: err instanceof Error ? err.message : "unknown" },
      { status: 500 },
    );
  }
}
