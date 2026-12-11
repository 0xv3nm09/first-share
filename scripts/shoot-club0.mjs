import { chromium } from "playwright-core";
import { existsSync } from "node:fs";
const exe = existsSync(process.env.HOME + "/Library/Caches/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-mac-arm64/chrome-headless-shell")
  ? process.env.HOME + "/Library/Caches/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-mac-arm64/chrome-headless-shell"
  : "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
await page.goto("http://localhost:3000/club/0", { waitUntil: "networkidle", timeout: 30000 }).catch(() => page.goto("http://localhost:3000/club/0"));
await page.waitForTimeout(800);
await page.screenshot({ path: "docs/screenshots/club0-live-desktop.png", fullPage: true });
console.log("captured");
await browser.close();
