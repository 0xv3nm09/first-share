import { chromium } from 'playwright-core';
const exe = '/Users/v3nm/Library/Caches/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-mac-arm64/chrome-headless-shell';
const briefs = [
  ['Feel.cash', 'https://charmsgg.notion.site/Stock-Maxing-Season-3fb229559adf80109b80f70698eb2c03'],
  ['Bankr', 'https://melodic-spandex-01b.notion.site/Bankr-Stocks-Maxxing-40ef95a255db8027866ad73cffdd8506'],
  ['Hydropump', 'https://yielding-decision-cc4.notion.site/Hydrex-Stocks-Maxxing-40e3c9b469178000a6dbc74ac8610322'],
  ['BaseStonk', 'https://melodic-spandex-01b.notion.site/Base-Stonk-Stocks-Maxxing-40ef95a255db80818e62eae19ecfcdbc'],
];
const browser = await chromium.launch({ executablePath: exe });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36' });
const page = await ctx.newPage();
for (const [name, url] of briefs) {
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000, referrer: 'https://www.base.org/' });
    await page.waitForTimeout(22000);
    let text = await page.evaluate(() => document.body.innerText);
    if (text.trim().length < 200) {
      // try the public API mirror Notion exposes for shared pages
      const id = url.match(/([0-9a-f]{32})/i)?.[1];
      const api = await page.evaluate(async (id) => {
        const r = await fetch(`https://notion-api.splitbee.io/v1/page/${id.slice(0,8)}-${id.slice(8,12)}-${id.slice(12,16)}-${id.slice(16,20)}-${id.slice(20)}`);
        return r.text();
      }, id);
      text = 'SPLITBEE: ' + api.slice(0, 1500);
    }
    const clean = text.replace(/Skip to content\n?|Get Notion free\n?/g, '').trim();
    console.log(`\n=========== ${name} (${clean.length} chars) ===========`);
    console.log(clean.slice(0, 2200));
  } catch (e) {
    console.log(`\n=========== ${name}: FAILED ${String(e).slice(0, 100)}`);
  }
}
await browser.close();
