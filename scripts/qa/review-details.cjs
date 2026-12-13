// Start each available level from the sheet, not a crafted lesson URL. Account
// data is generated for each disposable context and never read from a device.
const assert = require('node:assert/strict');
const { join } = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { course } = require('../../src/content/course.ts');
const { bankOf } = require('../../src/practice/bank.ts');
const { emptyMemory, recordAnswers } = require('../../src/practice/memory.ts');
const { addDays } = require('../../src/session/streak.ts');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8833');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(origin.hostname));
const done = course.levels.flatMap(l => l.lessons.filter(r => r.ready).map(r => r.id));
const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Nicosia' }).format(new Date());
const pending = bankOf(done).slice(0, 9);
const past = recordAnswers(emptyMemory(), pending.slice(0, 8).map(it => ({ key: it.key, outcome: 'revealed' })), [], addDays(today, -30));
const queued = recordAnswers(past, [{ key: pending[8].key, outcome: 'independent' }], [], today);
const firstPrompt = {
  motion: /boat.s displacement/i, forces: /book slides/i, 'momentum-moments': /two trestles/i,
  energy: /starts from rest/i, fluids: /helium/i, materials: /30 (active )?coils/i,
};

async function run(browser, width, height, colorScheme) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true, colorScheme,
    reducedMotion: colorScheme === 'dark' ? 'reduce' : 'no-preference', timezoneId: 'Europe/Nicosia' });
  page.setDefaultTimeout(5200);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const shot = async name => {
    if (process.env.QA_SHOTS) await page.screenshot({
      path: join(process.env.QA_SHOTS, (process.env.SLUG || 'details') + '-' + width + '-' + name + '.png'),
    });
  };
  const button = name => page.getByRole('button', { name, exact: typeof name === 'string' }).filter({ visible: true });
  const heading = name => page.getByRole('heading', { name, exact: true }).filter({ visible: true }).last();
  const text = pattern => page.getByText(pattern).filter({ visible: true }).last();
  const go = path => page.goto(new URL(path, origin).href);
  const read = key => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
  const fit = async name => {
    await page.waitForTimeout(360);
    await shot(name);
    const spills = await page.evaluate(() => Array.from(document.querySelectorAll('div'))
      .filter(el => el.clientHeight && el.scrollHeight > el.clientHeight + 3 && /scroll|auto/.test(getComputedStyle(el).overflowY)
        && getComputedStyle(el).visibility === 'visible' && !el.closest('[inert], [aria-hidden=true]'))
      .map(el => [el.getAttribute('data-testid'), el.scrollHeight - el.clientHeight, el.innerText.slice(0,35)]));
    assert.deepEqual(spills, [], name);
  };
  try {
    await go('/revise');
    await button('Try 1 question').waitFor();
    await page.evaluate(ids => localStorage.setItem('finished/v1', JSON.stringify(ids)), done);
    await button('Review past work').tap();
    await button('More').tap();
    for (const level of course.levels) {
      await button(/^Practise a level/).tap();
      const dialog = page.getByRole('dialog', { name: 'Practise a level' });
      await dialog.waitFor();
      await page.waitForTimeout(350);
      const row = button(new RegExp('^' + level.title + '. 6 questions'));
      if (!await row.count()) await button('Next page').tap();
      await row.tap();
      await page.waitForURL(new RegExp('/practice/level-' + level.id + '$'));
      await text(/^1 of 6$/).waitFor();
      await fit(level.id);
      const pattern = firstPrompt[level.id];
      for (let i=0; i<4 && !pattern.test(await page.locator('body').innerText()); i++) {
        const next = page.getByTestId('phone-page-next').getByRole('button');
        if (!await next.isVisible() || !await next.isEnabled()) break;
        await next.tap();
        await page.waitForTimeout(215);
      }
      assert.match(await page.locator('body').innerText(), pattern);
      await button('Leave the practice').tap();
      await heading('More past work').waitFor();
    }
    assert.equal(await read('memory/v1'), null);
    assert.deepEqual(await read('finished/v1'), done);
    console.log('PASS', width, colorScheme, 'all six level buttons, matching prompts, return, no history written');

    await page.evaluate(mem => localStorage.setItem('memory/v1', JSON.stringify(mem)), queued);
    await go('/review-details');
    await button('Start · 5 questions').waitFor();
    await fit('backlog');
    await text(/3 more due today/).waitFor();
    assert.equal(await page.getByText(/^Next review:/).count(), 0, 'later dates cannot hide a current backlog');
    await button('Start · 5 questions').tap();
    await text(/^1 of 5$/).waitFor();
    await button('Leave the practice').tap();
    await heading('Review details').waitFor();
    assert.deepEqual(await read('memory/v1'), queued);

    await go('/practice/review');
    await button('Start review').waitFor();
    await fit('shared');
    await text('5 questions in this set').waitFor();
    await button('Start review').tap();
    await text(/^1 of 5$/).waitFor();
    await page.evaluate(() => { localStorage.removeItem('finished/v1'); localStorage.removeItem('memory/v1'); });
    for (const [route, name] of [['/review-details', 'empty'], ['/practice/review', 'empty-shared']]) {
      await go(route);
      await button('Go to Learn').waitFor();
      await fit(name);
      await button('Go to Learn').tap();
      await page.waitForURL(/\/learn(?:\?|$)/);
      await button('Start').waitFor();
    }
    assert.equal(await read('finished/v1'), null);
    assert.deepEqual(errors, []);
    console.log('PASS', width, colorScheme, 'due stack, legacy set link, empty states to Learn');
  } catch (e) {
    console.error(page.url(), errors, (await page.locator('body').innerText()).slice(0,520));
    await shot('issue');
    throw e;
  } finally { await page.close(); }
}
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
  try {
    for (const args of [[320,568,'dark'], [390,844,'light']]) await run(browser, ...args);
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
