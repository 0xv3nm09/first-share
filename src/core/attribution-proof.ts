// Decomposes the ERC-8021 data suffix into labelled parts, so /records can show
// a reader what the bytes mean instead of asserting that they are there.
//
// Everything here is derived from the builder code itself via ox — nothing is
// transcribed. If the code changes, the proof changes with it, and the test
// asserts the suffix round-trips back through Attribution.fromData.
import { Attribution } from "ox/erc8021";

export type SuffixPart = {
  hex: string;
  label: string;
  /** What a reader should understand from this run of bytes. */
  meaning: string;
  kind: "code" | "length" | "id" | "marker";
};

export type AttributionProof = {
  code: string;
  suffix: `0x${string}`;
  bytes: number;
  parts: SuffixPart[];
};

/** The ERC-8021 marker, repeated to pad the suffix to its fixed width. */
const MARKER = "8021";

export function attributionProof(code: string): AttributionProof {
  const suffix = Attribution.toDataSuffix({ codes: [code] }) as `0x${string}`;
  const body = suffix.slice(2);

  const codeHex = Buffer.from(code, "ascii").toString("hex");
  const tailAfterCode = body.slice(codeHex.length + 4);
  const layoutIsKnown =
    code.length > 0 &&
    body.startsWith(codeHex) &&
    parseInt(body.slice(codeHex.length, codeHex.length + 2), 16) === code.length &&
    tailAfterCode.length % MARKER.length === 0 &&
    tailAfterCode.length > 0 &&
    new RegExp(`^(${MARKER})+$`).test(tailAfterCode);
  if (!layoutIsKnown) {
    // The layout is not what this function was written against. Rather than
    // draw a diagram that misrepresents the bytes, say so and show none.
    return { code, suffix, bytes: body.length / 2, parts: [] };
  }

  const rest = body.slice(codeHex.length);
  const lengthByte = rest.slice(0, 2);
  const idByte = rest.slice(2, 4);
  const tail = rest.slice(4);

  const repeats = tail.length / MARKER.length;
  const parts: SuffixPart[] = [
    {
      hex: codeHex,
      label: `"${code}"`,
      meaning: "the builder code itself, in ASCII — readable straight out of the calldata",
      kind: "code",
    },
    {
      hex: lengthByte,
      label: `${parseInt(lengthByte, 16)} bytes`,
      meaning: "how long that code is, so a parser knows where it ends",
      kind: "length",
    },
    { hex: idByte, label: "schema 0", meaning: "which attribution schema this suffix follows", kind: "id" },
    {
      hex: tail,
      label: `${MARKER} × ${repeats}`,
      meaning:
        "the ERC-8021 marker, repeated to a fixed width — this is what a scanner looks for to know a suffix is present at all",
      kind: "marker",
    },
  ];
  return { code, suffix, bytes: body.length / 2, parts };
}

/**
 * A command that needs no account, no key and no tooling beyond curl.
 *
 * Deliberately `grep -o` rather than `grep -c`: a count prints `0` both when the
 * suffix is absent AND when the node returns an error or rate-limits, so a
 * reader would read a network hiccup as proof our claim is false. Echoing the
 * matched bytes back makes success self-evidencing and failure merely silent —
 * and the UI names BaseScan as the fallback for the silent case.
 */
export function verifyCommand(txHash: string, suffix: string, rpcUrl = "https://mainnet.base.org"): string {
  return `curl -s ${rpcUrl} -X POST -H 'content-type: application/json' \\
  --data '{"jsonrpc":"2.0","id":1,"method":"eth_getTransactionByHash","params":["${txHash}"]}' \\
  | grep -o ${suffix.slice(2)}`;
}
