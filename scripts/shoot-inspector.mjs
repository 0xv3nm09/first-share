import { chromium } from 'playwright-core';
const exe = '/Users/v3nm/Library/Caches/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-mac-arm64/chrome-headless-shell';
const browser = await chromium.launch({ executablePath: exe });
const shots = [['inspector-desktop', 1280, 900], ['inspector-phone', 360, 780]];
for (const [label, w, h] of shots) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.goto('http://localhost:3000/club/demo-first-share', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Inspect NVDAc' }).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `/tmp/hissa-shots/${label}-calls.png`, fullPage: false });
  await page.getByRole('tab', { name: 'Derivation' }).click();
  await page.waitForTimeout(200);
  await page.screenshot({ path: `/tmp/hissa-shots/${label}-derivation.png` });
  await page.getByRole('tab', { name: 'Proof' }).click();
  await page.waitForTimeout(200);
  await page.screenshot({ path: `/tmp/hissa-shots/${label}-proof.png` });
  console.log(`${label}: captured 3 tabs`);
  await ctx.close();
}
await browser.close();
