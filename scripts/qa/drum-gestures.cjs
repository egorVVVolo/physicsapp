// Local Expo web export. This checks actual Chromium input, not Expo Go on a physical phone.
// PLAYWRIGHT_MODULE=/.../playwright PLAYWRIGHT_CHROMIUM=/.../chrome node scripts/qa/drum-gestures.cjs http://127.0.0.1:8088
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8088');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));

async function check(browser, width, height, colorScheme, reducedMotion) {
  const context = await browser.newContext({ viewport: { width, height }, colorScheme, reducedMotion, hasTouch: true });
  try {
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(new URL('/learn?level=motion', origin).href, { waitUntil: 'domcontentloaded' });
    const drum = page.getByTestId('learn-drum-scroll');
    const puck = i => page.getByTestId(`learn-puck-${i}`);
    const start = page.getByRole('button', { name: 'Start', exact: true });
    const scrollTop = () => drum.evaluate(node => node.scrollTop);
    const ready = async (i, title) => {
      await page.waitForFunction(i => document.querySelector(`[data-testid="learn-puck-${i}"][aria-pressed=true]`) &&
        [...document.querySelectorAll('button')].some(b => b.textContent === 'Start' && !b.disabled && b.getAttribute('aria-disabled') !== 'true'), i, { timeout: 3500 });
      assert.equal(await page.getByTestId(`learn-puck-title-${i}`).innerText().then(s => s.replace(/\s+/g,' ')), title);
      assert.equal(await puck(i).getAttribute('aria-pressed'), 'true');
    };
    await drum.waitFor();
    const skip = page.getByRole('button', { name: 'Skip the opening animation' });
    if (await skip.isVisible()) await skip.click();
    await ready(0, 'Average speed');

    // A copied completion URL is a navigation hint, never a proof of progress. A stale
    // marker must not leave the map without a button. A real save must still win.
    const completion = new URL('/learn?level=next&completed=average-speed', origin).href;
    await page.goto(completion, { waitUntil: 'domcontentloaded' });
    await drum.waitFor();
    await ready(0, 'Average speed');
    assert.equal(await page.evaluate(() => localStorage.getItem('finished/v1')), null);
    await page.evaluate(() => localStorage.setItem('finished/v1', '["average-speed"]'));
    await page.goto(completion, { waitUntil: 'domcontentloaded' });
    await drum.waitFor();
    await ready(1, 'Distance, displacement and direction');
    await page.evaluate(() => localStorage.removeItem('finished/v1'));
    await page.goto(new URL('/learn?level=motion', origin).href, { waitUntil: 'domcontentloaded' });
    await drum.waitFor();
    if (await skip.isVisible()) await skip.click();
    await ready(0, 'Average speed');

    // Click in the same event turn as an uncommitted wheel movement, before React sees the target change.
    // Using a Playwright click here would auto-wait for an enabled button and hide the race.
    await drum.evaluate(node => {
      const start = [...document.querySelectorAll('button')].find(b => b.textContent === 'Start');
      node.dispatchEvent(new WheelEvent('wheel', { deltaY: 75, bubbles: true, cancelable: true }));
      if (node.scrollTop <= 0) throw new Error('test wheel missed the drum');
      start.click();
    });
    await page.waitForTimeout(500);
    assert.equal(new URL(page.url()).pathname, '/learn', 'a moving drum must never launch a stale lesson');
    await ready(1, 'Distance, displacement and direction');
    const pitch = await scrollTop();
    assert.ok(pitch > 150);
    await puck(1).focus();
    await page.keyboard.press('ArrowDown');
    await ready(2, 'Reading a position graph');
    assert.equal(await scrollTop(), pitch * 2);
    assert.equal(await puck(2).evaluate(el => el === document.activeElement), true);
    await page.keyboard.press('End');
    await page.locator('[data-testid="learn-puck-27"][aria-pressed=true]').waitFor({ timeout: 3500 });
    assert.equal(await drum.evaluate(node => node.scrollTop === node.scrollHeight - node.clientHeight), true);
    assert.equal(await page.getByRole('button', { name: /Finish Motion to unlock/ }).isDisabled(), true);
    await page.keyboard.press('Home');
    await ready(0, 'Average speed');
    assert.equal(await scrollTop(), 0);
    await page.keyboard.press('Tab');
    assert.equal(await start.evaluate(el => el === document.activeElement), true, 'one Tab reaches Start');
    await page.keyboard.press('Shift+Tab');
    assert.equal(await puck(0).evaluate(el => el === document.activeElement), true);

    const box = await drum.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.33);
    await page.mouse.wheel(0, 75);
    await ready(1, 'Distance, displacement and direction');
    assert.equal(await scrollTop(), pitch);
    assert.equal(await puck(1).evaluate(el => el === document.activeElement), true, 'wheel updates active keyboard focus');
    if (reducedMotion === 'no-preference') {
      await page.mouse.wheel(0, 75);
      await page.waitForTimeout(100);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await ready(2, 'Reading a position graph');
      await page.emulateMedia({ reducedMotion });
      await page.keyboard.press('ArrowUp');
      await ready(1, 'Distance, displacement and direction');
    }
    await page.keyboard.press('PageDown');
    await ready(2, 'Reading a position graph');
    await page.keyboard.press('ArrowUp');
    await ready(1, 'Distance, displacement and direction');
    await page.setViewportSize({ width: width + 15, height: height + 80 });
    await page.waitForTimeout(250);
    await ready(1, 'Distance, displacement and direction');
    const resized = await scrollTop();
    await start.tap();
    await page.waitForURL(url => url.pathname === '/lesson/distance-direction');
    await page.getByRole('button', { name: 'Close the lesson' }).tap();
    await page.waitForURL(url => url.pathname === '/learn');
    await start.waitFor();
    await ready(1, 'Distance, displacement and direction');
    assert.equal(await scrollTop(), resized, 'return to the exact selected lesson');
    assert.deepEqual(errors, []);
    console.log(`${width}×${height} ${colorScheme} ${reducedMotion}: no stale start; keys, wheel, resize and lesson return OK`);
  } finally { await context.close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
  try {
    await check(browser, 320, 568, 'dark', 'reduce');
    await check(browser, 375, 667, 'light', 'no-preference');
    await check(browser, 390, 844, 'dark', 'no-preference');
    await check(browser, 430, 932, 'light', 'reduce');
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
