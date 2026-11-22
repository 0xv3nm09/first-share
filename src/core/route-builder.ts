// Route builders — turn validated parameters into UNSIGNED transactions.
// Primary: o1 Trading API (MEV protection + Permit2 gasless approvals).
// Fallback: direct Aerodrome route (workbook G1 fallback plan).
//
// FR-12/T-12: every parameter here comes from code — the universe, the gate,
// the request's numeric fields. No model output ever reaches this module.
// FR-14: slippage is bounded — default 100 bps, hard cap 300; the buy reverts
// rather than filling worse.
import type { Address } from "viem";

export const SLIPPAGE_DEFAULT_BPS = 100;
export const SLIPPAGE_CAP_BPS = 300;
/** Canonical USDC on Base. */
export const USDC_BASE = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913" as Address;

export class NoRouteError extends Error {
  constructor(public reason: "NO_LIQUIDITY" | "ROUTER_UNVERIFIED" | "UPSTREAM_DOWN") {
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
};

export function boundedSlippage(bps?: number): number {
  const v = Math.floor(bps ?? SLIPPAGE_DEFAULT_BPS);
  if (!Number.isFinite(v) || v < 10) return SLIPPAGE_DEFAULT_BPS;
  return Math.min(v, SLIPPAGE_CAP_BPS); // FR-14: never above the hard cap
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
  const res = await fetcher(`${O1_BASE}/api/v2/order`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${cfg.apiKey}` },
    body: JSON.stringify({
      networkId: "8453",
      signerAddress: p.signerAddress,
      tokenAddress: p.token,
      uiAmount: p.usdCents / 100,
      direction: "buy",
      slippageBps: boundedSlippage(p.slippageBps),
      mevProtection: p.mevProtection ?? true,
      quoteTokenAddress: USDC_BASE,
    }),
  });
  if (!res.ok) throw new NoRouteError("UPSTREAM_DOWN");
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
// Aerodrome — fallback. Router must be env-configured AND verified on-chain
// before any quote is trusted (an unverified address fails loudly, never silently).
// ---------------------------------------------------------------------------

const AERODROME_ROUTER_ABI = [
  {
    type: "function",
    name: "getAmountsOut",
    stateMutability: "view",
    inputs: [
      { name: "amountIn", type: "uint256" },
      { name: "route", type: "address[]" },
      { name: "stable", type: "bool[]" },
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
      { name: "route", type: "address[]" },
      { name: "to", type: "address" },
      { name: "stable", type: "bool[]" },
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

export type AerodromeDeps = {
  router: Address;
  /** on-chain verification that the router is real: factory() must resolve */
  factoryResolved: boolean;
  quoteOutUnits: bigint;
};

async function aerodromeQuote(
  router: Address,
  token: Address,
  amountInUnits: bigint,
  rpcUrl: string,
): Promise<AerodromeDeps> {
  const { createPublicClient, http } = await import("viem");
  const { base } = await import("viem/chains");
  const client = createPublicClient({ chain: base, transport: http(rpcUrl) });
  // verify before use — a wrong address must fail loudly here, not at signature time
  await client.readContract({ address: router, abi: AERODROME_ROUTER_ABI, functionName: "factory" });
  const amounts = (await client.readContract({
    address: router,
    abi: AERODROME_ROUTER_ABI,
    functionName: "getAmountsOut",
    args: [amountInUnits, [USDC_BASE, token], [false, false]],
  })) as bigint[];
  const out = amounts[amounts.length - 1];
  if (out === 0n) throw new NoRouteError("NO_LIQUIDITY");
  return { router, factoryResolved: true, quoteOutUnits: out };
}

async function aerodromeRoute(
  router: Address,
  p: BuyParams,
  rpcUrl: string,
): Promise<PreparedBuy> {
  const slippageBps = boundedSlippage(p.slippageBps);
  const amountInUnits = BigInt(p.usdCents) * 10_000n; // USDC has 6 decimals
  const dep = await aerodromeQuote(router, p.token, amountInUnits, rpcUrl);
  const amountOutMin = (dep.quoteOutUnits * (10_000n - BigInt(slippageBps))) / 10_000n;
  const deadline = Math.floor(Date.now() / 1000) + 600;
  const { encodeFunctionData } = await import("viem");
  const swapData = encodeFunctionData({
    abi: AERODROME_ROUTER_ABI,
    functionName: "swapExactTokensForTokens",
    args: [amountInUnits, amountOutMin, [USDC_BASE, p.token], p.signerAddress, [false, false], BigInt(deadline)],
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
    quote: { outUnits: dep.quoteOutUnits.toString(), priceImpactBps: null },
  };
}

// ---------------------------------------------------------------------------

export type RouteBuilderDeps = {
  o1ApiKey?: string;
  aerodromeRouter?: Address;
  rpcUrl: string;
};

/** Build the buy route: o1 when configured, Aerodrome fallback otherwise. */
export async function buildBuyRoute(
  p: BuyParams,
  deps: RouteBuilderDeps,
  fetcher: typeof fetch = fetch,
): Promise<PreparedBuy> {
  const slippageBps = boundedSlippage(p.slippageBps);
  if (slippageBps > SLIPPAGE_CAP_BPS) throw new NoRouteError("UPSTREAM_DOWN"); // unreachable after boundedSlippage; defense in depth
  if (deps.o1ApiKey) {
    return o1Order({ apiKey: deps.o1ApiKey }, p, fetcher);
  }
  if (deps.aerodromeRouter) {
    return aerodromeRoute(deps.aerodromeRouter, p, deps.rpcUrl);
  }
  throw new NoRouteError("ROUTER_UNVERIFIED");
}
