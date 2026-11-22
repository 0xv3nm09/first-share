// Pause reads — the B20 pause surface is `pausedFeatures()` (verified on-chain
// 22 Nov: NVDAc returns []; `paused()` does NOT exist as a bool view — it
// reverts with the OZ pause selector, which had silently blocked every token
// under the earlier read). Returns tri-state: true = paused, false = the
// contract answered "no paused features", null = could not find out — and the
// gate treats null as PAUSE_UNKNOWN, fail closed (review C2).
import { createPublicClient, http, type Address } from "viem";
import { base } from "viem/chains";

const PAUSED_FEATURES_ABI = [
  {
    type: "function",
    name: "pausedFeatures",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "string[]" }],
  },
] as const;

const cache = new Map<string, { value: boolean | null; at: number }>();
const TTL_MS = 60_000;

export async function readPausedFor(token: Address, rpcUrl = process.env.RPC_URL ?? "https://mainnet.base.org"): Promise<boolean | null> {
  const key = token.toLowerCase();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;
  let value: boolean | null = null;
  try {
    const client = createPublicClient({ chain: base, transport: http(rpcUrl) });
    const features = (await client.readContract({
      address: token,
      abi: PAUSED_FEATURES_ABI,
      functionName: "pausedFeatures",
    })) as string[];
    value = Array.isArray(features) && features.length > 0;
  } catch {
    value = null;
  }
  cache.set(key, { value, at: Date.now() });
  return value;
}

const DECIMALS_ABI = [
  {
    type: "function",
    name: "decimals",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint8" }],
  },
] as const;

const decimalsCache = new Map<string, { value: number | null; at: number }>();

/**
 * Decimals from the chain — the source of truth. The REST API omits
 * default-valued scalars, so an absent `decimals` there means UNKNOWN, not 8
 * (review M3): guessing 8 renders a 6-decimal token 100× wrong.
 */
export async function readDecimalsFor(token: Address, rpcUrl = process.env.RPC_URL ?? "https://mainnet.base.org"): Promise<number | null> {
  const key = token.toLowerCase();
  const hit = decimalsCache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;
  let value: number | null = null;
  try {
    const client = createPublicClient({ chain: base, transport: http(rpcUrl) });
    value = Number(await client.readContract({ address: token, abi: DECIMALS_ABI, functionName: "decimals" }));
  } catch {
    value = null;
  }
  decimalsCache.set(key, { value, at: Date.now() });
  return value;
}
