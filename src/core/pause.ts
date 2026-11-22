// Pause reads — B20 contract pause state (v0.9: the REST API returns
// paused_features on 0 records, so the pill and the gate read the chain).
// Unknown state is returned as null and treated as "unknown — pending",
// never as "not paused".
import { createPublicClient, http, type Address } from "viem";
import { base } from "viem/chains";

const PAUSED_ABI = [
  {
    type: "function",
    name: "paused",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "bool" }],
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
    value = (await client.readContract({ address: token, abi: PAUSED_ABI, functionName: "paused" })) as boolean;
  } catch {
    value = null;
  }
  cache.set(key, { value, at: Date.now() });
  return value;
}
