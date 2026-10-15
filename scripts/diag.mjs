// Temporary diagnostic: find horizontal overflow offenders on the Weight tab.
import { chromium } from 'playwright';

const BASE = process.argv[2] ?? 'http://localhost:8081';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });

async function clickVisible(text) {
  const loc = page.getByText(text, { exact: true });
  const n = await loc.count();
  for (let i = 0; i < n; i++) {
    if (await loc.nth(i).isVisible()) {
      await loc.nth(i).click();
      return;
    }
  }
  throw new Error(`not found: ${text}`);
}

await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.getByText('Total Synergistics', { exact: true }).first().waitFor({ state: 'visible', timeout: 240000 });

async function report(label) {
  const data = await page.evaluate(() => {
    const inner = window.innerWidth;
    const offenders = [];
    for (const el of document.querySelectorAll('*')) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.right > inner + 1 || r.left < -1) {
        const style = getComputedStyle(el);
        // only report elements that are actual overflow sources (not ancestors of already-reported)
        offenders.push({
          tag: el.tagName.toLowerCase(),
          cls: (el.getAttribute('class') || '').slice(0, 60),
          text: (el.textContent || '').slice(0, 40),
          left: Math.round(r.left),
          right: Math.round(r.right),
          width: Math.round(r.width),
          overflowX: style.overflowX,
          position: style.position,
          display: style.display,
          flex: style.flex,
        });
      }
    }
    const scrollers = [];
    for (const el of document.querySelectorAll('*')) {
      if (el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 0) {
        scrollers.push({
          tag: el.tagName.toLowerCase(),
          cls: (el.getAttribute('class') || '').slice(0, 60),
          scrollWidth: el.scrollWidth,
          clientWidth: el.clientWidth,
          overflowX: getComputedStyle(el).overflowX,
        });
      }
    }
    return { inner, bodyScrollW: document.body.scrollWidth, offenders: offenders.slice(0, 25), scrollers: scrollers.slice(0, 15) };
  });
  console.log(`\n=== ${label} ===`);
  console.log('innerWidth:', data.inner, 'body.scrollWidth:', data.bodyScrollW);
  console.log('overflow offenders:');
  data.offenders.forEach((o) => console.log(' ', JSON.stringify(o)));
  console.log('scroll containers:');
  data.scrollers.forEach((s) => console.log(' ', JSON.stringify(s)));
}

await report('TODAY');
await clickVisible('Weight');
await page.waitForTimeout(1500);
await report('WEIGHT (no input focus)');

await page.getByPlaceholder('0.0').fill('84.5');
await page.waitForTimeout(500);
await report('WEIGHT (after typing)');

// tab bar geometry
const tabInfo = await page.evaluate(() => {
  const els = [...document.querySelectorAll('div')].filter((el) => {
    const s = getComputedStyle(el);
    return s.position === 'absolute' && el.getBoundingClientRect().bottom >= window.innerHeight - 2 && el.getBoundingClientRect().height > 30 && el.getBoundingClientRect().height < 120;
  });
  return els.slice(0, 6).map((el) => {
    const r = el.getBoundingClientRect();
    const txt = [...el.querySelectorAll('*')].filter((c) => c.textContent && c.children.length === 0 && c.textContent.trim().length > 1).map((c) => c.textContent.trim());
    return { top: Math.round(r.top), height: Math.round(r.height), bottom: Math.round(r.bottom), labels: txt.slice(0, 8) };
  });
});
console.log('\n=== TAB BAR CANDIDATES ===');
tabInfo.forEach((t) => console.log(' ', JSON.stringify(t)));

await browser.close();
