// T-L1..T-L3 — the language resolver (09 guide §1).
import { describe, expect, it } from "vitest";
import { alternateFor, resolveLang } from "./lang";

describe("resolveLang — a stranger always lands in English", () => {
  it("T-L1: no query, no saved choice, club lang ur → English", () => {
    expect(resolveLang({ query: null, saved: null })).toBe("en");
  });
  it("T-L2: ?lang=ur wins", () => {
    expect(resolveLang({ query: "ur", saved: "en" })).toBe("ur");
  });
  it("T-L3: an unsupported ?lang falls back to English without error", () => {
    expect(resolveLang({ query: "fr", saved: null })).toBe("en");
    expect(resolveLang({ query: "fr", saved: "ur" })).toBe("ur");
  });
  it("the saved choice applies when the URL does not say", () => {
    expect(resolveLang({ query: null, saved: "ur" })).toBe("ur");
  });
  it("garbage in any slot is ignored, never thrown", () => {
    expect(resolveLang({ query: "", saved: "" })).toBe("en");
    expect(resolveLang({})).toBe("en");
  });
});

describe("alternateFor — the toggle's second option", () => {
  it("a ur club viewed in English offers اردو", () => {
    expect(alternateFor("ur", "en")).toBe("ur");
  });
  it("a ur club viewed in Urdu offers English", () => {
    expect(alternateFor("ur", "ur")).toBe("en");
  });
  it("an en club in English has no alternate — the control hides", () => {
    expect(alternateFor("en", "en")).toBeNull();
  });
});
