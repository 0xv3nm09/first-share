import { chromium } from 'playwright-core';
const exe = '/Users/v3nm/Library/Caches/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-mac-arm64/chrome-headless-shell';
const browser = await chromium.launch({ executablePath: exe });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36' });
const page = await ctx.newPage();
// domcontentloaded + generous settle — Notion streams content slowly
try {
  await page.goto('https://melodic-spandex-01b.notion.site/Stonks-Exchange-Stocks-Maxxing-40ef95a255db808099dec70811a3ba6e', { waitUntil: 'domcontentloaded', timeout: 60000, referrer: 'https://www.base.org/' });
  await page.waitForTimeout(15000);
  const text = await page.evaluate(() => document.body.innerText);
  console.log(`chars: ${text.length}`);
  console.log(text.slice(0, 5000));
} catch (e) {
  console.log('FAILED', String(e).slice(0, 120));
}
await browser.close();
