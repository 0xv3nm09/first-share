import { chromium } from 'playwright-core';

const exe = '/Users/v3nm/Library/Caches/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-mac-arm64/chrome-headless-shell';
const pages = [
  ['home', '/'],
  ['club-en', '/club/demo-first-share'],
  ['club-ur', '/club/demo-first-share?lang=ur'],
  ['create', '/create'],
  ['clubs', '/clubs'],
  ['stack', '/stack'],
];
const viewports = [['desktop', 1280, 900], ['phone', 360, 780]];

const browser = await chromium.launch({ executablePath: exe });
for (const [label, w, h] of viewports) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  for (const [name, path] of pages) {
    await page.goto('http://localhost:3000' + path, { waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    // report horizontal overflow if any
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    await page.screenshot({ path: `/tmp/hissa-shots/${name}-${label}.png`, fullPage: true });
    console.log(`${name}-${label}: overflowX=${overflow}px`);
  }
  await ctx.close();
}
await browser.close();
console.log('done');
