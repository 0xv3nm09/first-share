// Buy receipt verification (review C5) — the chain is the source of truth.
// A client-reported buy is NEVER recorded as claimed: the receipt is fetched,
// its status and sender are checked, the B20 Transfer logs are parsed, and the
// share-equivalent is recomputed server-side from the actual units moved and
// the CURRENT multiplier. Anything that cannot be proven on chain is rejected.
import { createPublicClient, http, type Address, type Hash } from "viem";
import { base } from "viem/chains";
import { shareEquivalent } from "./market-state";

const TRANSFER_TOPIC = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";

export type VerifiedBuy = {
  member: Address;
  token: Address;
  units: bigint;
  shareEquivalent: string;
  blockNumber: bigint;
};

export type ReceiptClient = {
  getTransactionReceipt: (args: { hash: Hash }) => Promise<{
    status: "success" | "reverted";
    from: Address;
    blockNumber: bigint;
    logs: Array<{
      address: Address;
      topics: string[];
      data: string;
    }>;
  } | null>;
};

export class ReceiptError extends Error {
  constructor(public reason: "NO_RECEIPT" | "REVERTED" | "SENDER_MISMATCH" | "NO_TOKEN_TRANSFER") {
    super(`receipt rejected: ${reason}`);
    this.name = "ReceiptError";
  }
}

/**
 * Prove a buy on chain. `expected` carries what the client CLAIMED; only the
 * member address and the token contract are used as filters — every amount is
 * read from the receipt logs, never from the request.
 */
export async function verifyBuyReceipt(
  client: ReceiptClient,
  txHash: Hash,
  member: Address,
  token: Address,
  opts: { decimals: number; multiplier: number },
): Promise<VerifiedBuy> {
  const receipt = await client.getTransactionReceipt({ hash: txHash });
  if (!receipt) throw new ReceiptError("NO_RECEIPT");
  if (receipt.status !== "success") throw new ReceiptError("REVERTED");
  if (receipt.from.toLowerCase() !== member.toLowerCase()) throw new ReceiptError("SENDER_MISMATCH");

  const tokenLc = token.toLowerCase();
  const memberTopic = padAddress(member);
  let units = 0n;
  for (const log of receipt.logs) {
    if (log.address.toLowerCase() !== tokenLc) continue;
    // ERC-20 Transfer: topic0 = keccak("Transfer(address,address,uint256)"),
    // topic1 = from, topic2 = to
    if ((log.topics[0] ?? "").toLowerCase() !== TRANSFER_TOPIC) continue;
    if ((log.topics[2] ?? "").toLowerCase() !== memberTopic) continue;
    units += BigInt(log.data);
  }
  if (units === 0n) throw new ReceiptError("NO_TOKEN_TRANSFER");

  return {
    member,
    token,
    units,
    shareEquivalent: shareEquivalent(units.toString(), opts.decimals, opts.multiplier),
    blockNumber: receipt.blockNumber,
  };
}

function padAddress(a: Address): string {
  // topic form: 0x + 32-byte left-padded address
  return `0x${a.toLowerCase().replace(/^0x/, "").padStart(64, "0")}`;
}

/** Default client against Base mainnet. */
export function defaultReceiptClient(rpcUrl = process.env.RPC_URL ?? "https://mainnet.base.org"): ReceiptClient {
  const client = createPublicClient({ chain: base, transport: http(rpcUrl) });
  return client as unknown as ReceiptClient;
}
