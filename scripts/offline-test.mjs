// Offline capability test: load the production build, go offline, reload,
// verify the app shell + local writes still work, then come back online.
import { chromium } from 'playwright';

const BASE = process.argv[2] ?? 'http://localhost:8082';

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await context.newPage();

const failed = [];
page.on('response', (res) => {
  if (res.status() >= 400) failed.push(`${res.status()} ${res.url()}`);
});

const steps = [];
const step = (s) => steps.push(s);

try {
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.getByText('Total Synergistics', { exact: true }).first().waitFor({ state: 'visible', timeout: 120000 });
  step('online load ok');

  // Wait for the service worker to take control.
  await page.waitForFunction(() => navigator.serviceWorker && !!navigator.serviceWorker.controller, null, { timeout: 30000 });
  step('service worker controlling');

  // Give the SW a moment to cache the page's resources (CACHE_URLS message), then go offline.
  await page.waitForTimeout(4000);
  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByText('Total Synergistics', { exact: true }).first().waitFor({ state: 'visible', timeout: 60000 });
  step('offline reload served from cache');

  // Local write while offline.
  const doneBtns = page.getByText('Done', { exact: true });
  const n = await doneBtns.count();
  for (let i = 0; i < n; i++) {
    if (await doneBtns.nth(i).isVisible()) {
      await doneBtns.nth(i).click();
      break;
    }
  }
  await page.getByText('✓ COMPLETE', { exact: false }).first().waitFor({ state: 'visible', timeout: 15000 });
  step('offline write works (Done)');

  // Reload again offline — the write must persist.
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByText('✓ COMPLETE', { exact: false }).first().waitFor({ state: 'visible', timeout: 60000 });
  step('offline write persisted across reload');

  // Back online.
  await context.setOffline(false);
  await page.waitForTimeout(3000);
  const syncText = await page.evaluate(() => document.body.innerText.match(/SYNC[A-Z ]*|PENDING|\d+ PENDING/)?.[0] ?? 'unknown');
  step(`after coming online: "${syncText}"`);

  console.log('\n=== OFFLINE TEST PASS ===');
  steps.forEach((s) => console.log(`  ✓ ${s}`));
} catch (e) {
  console.log('\n=== OFFLINE TEST FAIL ===');
  steps.forEach((s) => console.log(`  ✓ ${s}`));
  console.log(`  ✗ ${e.message}`);
  process.exitCode = 1;
} finally {
  console.log('\nHTTP failures seen:');
  (failed.length ? failed : ['(none)']).forEach((f) => console.log(`  - ${f}`));
  await browser.close();
}
