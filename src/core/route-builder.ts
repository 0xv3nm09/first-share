// Route builders — turn validated parameters into UNSIGNED transactions.
// Primary: o1 Trading API (MEV protection + Permit2 gasless approvals).
// Fallback: direct Aerodrome route (workbook G1 fallback plan).
//
// FR-12/T-12: every parameter here comes from code — the universe, the gate,
// the request's numeric fields. No model output ever reaches this module.
// FR-14: slippage is bounded — default 100 bps, hard cap 300; the buy reverts
// rather than filling worse.
//
// Review I1: the fallback is REAL — an o1 upstream failure falls through to
// Aerodrome and the response carries `degradedFrom: "o1"` so the UI never
// silently switches venue under a user.
// Review I2: the Aerodrome ABI matches the deployed IRouter.sol exactly —
// Route is a STRUCT (`{from, to, stable, factory}`), not parallel arrays.
// What F8 later established: B20 restricts which venues may initiate a transfer,
// and Aerodrome is not one of them. So this fallback is correct code against an
// unreachable venue — it cannot be exercised, not merely untested. o1 is the one
// permitted route and the first mainnet buy went through it. The stack page says
// so rather than advertising redundancy that does not exist.
import type { Address } from "viem";

export const SLIPPAGE_DEFAULT_BPS = 100;
export const SLIPPAGE_CAP_BPS = 300;
export const SLIPPAGE_MIN_BPS = 10;
/** Canonical USDC on Base. */
export const USDC_BASE = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913" as Address;

export class NoRouteError extends Error {
  constructor(
    public reason:
      | "NO_LIQUIDITY"
      | "ROUTER_UNVERIFIED"
      | "UPSTREAM_DOWN"
      | "UPSTREAM_REJECTED"
      | "SLIPPAGE_INVALID",
  ) {
    super(`no route: ${reason}`);
    this.name = "NoRouteError";
  }
}

export type UnsignedTx = {
  to: Address;
  data: `0x${string}`;
  value: string; // wei as string
  gasLimit?: string;
  chainId?: number;
};

export type Permit2Payload = {
  eip712: {
    domain: unknown;
    types: unknown;
    values: unknown;
  };
};

export type PreparedBuy = {
  kind: "o1" | "aerodrome";
  /** set when the primary route failed and we fell back — the UI must show it */
  degradedFrom?: "o1";
  batchId?: string;
  /** tx ids matching transactions (o1 only) — the complete call needs them */
  transactionIds?: string[];
  transactions: UnsignedTx[];
  permit2?: Permit2Payload;
  quote?: { outUnits: string; priceImpactBps: number | null };
};

export type BuyParams = {
  signerAddress: Address;
  token: Address;
  usdCents: number;
  slippageBps?: number;
  mevProtection?: boolean;
  /** token decimals when known from the API or chain — enables a NAV-based price-impact estimate */
  decimals?: number | null;
  /** the token's published reference value (NOT an execution price) */
  navPrice?: string | null;
  /** current share-to-token multiplier */
  multiplier?: number;
};

/**
 * FR-14 (review N4): a user-supplied slippage below 10 bps is nonsense and a
 * silent override hides it — REJECT it visibly instead of pretending.
 */
export function boundedSlippage(bps?: number): number {
  const v = Math.floor(bps ?? SLIPPAGE_DEFAULT_BPS);
  if (!Number.isFinite(v) || v < SLIPPAGE_MIN_BPS) throw new NoRouteError("SLIPPAGE_INVALID");
  return Math.min(v, SLIPPAGE_CAP_BPS);
}

// ---------------------------------------------------------------------------
// o1 — primary. Returns unsigned transactions the user's own wallet signs.
// API shape from partner landscape §6 (verified against o1 docs 22 Nov).
// ---------------------------------------------------------------------------

const O1_BASE = process.env.O1_BASE_URL ?? "https://api.o1.exchange";

type O1OrderResponse = {
  id: string;
  transactions: Array<{
    id: string;
    unsigned: { to: string; data: string; value: string; gasLimit?: string; chainId?: number };
    permit2?: { eip712: unknown };
  }>;
};

async function o1Order(cfg: { apiKey: string }, p: BuyParams, fetcher: typeof fetch): Promise<PreparedBuy> {
  const slippageBps = boundedSlippage(p.slippageBps);
  const res = await fetcher(`${O1_BASE}/api/v2/order`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${cfg.apiKey}` },
    body: JSON.stringify({
      networkId: "8453",
      signerAddress: p.signerAddress,
      tokenAddress: p.token,
      // fixed-2 decimal string, exactly as the o1 docs' example sends (review M6)
      uiAmount: (p.usdCents / 100).toFixed(2),
      direction: "buy",
      slippageBps,
      mevProtection: p.mevProtection ?? true,
      quoteTokenAddress: USDC_BASE,
    }),
  });
  if (!res.ok) {
    // a 5xx/timeout is an upstream outage (fallback territory); a 4xx is a
    // request problem another venue won't fix (review I1's distinction)
    throw new NoRouteError(res.status >= 500 ? "UPSTREAM_DOWN" : "UPSTREAM_REJECTED");
  }
  const json = (await res.json()) as O1OrderResponse;
  return {
    kind: "o1",
    batchId: json.id,
    transactionIds: json.transactions.map((t) => t.id),
    transactions: json.transactions.map((t) => ({
      to: t.unsigned.to as Address,
      data: t.unsigned.data as `0x${string}`,
      value: t.unsigned.value,
      gasLimit: t.unsigned.gasLimit,
      chainId: t.unsigned.chainId ?? 8453,
    })),
    permit2: json.transactions.find((t) => t.permit2)?.permit2 as Permit2Payload | undefined,
  };
}

// ---------------------------------------------------------------------------
// Aerodrome — fallback. ABI matches the deployed IRouter.sol (verified against
// aerodrome-finance/contracts @ main, 22 Nov): Route is a struct and the
// factory address inside each route comes from the router's own factory()
// read, so the "verify loudly" probe and the encoding agree on reality.
// ---------------------------------------------------------------------------

const ROUTE_TUPLE = [
  { name: "from", type: "address" },
  { name: "to", type: "address" },
  { name: "stable", type: "bool" },
  { name: "factory", type: "address" },
] as const;

const AERODROME_ROUTER_ABI = [
  {
    type: "function",
    name: "getAmountsOut",
    stateMutability: "view",
    inputs: [
      { name: "amountIn", type: "uint256" },
      { name: "routes", type: "tuple[]", components: ROUTE_TUPLE },
    ],
    outputs: [{ name: "amounts", type: "uint256[]" }],
  },
  {
    type: "function",
    name: "swapExactTokensForTokens",
    stateMutability: "nonpayable",
    inputs: [
      { name: "amountIn", type: "uint256" },
      { name: "amountOutMin", type: "uint256" },
      { name: "routes", type: "tuple[]", components: ROUTE_TUPLE },
      { name: "to", type: "address" },
      { name: "deadline", type: "uint256" },
    ],
  },
  {
    type: "function",
    name: "factory",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "address" }],
  },
] as const;

const ERC20_APPROVE_ABI = [
  {
    type: "function",
    name: "approve",
    stateMutability: "nonpayable",
    inputs: [
      { name: "spender", type: "address" },
      { name: "amount", type: "uint256" },
    ],
  },
] as const;

export type PublicClientLike = {
  readContract: (args: unknown) => Promise<unknown>;
};

export type AerodromeDeps = {
  router: Address;
  factory: Address;
  quoteOutUnits: bigint;
  priceImpactBps: number | null;
};

function defaultClientFactory(rpcUrl: string): PublicClientLike {
  // lazy import keeps this module loadable in tests without a chain
  return {
    readContract: async (args: unknown) => {
      const { createPublicClient, http } = await import("viem");
      const { base } = await import("viem/chains");
      const client = createPublicClient({ chain: base, transport: http(rpcUrl) });
      return client.readContract(args as Parameters<typeof client.readContract>[0]);
    },
  };
}

/** NAV-based price-impact estimate (review M7): 1 token unit ≈ `multiplier`
 *  shares, so a unit's reference value ≈ navPrice × multiplier. This is an
 *  estimate against a reference value, not an execution promise — G4 (<1% on
 *  a $1 buy) and the impact refusal path both need this number to exist. */
function navImpactBps(p: BuyParams, quotedOutUnits: bigint): number | null {
  if (!p.decimals || p.decimals <= 0 || !p.navPrice || !p.multiplier) return null;
  const nav = Number(p.navPrice);
  if (!Number.isFinite(nav) || nav <= 0) return null;
  const unitRefPrice = nav * p.multiplier; // USD per raw token unit
  if (!(unitRefPrice > 0)) return null;
  const usdAmount = p.usdCents / 100;
  const expectedUnits = (usdAmount / unitRefPrice) * 10 ** p.decimals;
  if (!Number.isFinite(expectedUnits) || expectedUnits <= 0) return null;
  const quoted = Number(quotedOutUnits);
  if (!Number.isFinite(quoted) || quoted <= 0) return null;
  const impact = (expectedUnits - quoted) / expectedUnits;
  if (impact < 0) return 0; // quoted better than reference — report no adverse impact
  return Math.round(impact * 10_000);
}

async function aerodromeRoute(
  router: Address,
  p: BuyParams,
  rpcUrl: string,
  clientFactory?: () => PublicClientLike,
): Promise<PreparedBuy> {
  const slippageBps = boundedSlippage(p.slippageBps);
  const client = (clientFactory ?? (() => defaultClientFactory(rpcUrl)))();
  const factory = (await client.readContract({
    address: router,
    abi: AERODROME_ROUTER_ABI,
    functionName: "factory",
  })) as Address;
  if (!factory || factory === "0x0000000000000000000000000000000000000000") {
    throw new NoRouteError("ROUTER_UNVERIFIED");
  }
  const amountInUnits = BigInt(p.usdCents) * 10_000n; // USDC has 6 decimals
  const routes = [{ from: USDC_BASE, to: p.token, stable: false, factory }];
  const amounts = (await client.readContract({
    address: router,
    abi: AERODROME_ROUTER_ABI,
    functionName: "getAmountsOut",
    args: [amountInUnits, routes],
  })) as bigint[];
  const out = amounts[amounts.length - 1];
  if (out === undefined || out === 0n) throw new NoRouteError("NO_LIQUIDITY");

  const amountOutMin = (out * (10_000n - BigInt(slippageBps))) / 10_000n;
  const deadline = Math.floor(Date.now() / 1000) + 600;
  const { encodeFunctionData } = await import("viem");
  const swapData = encodeFunctionData({
    abi: AERODROME_ROUTER_ABI,
    functionName: "swapExactTokensForTokens",
    args: [amountInUnits, amountOutMin, routes, p.signerAddress, BigInt(deadline)],
  });
  const approveData = encodeFunctionData({
    abi: ERC20_APPROVE_ABI,
    functionName: "approve",
    args: [router, amountInUnits],
  });
  return {
    kind: "aerodrome",
    transactions: [
      { to: USDC_BASE, data: approveData, value: "0", chainId: 8453 },
      { to: router, data: swapData, value: "0", chainId: 8453 },
    ],
    quote: { outUnits: out.toString(), priceImpactBps: navImpactBps(p, out) },
  };
}

// ---------------------------------------------------------------------------

export type RouteBuilderDeps = {
  o1ApiKey?: string;
  aerodromeRouter?: Address;
  rpcUrl: string;
  clientFactory?: () => PublicClientLike;
};

/** Build the buy route: o1 when configured, Aerodrome fallback on upstream
 *  failure — never silently (review I1). */
export async function buildBuyRoute(
  p: BuyParams,
  deps: RouteBuilderDeps,
  fetcher: typeof fetch = fetch,
): Promise<PreparedBuy> {
  const slippageBps = boundedSlippage(p.slippageBps); // visible rejection, not a silent override (N4)
  if (deps.o1ApiKey) {
    try {
      return await o1Order({ apiKey: deps.o1ApiKey }, { ...p, slippageBps }, fetcher);
    } catch (err) {
      // only an upstream failure falls back; a bad request or bad slippage does not
      if (!(err instanceof NoRouteError) || err.reason !== "UPSTREAM_DOWN" || !deps.aerodromeRouter) throw err;
      const route = await aerodromeRoute(deps.aerodromeRouter, { ...p, slippageBps }, deps.rpcUrl, deps.clientFactory);
      return { ...route, degradedFrom: "o1" };
    }
  }
  if (deps.aerodromeRouter) {
    return aerodromeRoute(deps.aerodromeRouter, { ...p, slippageBps }, deps.rpcUrl, deps.clientFactory);
  }
  throw new NoRouteError("ROUTER_UNVERIFIED");
}
