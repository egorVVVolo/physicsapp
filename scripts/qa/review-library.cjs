// Device-sized local Expo web export. A retired completion is not a playable lesson.
// Exercise the same picker as the route using isolated historical and current saves.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { bankOf } = require('../../src/practice/bank.ts');
const { emptyMemory, recordAnswers } = require('../../src/practice/memory.ts');
const { dayKey } = require('../../src/session/streak.ts');

const origin = new URL(process.argv[2] || 'http://127.0.0.1:8833');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));
const official = ['average-speed', 'distance-direction', 'position-graph'];
const retired = ['suvat', 'up-stop-down'];
const today = dayKey(new Date());
function history(done, outcome) {
  const answers = bankOf(done).map(({ key }) => ({ key, outcome }));
  return recordAnswers(recordAnswers(emptyMemory(), answers, [], today), answers, [], today);
}

async function run(browser, width, height, colorScheme, reducedMotion) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true, colorScheme, reducedMotion });
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const button = name => page.getByRole('button', { name, exact: typeof name === 'string' }).filter({ visible: true });
  const line = text => page.getByText(text, { exact: typeof text === 'string' }).filter({ visible: true }).last();
  const go = async route => {
    await page.goto(new URL(route, origin).href);
    const skip = button('Skip the opening animation');
    if (await skip.count()) await skip.first().tap({ timeout: 1000 }).catch(() => {});
    await skip.waitFor({ state: 'hidden' });
  };
  const seed = async (done, memory = emptyMemory()) => {
    await page.evaluate(({ done, memory }) => {
      localStorage.setItem('finished/v1', JSON.stringify(done));
      localStorage.setItem('memory/v1', JSON.stringify(memory));
    }, { done, memory });
    await go('/revision-library');
    await button('More').waitFor();
  };
  const more = async () => {
    await button('More').tap();
    await line('More past work').waitFor();
  };
  const modal = page.getByRole('dialog', { name: 'Practise a level' });
  try {
    await go('/revision-library');
    await seed(retired);
    await more();
    await line('Opens after 3 lessons (0 of 3)').waitFor();
    assert.equal(await button(/^Practise a level/).count(), 0);
    await seed(['average-speed', ...retired]);
    await more();
    await line('Opens after 3 lessons (1 of 3)').waitFor();
    assert.equal(await button(/^Mock set/).count(), 0);
    const trigger = button(/^Practise a level/);
    await trigger.focus();
    await page.keyboard.press('Enter');
    await modal.waitFor();
    await line(/Up to six questions/).waitFor();
    await modal.getByRole('button', { name: /^Motion. 5 questions/ }).waitFor();
    assert.equal(await modal.getByRole('button', { name: 'Close', exact: true }).count(), 1);
    for (const key of ['Shift+Tab', 'Tab', 'Tab', 'Tab', 'Tab']) {
      await page.keyboard.press(key);
      assert.ok(await modal.evaluate(el => el.contains(document.activeElement)), 'keyboard focus stays inside the sheet');
    }
    await page.keyboard.press('Escape');
    await modal.waitFor({ state: 'hidden' });
    await line('More past work').waitFor();
    assert.ok(await trigger.evaluate(el => document.activeElement === el), 'return focus to the same entry');
    await trigger.tap();
    await modal.waitFor();
    await page.waitForTimeout(330);
    if (width === 320) {
      await button('Next page').tap();
      await line('Materials').waitFor();
      await button('Previous page').tap();
    }
    const bounds = await modal.getByRole('button', { name: /^Motion. 5 questions/ }).boundingBox();
    assert.ok(bounds && bounds.y >= 0 && bounds.y + bounds.height <= height);
    const close = await button('Close').boundingBox();
    assert.ok(close && close.y + close.height <= height);
    assert.deepEqual(await modal.evaluate(el => Array.from(el.querySelectorAll('div'))
      .filter(x => x.clientHeight && x.scrollHeight > x.clientHeight + 2 && /scroll|auto/.test(getComputedStyle(x).overflowY))
      .map(x => x.scrollHeight - x.clientHeight)), [], 'ordinary type fits in the sheet');
    await button(/^Motion. 5 questions/).tap();
    await page.waitForURL(/\/practice\/level-motion/);
    await line(/1 of 5|1 \/ 5/).waitFor();
    await seed(['average-speed'], history(['average-speed'], 'independent'));
    await line(/Next review:/).waitFor();
    assert.equal(await button(/^Lesson questions/).count(), 0);
    await go('/practice/review');
    await line('All caught up').waitFor();
    await line(/Next review:/).waitFor();
    await go('/practice/mistakes');
    await line('Nothing to fix').waitFor();
    await seed(official, history(official, 'assisted'));
    await button(/^Past mistakes. 8 questions/).waitFor();
    await more();
    await button(/^Mock set. 10 questions/).tap();
    await page.waitForURL(/\/practice\/mock/);
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('finished/v1'))), official);
    assert.deepEqual(errors, []);
    console.log('PASS', width, colorScheme, 'retired and current saves, Review, level focus, paging, Back, level launch and Mock');
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined });
  try {
    await run(browser, 320, 568, 'dark', 'reduce');
    await run(browser, 390, 844, 'light', 'no-preference');
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
