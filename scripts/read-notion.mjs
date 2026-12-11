import { chromium } from 'playwright-core';
const exe = '/Users/v3nm/Library/Caches/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-mac-arm64/chrome-headless-shell';
const pages = [
  ['Stonks', 'https://melodic-spandex-01b.notion.site/Stonks-Exchange-Stocks-Maxxing-40ef95a255db808099dec70811a3ba6e'],
  ['Clanker+Sento', 'https://www.base.org/stocksmaxxing.md'],
];
const browser = await chromium.launch({ executablePath: exe });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36' });
const page = await ctx.newPage();
for (const [name, url] of pages.slice(0, 1)) {
  try {
    await page.goto(url, { waitUntil: 'networkidle', timeout: 45000 });
    await page.waitForTimeout(4000);
    const text = await page.evaluate(() => document.body.innerText);
    console.log(`=== ${name}: ${text.length} chars ===`);
    console.log(text.slice(0, 4500));
  } catch (e) {
    console.log(`${name}: FAILED ${String(e).slice(0, 150)}`);
  }
}
await browser.close();
