// Smoke test for the IRON PWA against the local dev server, driven by
// Playwright (mobile viewport). Saves screenshots and reports console errors.
//
//   node scripts/e2e.mjs [baseUrl]

import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';

const BASE = process.argv[2] ?? 'http://localhost:8081';
const SHOTS = join(process.env.TEMP ?? '.', 'iron-shots');
mkdirSync(SHOTS, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
});

const problems = [];
page.on('console', (m) => {
  if (m.type() === 'error') problems.push(`console.error: ${m.text()}`);
});
page.on('pageerror', (e) => problems.push(`pageerror: ${e}`));

/** Click the first visible element matching text (tabs keep old screens mounted).
 *  Also ignores matches hidden underneath a modal/backdrop by hit-testing the
 *  element's center point before clicking. */
async function clickVisible(text, opts = {}) {
  const loc = page.getByText(text, { exact: true, ...opts });
  await loc.first().waitFor({ state: 'visible', timeout: 30000 });
  const n = await loc.count();
  for (let i = 0; i < n; i++) {
    const el = loc.nth(i);
    if (!(await el.isVisible())) continue;
    await el.scrollIntoViewIfNeeded().catch(() => {});
    const box = await el.boundingBox();
    if (!box) continue;
    const onTop = await el.evaluate(
      (node, point) => {
        const hit = document.elementFromPoint(point.x, point.y);
        return Boolean(hit && (node === hit || node.contains(hit) || hit.contains(node)));
      },
      { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    );
    if (!onTop) continue;
    await el.click();
    return;
  }
  throw new Error(`no clickable element with text "${text}"`);
}

async function expectText(text, timeout = 20000) {
  const loc = page.getByText(text, { exact: false });
  const n = await loc.count();
  for (let i = 0; i < n; i++) {
    if (await loc.nth(i).isVisible()) return;
  }
  await loc.first().waitFor({ state: 'visible', timeout });
}

const steps = [];
const step = (name) => steps.push(name);

try {
  // Cold Metro can take minutes to build the first web bundle.
  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 240000 });
  // First bundle build can take a while.
  await expectText('IRON', 240000);
  step('app shell loaded');

  // ---- Today: pending state
  await expectText('Total Synergistics', 60000);
  await expectText('Day 01 / 91');
  await page.screenshot({ path: join(SHOTS, '1-today-pending.png') });
  step('today shows Day 1 = Total Synergistics (pending)');

  // ---- Done → complete, then undo
  await clickVisible('Done');
  await expectText('✓ COMPLETE');
  await page.screenshot({ path: join(SHOTS, '2-today-done.png') });
  step('Done logs completion');
  await clickVisible('Undo');
  await expectText('Total Synergistics');
  step('Undo restores pending');

  // ---- Skip → carry, then change mind → drop
  await clickVisible('Skip');
  await expectText('Carry over to tomorrow');
  await page.screenshot({ path: join(SHOTS, '3-skip-sheet.png') });
  await clickVisible('Carry over to tomorrow');
  await expectText('⟲ SKIPPED · CARRIED');
  step('Skip → carry logs skip_carry');
  await clickVisible('Changed your mind?', { exact: false });
  await expectText('✕ SKIPPED · DROPPED');
  step('Change-mind shortcut drops instead');
  await clickVisible('Undo');

  // ---- Leave a fresh "done" for later screenshots
  await clickVisible('Done');
  await expectText('✓ COMPLETE');

  // ---- Calendar
  await clickVisible('Calendar');
  await expectText('October 2026', 5000).catch(() => {});
  const dayNum = String(new Date().getDate());
  await page.screenshot({ path: join(SHOTS, '4-calendar.png') });
  step('calendar renders');

  // Open today's cell (calendar day number, unique exact text)
  const todayCell = page.getByText(dayNum, { exact: true });
  const cellCount = await todayCell.count();
  for (let i = 0; i < cellCount; i++) {
    if (await todayCell.nth(i).isVisible()) {
      await todayCell.nth(i).click();
      break;
    }
  }
  await expectText('Completed');
  await page.screenshot({ path: join(SHOTS, '5-day-sheet.png') });
  step('day sheet opens with logged status');
  // close sheet: click near the top (backdrop)
  await page.mouse.click(195, 40);

  // ---- Weight
  await clickVisible('Weight');
  await expectText('History · 0 entries').catch(() => {});
  await page.getByPlaceholder('0.0').fill('84.5');
  await clickVisible('Save');
  await expectText('84.5');
  await page.getByPlaceholder('0.0').fill('84.1');
  await clickVisible('Update');
  await expectText('84.1');
  await page.screenshot({ path: join(SHOTS, '6-weight.png') });
  step('weight logging works (84.5 → 84.1)');

  // ---- Plan
  await clickVisible('Plan');
  await expectText('P90X3 Classic');
  await expectText('DAY 01 / 91');
  // expand a different week in the schedule browser
  await clickVisible('WEEK 4');
  await expectText('Pilates X');
  await page.screenshot({ path: join(SHOTS, '7-plan.png') });
  step('plan + schedule browser render');

  // ---- History shows the live run as IN PROGRESS
  await clickVisible('History');
  await expectText('IN PROGRESS');
  await page.screenshot({ path: join(SHOTS, '9-history-current.png') });
  step('history shows the current run as IN PROGRESS');

  // ---- Complete program → archived into History
  await clickVisible('Plan');
  await clickVisible('Complete program');
  await clickVisible('Tap again to complete');
  await expectText('Program archived as incomplete.');
  step('completing the program archives the run and clears the log');
  await clickVisible('History');
  await expectText('P90X3 Classic');
  await expectText('INCOMPLETE');
  const histText = await page.evaluate(() => document.body.innerText);
  if (/IN PROGRESS/.test(histText)) throw new Error('archived run still shows IN PROGRESS');
  await page.screenshot({ path: join(SHOTS, '10-history.png') });
  step('history tab shows the archived phase');

  // ---- Switch to Lean on the Plan tab (no active log → no archive prompt)
  await clickVisible('Plan');
  await clickVisible('Change schedule');
  await clickVisible('P90X3 Lean');
  await expectText('P90X3 Lean');
  await expectText('Accelerator');
  await expectText('DAY 01 / 91');
  await page.getByText('Choose schedule', { exact: true }).waitFor({ state: 'hidden' });
  await page.screenshot({ path: join(SHOTS, '11-plan-lean.png') });
  step('switching to the Lean preset updates the plan');

  // ---- Mass and Doubles presets are available and load correctly
  await clickVisible('Change schedule');
  await expectText('P90X3 Mass');
  await expectText('P90X3 Doubles');
  await page.waitForTimeout(400); // let the sheet fade in before the screenshot
  await page.screenshot({ path: join(SHOTS, '12-plan-schedules.png') });
  step('schedule picker lists Mass and Doubles');

  await clickVisible('P90X3 Mass');
  await expectText('P90X3 Mass');
  await expectText('Total Synergistics');
  await expectText('DAY 01 / 91');
  await page.getByText('Choose schedule', { exact: true }).waitFor({ state: 'hidden' });
  step('switching to the Mass preset updates the plan');

  await clickVisible('Change schedule');
  await clickVisible('P90X3 Doubles');
  await expectText('P90X3 Doubles');
  await expectText('DAY 01 / 91');
  await page.getByText('Choose schedule', { exact: true }).waitFor({ state: 'hidden' });
  await clickVisible('WEEK 4'); // close the week left open from the Classic browse
  await clickVisible('WEEK 1');
  await expectText('Agility X + Dynamix');
  await page.screenshot({ path: join(SHOTS, '13-plan-doubles.png') });
  step('switching to the Doubles preset shows paired workouts');

  await clickVisible('Change schedule');
  await clickVisible('P90X3 Classic');
  await expectText('Total Synergistics');
  await clickVisible('WEEK 4'); // close Week 1, then reopen it for the editor below
  await clickVisible('WEEK 1');
  step('switching back to Classic restores the original schedule');

  // ---- Customize a day → forks a custom copy; delete it afterwards
  await clickVisible('EDIT');
  await expectText('Edit workout');
  await clickVisible('Total Synergistics');
  await clickVisible('Accelerator');
  await clickVisible('Save day');
  await page.getByText('Edit workout', { exact: true }).waitFor({ state: 'hidden' });
  await clickVisible('Change schedule');
  await expectText('P90X3 Classic (Custom)');
  await page.screenshot({ path: join(SHOTS, '14-plan-custom.png') });
  step('editing a day forks and saves a custom schedule');
  await clickVisible('P90X3 Classic');
  await page.getByText('Choose schedule', { exact: true }).waitFor({ state: 'hidden' });
  await clickVisible('Change schedule');
  await clickVisible('DELETE');
  await clickVisible('Delete');
  const customLeft = await page.getByText('P90X3 Classic (Custom)', { exact: true }).count();
  if (customLeft) throw new Error('custom schedule was not deleted');
  await page.mouse.click(195, 40);
  await page.getByText('Choose schedule', { exact: true }).waitFor({ state: 'hidden' });
  step('custom schedules can be deleted');

  // ---- Service worker registered
  const swControlled = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return 'unsupported';
    const reg = await navigator.serviceWorker.getRegistration();
    return reg ? 'registered' : 'none';
  });
  step(`service worker: ${swControlled}`);

  console.log('\n=== PASS ===');
  steps.forEach((s) => console.log(`  ✓ ${s}`));
  console.log(`screenshots: ${SHOTS}`);
} catch (e) {
  console.log('\n=== FAIL ===');
  steps.forEach((s) => console.log(`  ✓ ${s}`));
  console.log(`  ✗ ${e.message}`);
  await page.screenshot({ path: join(SHOTS, 'fail.png') }).catch(() => {});
  process.exitCode = 1;
} finally {
  if (problems.length) {
    console.log('\nConsole problems:');
    problems.slice(0, 30).forEach((p) => console.log(`  - ${p}`));
  } else {
    console.log('\nNo console errors.');
  }
  await browser.close();
}
