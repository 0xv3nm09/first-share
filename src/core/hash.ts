// Hashing — the one cryptographic primitive the committee may use.
// Lives in core so the committee gets keccak256 without importing viem:
// the FR-12 lint boundary bans the whole viem package from committee/**, and
// hashing a commitment is not a chain client — it belongs with the facts.
import { keccak256, toHex } from "viem";

/**
 * The on-chain commitment (review C4): keccak256 of the ENGLISH canonical
 * brief. ClubRegistry.propose documents briefHash as "keccak256 of the
 * committee brief" — this is that hash, and there is exactly one preimage
 * (09 guide §2): derived renderings share the hash of the canonical text.
 */
export function briefHashOf(canonical: { title: string; body: string }): `0x${string}` {
  return keccak256(toHex(`en\n${canonical.title}\n${canonical.body}`));
}
