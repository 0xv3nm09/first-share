// Builder Code attribution (ERC-8021) — FR-08.
// Every transaction First Share originates MUST carry this suffix on its calldata.
// An un-attributed transaction is a transaction that did not happen, as far as the
// rubric is concerned (T-08 asserts the suffix in CI — a miss is a build break).
//
// Registration: dashboard.base.org → Settings → Project Settings → Builder Code
// (corrected 22 Nov 2026 — not base.dev).
//
// Module rule: this file owns the suffix. Route every outbound tx through
// appendAttribution(); never hand-roll a suffix.

import { Attribution } from "ox/erc8021";

let cachedSuffix: `0x${string}` | null = null;

export function builderCode(): string {
  const code = process.env.BUILDER_CODE;
  if (!code) {
    throw new Error(
      "BUILDER_CODE is not set — FR-08 forbids originating an un-attributed transaction. " +
        "Register at dashboard.base.org → Settings → Project Settings → Builder Code.",
    );
  }
  return code;
}

/** The full ERC-8021 data suffix for our Builder Code. */
export function dataSuffix(): `0x${string}` {
  if (!cachedSuffix) {
    cachedSuffix = Attribution.toDataSuffix({ codes: [builderCode()] });
  }
  return cachedSuffix;
}

/**
 * Append the Builder Code suffix to transaction calldata.
 * The suffix is read backwards from the end of calldata by offchain indexers;
 * contracts ignore it, so appending is always safe.
 */
export function appendAttribution(data: `0x${string}`): `0x${string}` {
  return (data + dataSuffix().slice(2)) as `0x${string}`;
}

/**
 * True when calldata carries our Builder Code.
 * Match on decoded codes, never raw bytes — a wallet may append its own code
 * alongside ours, and suffixes coexist.
 */
export function hasAttribution(data: `0x${string}`, code?: string): boolean {
  const wanted = code ?? process.env.BUILDER_CODE;
  if (!wanted) return false;
  let decoded: ReturnType<typeof Attribution.fromData> | undefined;
  try {
    decoded = Attribution.fromData(data);
  } catch {
    return false; // invalid or non-attributed calldata is, by definition, not ours
  }
  return Array.isArray(decoded?.codes) && decoded.codes.includes(wanted);
}
