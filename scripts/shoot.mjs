/**
 * Screenshot harness + responsive QA.
 *
 * Shoots every page at desktop and phone widths into docs/screenshots/, and
 * fails if any page overflows horizontally — a phone that scrolls sideways is
 * a defect, and this is the check that catches it before a judge does.
 *
 * Usage:
 *   npm run start &            # or: npm run dev
 *   npm run shots
 *
 * The browser is found in this order: $CHROME_PATH, a Playwright-managed
 * chromium, then a system Chrome. Nothing here is hardcoded to one machine —
 * the previous version pointed at an absolute path inside one laptop's home
 * directory, so it ran for exactly one person.
 */
import { chromium } from "playwright-core";
import { existsSync, mkdirSync } from "node:fs";
import { execSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "docs", "screenshots");
// SHOOT_BASE_URL wins; otherwise PORT, so `PORT=3100 npm run shots` works against
// a server started on a non-default port instead of silently hitting 3000.
const BASE =
  process.env.SHOOT_BASE_URL ?? `http://localhost:${process.env.PORT ?? 3000}`;

function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  for (const c of ["google-chrome", "chromium", "chromium-browser"]) {
    try {
      const p = execSync(`command -v ${c}`, { encoding: "utf8" }).trim();
      if (p) return p;
    } catch {
      /* keep looking */
    }
  }
  const mac =
    `${process.env.HOME}/Library/Caches/ms-playwright/chromium_headless_shell-1248/` +
    "chrome-headless-shell-mac-arm64/chrome-headless-shell";
  if (existsSync(mac)) return mac;
  throw new Error(
    "no browser found — set CHROME_PATH, or `npx playwright install chromium`",
  );
}

// Demo mode serves the seeded fixture under its string id, so every page here
// renders with no wallet, no keys and no database.
// Each page carries a string that must appear once it has really rendered.
// Without this the harness happily photographs Next's "This page couldn't
// load" error boundary and reports ok, because an error page does not
// overflow — which is exactly what happened when a rebuild replaced the
// chunks under a running server.
const PAGES = [
  ["home", "/", "First Share"],
  ["club", "/club/replay-dollar-club", "Club holdings"],
  ["clubs", "/clubs", "First Share"],
  ["create", "/create", "Start a club"],
  ["records", "/records", "Records"],
  ["stack", "/stack", "System state"],
];
const VIEWPORTS = [
  ["desktop", 1280, 900],
  ["phone", 360, 780],
];

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({
  executablePath: findChrome(),
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

let failures = 0;
for (const [label, width, height] of VIEWPORTS) {
  const ctx = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 2,
  });
  const page = await ctx.newPage();
  for (const [name, path, mustContain] of PAGES) {
    try {
      await page.goto(BASE + path, { waitUntil: "networkidle", timeout: 30_000 });
    } catch {
      await page.goto(BASE + path, { waitUntil: "domcontentloaded", timeout: 30_000 });
    }
    await page.waitForTimeout(500);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    const body = await page.evaluate(() => document.body.innerText);
    const rendered = body.includes(mustContain) && !/couldn.t load/i.test(body);
    await page.screenshot({ path: join(OUT, `${name}-${label}.png`), fullPage: true });
    const bad = overflow > 0 || !rendered;
    if (bad) failures++;
    console.log(
      `${(name + "-" + label).padEnd(18)} overflowX=${overflow}px  rendered=${rendered}  ${bad ? "✗" : "ok"}`,
    );
  }
  await ctx.close();
}
await browser.close();

if (failures) {
  console.error(`\n${failures} page(s) failed — overflowing or not rendered. Fix before shipping.`);
  process.exit(1);
}
console.log(`\nwrote ${PAGES.length * VIEWPORTS.length} screenshots to docs/screenshots/`);
// DOWNSCALE: four of these are committed and embedded in the README. A 2560px
// master is ~2.5MB each and is displayed at 820px, so the committed copies are
// capped at 1640px (2x display) — sharp on retina, a fifth of the bytes.
console.log("note: run `npm run shots:shrink` before committing the four embedded shots");
