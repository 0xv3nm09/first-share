import { describe, expect, it } from "vitest";
import { Attribution } from "ox/erc8021";
import { attributionProof, verifyCommand } from "./attribution-proof";

describe("attributionProof", () => {
  const CODE = "bc_ddtgtqp6";

  it("reassembles to exactly the suffix ox produces", () => {
    const p = attributionProof(CODE);
    expect(p.parts.length).toBeGreaterThan(0);
    expect("0x" + p.parts.map((x) => x.hex).join("")).toBe(p.suffix);
  });

  it("round-trips back to the code through ox, so the diagram cannot drift from reality", () => {
    const p = attributionProof(CODE);
    const decoded = Attribution.fromData(("0x1249c58b" + p.suffix.slice(2)) as `0x${string}`);
    expect(decoded?.codes).toEqual([CODE]);
  });

  it("reads the code out of the bytes as ASCII", () => {
    const p = attributionProof(CODE);
    const codePart = p.parts.find((x) => x.kind === "code")!;
    expect(Buffer.from(codePart.hex, "hex").toString("ascii")).toBe(CODE);
  });

  it("states the code length in the length byte", () => {
    const p = attributionProof(CODE);
    expect(p.parts.find((x) => x.kind === "length")!.label).toBe(`${CODE.length} bytes`);
  });

  it("builds a command that greps for the suffix without the 0x prefix", () => {
    const p = attributionProof(CODE);
    const cmd = verifyCommand("0xabc", p.suffix);
    expect(cmd).toContain(p.suffix.slice(2));
    expect(cmd).toContain("0xabc");
  });

  it("returns no parts rather than a wrong diagram if the layout is unexpected", () => {
    expect(attributionProof("").parts).toEqual([]);
  });
});
