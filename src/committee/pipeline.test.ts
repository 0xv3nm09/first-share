// Committee tests — the Validate step, the numeric-consistency check, and the
// template fallback. Models are injected via a fake fetcher; no network.
import { describe, expect, it } from "vitest";
import { briefHashOf } from "@/core/hash";
import { buildFactSet, runCommittee, templateBrief, unknownNumbersIn } from "./pipeline";
import type { MarketToken } from "@/core/market-state";

const NVDA: MarketToken = {
  contract: "0x1",
  symbol: "NVDAc",
  name: "NVIDIA Corporation",
  decimals: 8,
  isin: null,
  adgmIsin: null,
  multiplier: 1.0005,
  navPrice: "129.82",
  navUpdatedAt: "2026-11-22T12:00:00Z",
  totalSupply: "62019.7",
  firstMintDate: "2026-08-24",
  navFeedAddress: null,
};

const KO: MarketToken = { ...NVDA, contract: "0x2", symbol: "KOc", name: "The Coca-Cola Company", navPrice: "88.4", multiplier: 1 };

function fakeModel(responses: Array<string | Error>) {
  let i = 0;
  return (async () => {
    const next = responses[i];
    i++;
    if (next === undefined || next instanceof Error) throw next ?? new Error("fake exhausted");
    return new Response(
      JSON.stringify({ choices: [{ message: { content: next } }] }),
      { status: 200 },
    );
  }) as unknown as typeof fetch;
}

const CFG = { baseUrl: "https://x/v1", apiKey: "k", timeoutMs: 5000 };

describe("unknownNumbersIn — a model may not introduce a figure (T-06)", () => {
  const allowed = buildFactSet([NVDA], "en").allowedNumbers;
  it("accepts numbers present in the facts (with 1% rounding tolerance)", () => {
    const text = "NVIDIA trades with a reference value of 129.82 and multiplier 1.0005. Supply is about 62,019.7.";
    expect(unknownNumbersIn(text, allowed)).toEqual([]);
  });
  it("flags an invented figure", () => {
    const text = "NVIDIA is worth 999.99 per share and has 7 billion customers.";
    expect(unknownNumbersIn(text, allowed)).toEqual(["999.99"]);
  });
  it("ignores small framing integers (counts, ordinals)", () => {
    expect(unknownNumbersIn("3 reasons. First, 2 of 12 peers.", allowed)).toEqual([]);
  });
});

describe("runCommittee — hallucinated symbols never reach a user", () => {
  it("drops a hallucinated shortlist and falls back to the template brief", async () => {
    const facts = buildFactSet([NVDA, KO], "en");
    const scout = JSON.stringify([
      { symbol: "NVDAc", reason: "r" },
      { symbol: "FAKEc", reason: "invented" },
      { symbol: "NOKc", reason: "not in pool" }, // in the real universe but not this fact pool → dropped
    ]);
    // the valid candidate survives validation and proceeds; the fake exhausts on
    // the explainer call, so the pipeline degrades to the template brief
    const res = await runCommittee(facts, { cfg: CFG, fetcher: fakeModel([scout]) });
    expect(res.brief.usedFallback).toBe(true);
    expect(res.droppedByValidation).toBe(2);
    expect(res.shortlist).toEqual([]); // the catch path reports nothing — no hallucination can surface
    expect(JSON.stringify(res.brief.body)).not.toContain("FAKEc");
  });

  it("produces a real brief when the models stay inside the facts", async () => {
    const facts = buildFactSet([NVDA, KO], "en");
    const scout = JSON.stringify([
      { symbol: "NVDAc", reason: "deepest pool" },
      { symbol: "KOc", reason: "stable demand" },
    ]);
    const brief = "NVIDIA Corporation makes chips. Reference value 129.82. Risks exist.";
    const res = await runCommittee(facts, { cfg: CFG, fetcher: fakeModel([scout, brief]) });
    expect(res.brief.usedFallback).toBe(false);
    expect(res.brief.body).toBe(brief);
    expect(res.brief.lang).toBe("en");
    expect(res.shortlist.map((s) => s.symbol)).toEqual(["NVDAc", "KOc"]);
  });

  it("an invented number gets one regeneration, then the template (workbook §12)", async () => {
    const facts = buildFactSet([NVDA], "en");
    const scout = JSON.stringify([{ symbol: "NVDAc", reason: "r" }]);
    const bad1 = "NVIDIA is great. It sells 5,500,000 chips a year.";
    const bad2 = "NVIDIA is great. Its reference value is 999.99 dollars.";
    const res = await runCommittee(facts, { cfg: CFG, fetcher: fakeModel([scout, bad1, bad2]) });
    expect(res.brief.usedFallback).toBe(true);
    expect(res.brief.body).not.toContain("5,500,000");
    expect(res.brief.body).not.toContain("999.99");
  });

  it("T-L9: the default path (en) makes no Localiser call", async () => {
    const facts = buildFactSet([NVDA, KO], "en");
    const scout = JSON.stringify([{ symbol: "NVDAc", reason: "r" }]);
    const brief = "NVIDIA Corporation makes chips. Reference value 129.82.";
    let calls = 0;
    const counting = (async () => {
      calls++;
      const rs = [scout, brief];
      const v = rs[Math.min(calls - 1, rs.length - 1)];
      return new Response(JSON.stringify({ choices: [{ message: { content: v } }] }), { status: 200 });
    }) as unknown as typeof fetch;
    const res = await runCommittee(facts, { cfg: CFG, fetcher: counting });
    expect(res.brief.lang).toBe("en");
    expect(calls).toBe(2); // scout + explainer only
  });

  it("T-L5: a localiser that changes a figure is rejected — English is served", async () => {
    const facts = buildFactSet([NVDA, KO], "en");
    const scout = JSON.stringify([{ symbol: "NVDAc", reason: "r" }]);
    const brief = "NVIDIA Corporation makes chips. Reference value 129.82. Risks exist.";
    const badTranslation = "انویڈیا چپ بناتی ہے۔ سرکاری قیمت 999.99 ہے۔";
    const resUr = await runCommittee(facts, { cfg: CFG, fetcher: fakeModel([scout, brief, badTranslation]), lang: "ur" });
    expect(resUr.brief.lang).toBe("en"); // degraded to the canonical, never to a wrong figure
    expect(resUr.brief.body).toBe(brief);
  });

  it("a model outage degrades to the template brief — never nothing", async () => {
    const facts = buildFactSet([NVDA], "en");
    const res = await runCommittee(facts, { cfg: CFG, fetcher: fakeModel([new Error("boom")]) });
    expect(res.brief.usedFallback).toBe(true);
    expect(res.brief.body.length).toBeGreaterThan(0);
  });
});

describe("templateBrief — English canonical, derivations share the commitment (09 guide)", () => {
  it("English is the default rendering", () => {
    const facts = buildFactSet([NVDA], "en");
    const b = templateBrief(facts);
    expect(b.lang).toBe("en");
    expect(b.usedFallback).toBe(true);
    expect(b.body).toContain("129.82");
    expect(b.body).toContain("1.0005");
  });
  it("T-L6: the Urdu rendering is a static template, still no model", () => {
    const facts = buildFactSet([NVDA], "en");
    const b = templateBrief(facts, "ur");
    expect(b.lang).toBe("ur");
    expect(b.body).toContain("129.82");
    expect(b.body).toContain("1.0005");
  });
  it("T-L7: briefHash is identical under both languages — it commits to the EN canonical", () => {
    const facts = buildFactSet([NVDA], "en");
    const en = templateBrief(facts, "en");
    const ur = templateBrief(facts, "ur");
    expect(en.briefHash).toBe(ur.briefHash);
    // and it is the real keccak256 of the canonical preimage
    expect(en.briefHash).toBe(briefHashOf({ title: en.title, body: en.body }));
  });
});
