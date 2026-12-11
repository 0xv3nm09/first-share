// Buy intent — the gated, attributed, unsigned-transaction endpoint.
// Order of operations is the security property (workbook §8):
//   eligibility → market gate → route → attribute → present.
// Every refusal names itself; an unreadable market is MARKET_DATA_UNAVAILABLE,
// never an unhandled 500, and no internal error text crosses the API edge.
// A refused state has NO code path to a signable transaction.
//
// Review C1/C2/I3 applied: there is ONE gate — `buyState` from the core — and
// the route no longer re-implements eligibility, pause or staleness inline with
// weaker rules. Pause is tri-state and fails closed; a missing NAV is never
// fresh; an upstream outage is reported as UPSTREAM_DOWN, not as a stale feed.
import { NextResponse } from "next/server";
import { buyState, fetchUniverse, MarketDataError } from "@/core/market-state";
import { readPausedFor } from "@/core/pause";
import { buildBuyRoute, NoRouteError, type BuyParams } from "@/core/route-builder";
import { attributeTransactions, assertAttributed } from "@/core/tx-builder";
import { builderCode } from "@/lib/attribution";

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
  if (!/^[A-Za-z0-9.]{2,10}[cC]$/.test(symbol)) {
    return NextResponse.json({ error: "BAD_SYMBOL" }, { status: 400 });
  }

  try {
    const universe = await fetchUniverse();
    const token = universe.find((t) => t.symbol.toLowerCase() === symbol.toLowerCase());
    if (!token) return NextResponse.json({ error: "UNKNOWN_SYMBOL" }, { status: 404 });

    const now = new Date();
    const paused = await readPausedFor(token.contract);

    // ONE gate — the same object the tests exercise (review I3)
    const state = buyState({
      navUpdatedAt: token.navUpdatedAt,
      pausedOnchain: paused, // null → PAUSE_UNKNOWN → blocked (review C2)
      eligible: body.affirmedEligibility === true,
      now,
    });
    if (!state.canBuy) {
      return NextResponse.json(
        {
          blockedReason: state.blockedReason,
          navAgeHours:
            token.navUpdatedAt && state.blockedReason === "STALE_FEED"
              ? Math.floor((now.getTime() - Date.parse(token.navUpdatedAt)) / 3600_000)
              : undefined,
        },
        { status: 409 },
      );
    }

    const rpcUrl = process.env.RPC_URL ?? "https://mainnet.base.org";
    const params: BuyParams = {
      signerAddress: signer,
      token: token.contract,
      usdCents,
      slippageBps: body.slippageBps,
      mevProtection: true,
      decimals: token.decimals,
      navPrice: token.navPrice,
      multiplier: token.multiplier,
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
      degradedFrom: prepared.degradedFrom ?? null, // never silently switch venue (review I1)
      batchId: prepared.batchId,
      transactionIds: prepared.transactionIds,
      transactions: attributed,
      permit2: prepared.permit2 ?? null,
      quote: prepared.quote ?? null,
    });
  } catch (err) {
    // The market itself could not be read. The gate cannot be evaluated, so the
    // buy is refused — stated, not as an unhandled error (fail closed, FR-11).
    if (err instanceof MarketDataError) {
      return NextResponse.json(
        { error: "MARKET_DATA_UNAVAILABLE", blockedReason: "MARKET_DATA_UNAVAILABLE" },
        { status: 503 },
      );
    }
    if (err instanceof NoRouteError) {
      // review M2: name the failure honestly — an outage is not a stale feed
      switch (err.reason) {
        case "NO_LIQUIDITY":
          return NextResponse.json({ blockedReason: "NO_LIQUIDITY" }, { status: 409 });
        case "UPSTREAM_DOWN":
          return NextResponse.json({ error: "UPSTREAM_DOWN", reason: err.reason }, { status: 503 });
        case "SLIPPAGE_INVALID":
          return NextResponse.json({ error: "SLIPPAGE_INVALID" }, { status: 400 });
        case "ROUTER_UNVERIFIED":
          return NextResponse.json({ error: "ROUTE_UNCONFIGURED", reason: err.reason }, { status: 503 });
        default:
          return NextResponse.json({ error: "UPSTREAM_REJECTED", reason: err.reason }, { status: 502 });
      }
    }
    // Never relay an internal message to the client; the server log keeps it.
    console.error("buy-intent failed", err);
    return NextResponse.json({ error: "INTENT_FAILED" }, { status: 500 });
  }
}
