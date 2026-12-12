#!/usr/bin/env node
/**
 * Run the suite and record the result as a machine artifact.
 *
 * Nothing in this repository's documents states a test count from memory: the
 * posters and the results page are rendered from `evidence/tests.json`, and
 * `scripts/facts.py` refuses to render if the recorded run was not green. So a
 * red suite cannot be quietly documented as a green one.
 *
 * Usage:  npm run evidence
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "evidence");

function run() {
  const started = Date.now();
  let raw = "";
  let exitCode = 0;
  try {
    raw = execFileSync("npx", ["vitest", "run", "--reporter=json"], {
      cwd: ROOT,
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (err) {
    // vitest exits non-zero on failure but still emits the JSON report
    raw = err.stdout?.toString() ?? "";
    exitCode = err.status ?? 1;
  }

  const start = raw.indexOf("{");
  if (start < 0) {
    console.error("evidence: vitest produced no JSON report");
    process.exit(1);
  }
  const report = JSON.parse(raw.slice(start));

  const files = (report.testResults ?? []).map((f) => ({
    file: f.name?.replace(ROOT + "/", "") ?? f.name,
    passed: (f.assertionResults ?? []).filter((a) => a.status === "passed").length,
    failed: (f.assertionResults ?? []).filter((a) => a.status === "failed").length,
  }));

  const bundle = {
    generated_at: new Date().toISOString(),
    // What this artifact proves, stated so a reader need not infer it:
    proves:
      "The TypeScript suite was executed, in full, at generated_at, with this outcome. " +
      "Every test is hermetic: the upstream market API and the on-chain pause read are " +
      "stubbed, so this result does not depend on network conditions or on the day it ran.",
    command: "npx vitest run",
    all_ok: exitCode === 0 && (report.numFailedTests ?? 0) === 0,
    passed: report.numPassedTests ?? 0,
    failed: report.numFailedTests ?? 0,
    total: report.numTotalTests ?? 0,
    suites: report.numTotalTestSuites ?? files.length,
    // Counted here so the landing page, the posters and this file all read one
    // number. It used to be typed into the UI by hand and drifted the moment a
    // test was added. `forge test` cannot run in every environment this script
    // does, so the count comes from the source rather than from a run.
    sol_tests: (readFileSync("contracts/test/ClubRegistry.t.sol", "utf8").match(/function test/g) ?? []).length,
    duration_s: Number(((Date.now() - started) / 1000).toFixed(2)),
    node: process.version,
    files,
  };

  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "tests.json"), JSON.stringify(bundle, null, 2) + "\n");
  console.log(
    `evidence/tests.json — ${bundle.passed}/${bundle.total} passed across ` +
      `${files.length} files in ${bundle.duration_s}s (all_ok: ${bundle.all_ok})`,
  );
  if (!bundle.all_ok) process.exit(1);
}

run();
