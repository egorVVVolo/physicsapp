// Phone path without a swipe: each press selects, only the dock opens a lesson.
// Run against a local Expo web export with isolated storage, never a learner's profile.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { course } = require('../../src/content/course.ts');
const { PUCK_FACE, PUCK_W } = require('../../src/art/puck.ts');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8226/');
assert.ok(origin.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));
const rows = course.levels.flatMap(l => l.lessons.filter(r => r.ready));

async function check(browser, width, height, colorScheme, reducedMotion) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true, colorScheme, reducedMotion });
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const button = name => page.getByRole('button', { name, exact: true });
  const selected = i => page.getByTestId('learn-puck-' + i).and(page.locator('[aria-pressed=true]'));
  const prev = page.getByRole('button', { name: /^Select previous lesson(:|$)/ });
  const next = page.getByRole('button', { name: /^Select next lesson(:|$)/ });
  const start = button('Start');
  async function checkSeat(i, action = start) {
    await selected(i).waitFor();
    await page.waitForFunction(({ i, face }) => {
      const row = document.querySelector('[data-testid="learn-puck-' + i + '"]');
      const detent = document.querySelector('[data-testid="learn-drum-detent"]');
      return row && detent && Math.abs(row.getBoundingClientRect().y + face - detent.getBoundingClientRect().y - 2) <= 1;
    }, { i, face: PUCK_FACE });
    await action.waitFor();
    if (action === start) await action.tap({ trial: true });
    const [upper, lower, title, disc] = await Promise.all([prev.boundingBox(), next.boundingBox(),
      page.getByTestId('learn-puck-title-' + i).boundingBox(), selected(i).boundingBox()]);
    for (const box of [upper, lower]) {
      assert.ok(box.width >= 44 && box.height >= 44 && box.x + box.width <= width);
      assert.ok(box.y >= disc.y - 1 && box.y + box.height < title.y, 'no collision with art or title');
      assert.ok(box.x > width / 2 + PUCK_W / 2, 'leave the puck untouched');
    }
    assert.ok(upper.y + upper.height <= lower.y);
    assert.equal(await prev.isDisabled(), i === 0);
    assert.equal(await next.isDisabled(), i === rows.length - 1);
    if (i) assert.equal(await prev.getAttribute('aria-label'), 'Select previous lesson: ' + rows[i - 1].title);
    if (i < rows.length - 1) assert.equal(await next.getAttribute('aria-label'), 'Select next lesson: ' + rows[i + 1].title);
    if (i <= 1) assert.equal(await button('Back to your next lesson').count(), 0, 'no duplicate action a single step away');
    assert.equal(new URL(page.url()).pathname, '/learn');
    if (process.env.QA_SHOTS)
      await page.screenshot({path: process.env.QA_SHOTS + '/step-' + width + '-' + i + '.png'});
  }
  try {
    await page.goto(new URL('/learn', origin).href);
    await button('Open course map').tap();
    await selected(0).waitFor();
    await start.tap({ trial: true });
    assert.equal(await next.count(), 1, 'provide a non-swipe path when only the first puck is visible');
    await checkSeat(0);
    await next.tap();
    await checkSeat(1);
    await prev.tap();
    await checkSeat(0);
    if (reducedMotion !== 'reduce') {
      // Start may be hit between the step request and the first scroll event.
      await next.evaluate((el, dock) => { el.click(); dock.click(); }, await start.elementHandle());
      await checkSeat(1);
      await prev.tap();
      await checkSeat(0);
    }
    await next.focus();
    await page.keyboard.press('Enter');
    await checkSeat(1);
    assert.ok(await next.evaluate(el => el === document.activeElement), 'the stepper must not steal or drop focus');
    await start.tap();
    await page.waitForURL(u => u.pathname === '/lesson/' + rows[1].id);
    await button('Close the lesson').tap();
    await checkSeat(1);
    await selected(1).focus();
    await page.keyboard.press('End');
    const locked = button('Finish Motion to unlock');
    await checkSeat(rows.length - 1, locked);
    assert.ok(await locked.isDisabled());
    await prev.tap();
    await checkSeat(rows.length - 2, locked);
    await button('Back to your next lesson').tap();
    await checkSeat(0);
    assert.equal(await page.evaluate(() => localStorage.getItem('finished/v1')), null);
    assert.deepEqual(errors, []);
    console.log('PASS', width, colorScheme, reducedMotion, 'touch, keyboard, bounds, gated preview and return');
  } finally { await page.context().close(); }
}
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || process.env.CHROMIUM_PATH });
  try {
    for (const config of [[320,568,'dark','reduce'],[390,844,'light','no-preference']])
      await check(browser, ...config);
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
