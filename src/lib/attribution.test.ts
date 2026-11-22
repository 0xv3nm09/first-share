// T-08 — the test that must never go red: every transaction carries our Builder Code.
import { afterEach, describe, expect, it, vi } from "vitest";
import { appendAttribution, builderCode, dataSuffix, hasAttribution } from "./attribution";

// The example code + exact suffix bytes from the official Builder Codes docs
// (docs.base.org/specifications/builder-codes/for-app-developers). If our output
// stops matching the documented bytes, the indexer stops attributing us.
const DOCS_CODE = "bc_b7k3p9da";
const DOCS_SUFFIX = "0x62635f62376b33703964610b0080218021802180218021802180218021";

afterEach(() => {
  delete process.env.BUILDER_CODE;
});

describe("dataSuffix", () => {
  it("reproduces the official documented suffix byte-for-byte", () => {
    process.env.BUILDER_CODE = DOCS_CODE;
    expect(dataSuffix()).toBe(DOCS_SUFFIX);
  });
  it("always ends with the 16-byte 8021 marker", () => {
    process.env.BUILDER_CODE = DOCS_CODE;
    expect(dataSuffix().endsWith("80218021802180218021802180218021")).toBe(true);
  });
  it("refuses to build a suffix without a registered code (FR-08)", async () => {
    // fresh module instance — the cached suffix from earlier tests must not leak
    vi.resetModules();
    const fresh = await import("./attribution");
    expect(() => fresh.dataSuffix()).toThrow(/BUILDER_CODE/);
  });
});

describe("appendAttribution / hasAttribution", () => {
  it("appends and decodes round-trip", () => {
    process.env.BUILDER_CODE = DOCS_CODE;
    const data = "0xa9059cbbdeadbeef" as `0x${string}`;
    const withSuffix = appendAttribution(data);
    expect(withSuffix.startsWith(data)).toBe(true);
    expect(hasAttribution(withSuffix)).toBe(true);
    expect(hasAttribution(data)).toBe(false); // bare calldata is unattributed
  });
  it("coexists with a wallet-appended code — match on decoded codes, not bytes", () => {
    process.env.BUILDER_CODE = DOCS_CODE;
    const ours = appendAttribution("0xdeadbeef" as `0x${string}`);
    const theirs = appendAttribution(ours); // a wallet adding its own code
    expect(hasAttribution(theirs)).toBe(true);
  });
  it("builderCode exposes the configured code", () => {
    process.env.BUILDER_CODE = DOCS_CODE;
    expect(builderCode()).toBe(DOCS_CODE);
  });
});
