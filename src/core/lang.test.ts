// T-L1..T-L3 — the language resolver (09 guide §1).
import { describe, expect, it } from "vitest";
import { alternateFor, resolveLang } from "./lang";

describe("resolveLang — English is what a stranger sees", () => {
  it("returns en when nothing is supplied", () => {
    expect(resolveLang({})).toBe("en");
  });
  it("ignores an unsupported query code", () => {
    expect(resolveLang({ query: "fr", saved: null })).toBe("en");
  });
  it("ignores an unsupported saved choice", () => {
    expect(resolveLang({ query: null, saved: "de" })).toBe("en");
  });
  it("ignores empty values", () => {
    expect(resolveLang({ query: "", saved: "" })).toBe("en");
  });
});

describe("alternateFor — single-language product", () => {
  it("never offers an alternate, so the control never renders", () => {
    expect(alternateFor()).toBeNull();
  });
});
