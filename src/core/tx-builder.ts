// tx-builder — the single choke point every outbound transaction passes through.
// FR-08: appends the Builder Code suffix. FR-12/T-12: parameters arrive already
// computed by code; this module has no input that originates from a model.
// The export surface is deliberately tiny: attributeTransactions() for prepared
// batches and attributedCalldata() for direct wallet writes (join/vote/propose).
import { appendAttribution, hasAttribution } from "@/lib/attribution";
import type { UnsignedTx } from "./route-builder";

/** Append the ERC-8021 suffix to every transaction in a prepared batch. */
export function attributeTransactions(txs: UnsignedTx[]): UnsignedTx[] {
  return txs.map((tx) => ({
    ...tx,
    data: appendAttribution(tx.data),
  }));
}

/** Wrap raw contract calldata with the Builder Code suffix (wallet write paths). */
export function attributedCalldata(data: `0x${string}`): `0x${string}` {
  return appendAttribution(data);
}

/** T-08 runtime assertion — throws if any transaction would leave un-attributed. */
export function assertAttributed(txs: Array<{ data: `0x${string}` }>, code: string): void {
  for (const tx of txs) {
    if (!hasAttribution(tx.data, code)) {
      throw new Error("T-08 violation: an outbound transaction is missing the Builder Code suffix");
    }
  }
}
