// The language resolver, and the single-language invariant.
import { describe, expect, it } from "vitest";
import { DEFAULT_LANG, resolveLang, SUPPORTED } from "./lang";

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

describe("single language — the product ships one rendering", () => {
  it("supports exactly one language, so nothing can disagree with the commitment", () => {
    expect(SUPPORTED).toEqual(["en"]);
    expect(DEFAULT_LANG).toBe("en");
  });
});
