// Live deployment check:
//  1. site loads, sync reaches "SYNCED"
//  2. mark Done → row appears in Supabase
//  3. Undo → row disappears from Supabase (cleanup)
//  4. SPA fallback + PWA files respond correctly on Cloudflare
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const URL = 'https://iron.fu-jingru5.workers.dev';

const env = Object.fromEntries(
  readFileSync('.env', 'utf8')
    .split(/\r?\n/)
    .filter((l) => l.includes('=') && !l.startsWith('#'))
    .map((l) => {
      const i = l.indexOf('=');
      return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
    })
);
const SB = env.EXPO_PUBLIC_SUPABASE_URL;
const KEY = env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

async function cloudEvents() {
  const r = await fetch(`${SB}/rest/v1/events?select=date,status`, {
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}` },
  });
  if (!r.ok) throw new Error(`REST ${r.status}`);
  return r.json();
}

async function waitFor(fn, timeoutMs, label) {
  const start = Date.now();
  for (;;) {
    if (await fn()) return;
    if (Date.now() - start > timeoutMs) throw new Error(`timeout waiting for ${label}`);
    await new Promise((r) => setTimeout(r, 700));
  }
}

const results = [];
const ok = (s) => results.push(`  ✓ ${s}`);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const problems = [];
page.on('console', (m) => {
  if (m.type() === 'error') problems.push(m.text());
});

try {
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await page.getByText('IRON', { exact: true }).first().waitFor({ state: 'visible', timeout: 60000 });
  await page.getByText(/DAY \d+ \/ 91/).first().waitFor({ state: 'visible', timeout: 60000 });
  ok('live site loads');

  // 1. sync reaches SYNCED
  await waitFor(
    async () => (await page.evaluate(() => document.body.innerText)).includes('SYNCED'),
    20000,
    'SYNCED indicator'
  );
  ok('sync connected (SYNCED)');

  // 2+3. write round-trip: Done → cloud row → Undo → gone. If today is already
  //      logged, verify the existing cloud row read-only instead of touching data.
  const today = await page.evaluate(() => new Date().toLocaleDateString('en-CA'));
  const alreadyLogged = (await page.evaluate(() => document.body.innerText)).includes('✓ COMPLETE');
  if (alreadyLogged) {
    await waitFor(async () => (await cloudEvents()).some((e) => e.date === today), 20000, 'existing cloud row');
    ok(`today already logged — verified cloud row (${today})`);
  } else {
    const doneBtns = page.getByText('Done', { exact: true });
    const n = await doneBtns.count();
    for (let i = 0; i < n; i++) {
      if (await doneBtns.nth(i).isVisible()) {
        await doneBtns.nth(i).click();
        break;
      }
    }
    await page.getByText('✓ COMPLETE', { exact: false }).first().waitFor({ state: 'visible', timeout: 15000 });
    await waitFor(async () => (await cloudEvents()).some((e) => e.date === today && e.status === 'done'), 20000, 'cloud row');
    ok(`Done synced to Supabase (${today} = done)`);

    const undos = page.getByText('Undo', { exact: true });
    const un = await undos.count();
    for (let i = 0; i < un; i++) {
      if (await undos.nth(i).isVisible()) {
        await undos.nth(i).click();
        break;
      }
    }
    await waitFor(async () => !(await cloudEvents()).some((e) => e.date === today), 20000, 'cloud cleanup');
    ok('Undo deleted the cloud row (no test residue)');
  }

  // 4. deep link straight to /weight: chart must render without tab clicks
  //    (regression: onLayout never fires on direct loads in some environments).
  const p2 = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await p2.goto(URL + '/weight', { waitUntil: 'domcontentloaded' });
  await p2.getByText('LATEST', { exact: true }).first().waitFor({ state: 'visible', timeout: 60000 });
  await waitFor(
    async () =>
      p2.evaluate(() => {
        const big = [...document.querySelectorAll('svg')].some((s) => s.getBoundingClientRect().height > 100);
        return big || document.body.innerText.includes('Log at least two weigh-ins');
      }),
    30000,
    'weight chart'
  );
  const chart = await p2.evaluate(() => ({
    big: [...document.querySelectorAll('svg')].some((s) => s.getBoundingClientRect().height > 100),
    empty: document.body.innerText.includes('Log at least two weigh-ins'),
  }));
  await p2.close();
  if (chart.empty) ok('weight chart: skipped (fewer than 2 weigh-ins)');
  else if (chart.big) ok('weight chart renders on direct /weight load');
  else throw new Error('weight chart missing on direct /weight load');

  console.log('\n=== LIVE CHECK PASS ===');
  results.forEach((r) => console.log(r));
} catch (e) {
  console.log('\n=== LIVE CHECK FAIL ===');
  results.forEach((r) => console.log(r));
  console.log(`  ✗ ${e.message}`);
  process.exitCode = 1;
} finally {
  console.log('\nConsole problems:', problems.length ? '' : 'none');
  problems.slice(0, 10).forEach((p) => console.log(`  - ${p}`));
  await browser.close();
}

// 4. Static/PWA/SPA checks (plain fetch)
const checks = [
  ['/manifest.json', 200, 'application/manifest+json'],
  ['/sw.js', 200, null],
  ['/icons/apple-touch-icon.png', 200, 'image/png'],
  ['/calendar', 200, 'text/html'], // SPA fallback
];
for (const [path, expect, ct] of checks) {
  const r = await fetch(URL + path, { redirect: 'manual' });
  const type = r.headers.get('content-type') ?? '';
  const okStatus = r.status === expect && (!ct || type.includes(ct.split('/')[0]));
  console.log(`${okStatus ? '  ✓' : '  ✗'} ${path} → ${r.status} ${type}`);
  if (!okStatus) process.exitCode = 1;
}
