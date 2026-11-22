// Brief API — runs the committee for one candidate and caches the brief in the
// read model. When Vultr is down (or unset), degrades to the deterministic
// template brief — the product never shows nothing (workbook §12).
import { NextResponse } from "next/server";
import { fetchUniverse } from "@/core/market-state";
import { buildFactSet, runCommittee, templateBrief } from "@/committee/pipeline";
import { getDb, getBrief, upsertBrief } from "@/indexer/db";

export const dynamic = "force-dynamic";

type BriefBody = { symbol?: string; lang?: string; clubId?: number };

export async function POST(req: Request) {
  let body: BriefBody = {};
  try {
    body = (await req.json()) as BriefBody;
  } catch {
    // empty body is fine — defaults below
  }
  const symbol = (body.symbol ?? "").trim();
  const lang = body.lang ?? "en";

  try {
    const universe = await fetchUniverse();
    const pool = universe.filter((t) => t.navUpdatedAt != null).slice(0, 12);
    const target = symbol
      ? universe.find((t) => t.symbol.toLowerCase() === symbol.toLowerCase())
      : pool[0];
    if (!target) {
      return NextResponse.json({ error: "UNKNOWN_SYMBOL" }, { status: 404 });
    }
    const facts = buildFactSet([target, ...pool.filter((t) => t.symbol !== target.symbol).slice(0, 2)], lang);
    const result = await runCommittee(facts);

    const db = getDb();
    const cached = getBrief(db, Number(body.clubId ?? 0), target.symbol, result.brief.lang);
    if (!cached) {
      upsertBrief(db, {
        clubId: Number(body.clubId ?? 0),
        symbol: target.symbol,
        lang: result.brief.lang,
        title: result.brief.title,
        body: result.brief.body,
        factsHash: result.brief.factsHash,
        createdAt: Date.now(),
      });
    }

    return NextResponse.json({
      brief: result.brief,
      shortlist: result.shortlist,
      droppedByValidation: result.droppedByValidation,
      symbol: target.symbol,
    });
  } catch (err) {
    // upstream down → template brief from nothing is impossible; be honest
    return NextResponse.json(
      {
        brief: null,
        error: "UPSTREAM_DOWN",
        message: err instanceof Error ? err.message : "unknown",
        template: templateBrief({ lang, generatedAt: new Date().toISOString(), candidates: [], allowedNumbers: [] }),
      },
      { status: 503 },
    );
  }
}
