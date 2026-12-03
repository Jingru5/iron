// Seeds ~46 days of realistic history into localStorage and screenshots the
// app with data (calendar mix, carried workout, weight chart).
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';

const BASE = process.argv[2] ?? 'http://localhost:8082';
const SHOTS = join(process.env.TEMP ?? '.', 'iron-shots');
mkdirSync(SHOTS, { recursive: true });

const key = (d) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
};

const now = Date.now();
const events = {};
const weights = {};
const phases = {};

// One archived phase so the History tab has something to render.
{
  const start = new Date();
  start.setDate(start.getDate() - 120);
  const done = new Date(start);
  done.setDate(done.getDate() + 90);
  const end = new Date(start);
  end.setDate(end.getDate() + 95);
  phases['p-demo-seed'] = {
    id: 'p-demo-seed',
    planName: 'P90X3 Classic',
    startDate: key(start),
    endDate: key(end),
    startWeight: 87.4,
    endWeight: 84.2,
    completed: true,
    completedOn: key(done),
    doneCount: 91,
    planLength: 91,
    longestStreak: 12,
    updatedAt: now,
  };
}

// Days 46..1 in the past; today (i=0) is left pending.
for (let i = 46; i >= 1; i--) {
  const d = new Date();
  d.setDate(d.getDate() - i);
  const k = key(d);
  const t = now - i * 86400000;

  if (i === 1) {
    events[k] = { status: 'skip_carry', updatedAt: t }; // yesterday → carried
  } else if (i % 11 === 5) {
    // missed — no event
  } else if (i % 11 === 4) {
    events[k] = { status: 'skip_drop', updatedAt: t };
  } else if (i % 11 === 3) {
    events[k] = { status: 'skip_carry', updatedAt: t };
  } else {
    events[k] = { status: 'done', updatedAt: t };
  }

  if (i % 2 === 0) {
    const trend = 86.2 - (46 - i) * 0.055;
    const wiggle = Math.sin(i * 1.7) * 0.45;
    weights[k] = { kg: Math.round((trend + wiggle) * 10) / 10, updatedAt: t };
  }
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });

await page.addInitScript(
  ([payload]) => {
    window.localStorage.setItem('iron-store-v1', payload);
  },
  [JSON.stringify({ state: { events, weights, phases, outbox: {} }, version: 0 })]
);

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

await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 240000 });
await page.getByText('IRON', { exact: true }).first().waitFor({ state: 'visible', timeout: 120000 });
await page.waitForTimeout(1200);

const todayText = await page.evaluate(() => document.body.innerText);
console.log('TODAY shows carried banner:', /CARRIED OVER/i.test(todayText));
console.log('TODAY plan line:', (todayText.match(/DAY \d+ \/ \d+/) ?? ['?'])[0]);
await page.screenshot({ path: join(SHOTS, 'seed-1-today-carried.png') });

await clickVisible('Calendar');
await page.waitForTimeout(1500);
const calText = await page.evaluate(() => document.body.innerText);
console.log('CALENDAR stats:', (calText.match(/\d+ done · \d+ skipped · \d+ missed/) ?? ['?'])[0]);
await page.screenshot({ path: join(SHOTS, 'seed-2-calendar.png') });

await clickVisible('Weight');
await page.waitForTimeout(1500);
const wtText = await page.evaluate(() => document.body.innerText);
console.log('WEIGHT history entries:', (wtText.match(/(\d+) entries/) ?? ['?', '?'])[1]);
await page.screenshot({ path: join(SHOTS, 'seed-3-weight.png') });

await clickVisible('History');
await page.waitForTimeout(1000);
const histText = await page.evaluate(() => document.body.innerText);
console.log('HISTORY phases:', (histText.match(/(\d+) archived phases?/) ?? ['?', '?'])[1]);
console.log('HISTORY current run badge:', /IN PROGRESS/.test(histText));
console.log('HISTORY completed badge:', /COMPLETE/.test(histText) && !/INCOMPLETE/.test(histText));
await page.screenshot({ path: join(SHOTS, 'seed-4-history.png') });

await clickVisible('Plan');
await page.waitForTimeout(1000);
const planText = await page.evaluate(() => document.body.innerText);
console.log('PLAN active program:', /CURRENT PROGRAM/.test(planText) ? 'render ok' : 'missing');
console.log('PLAN day line:', (planText.match(/DAY \d+ \/ \d+/) ?? ['?'])[0]);
await page.screenshot({ path: join(SHOTS, 'seed-5-plan.png') });

console.log('screenshots written to', SHOTS);
await browser.close();
