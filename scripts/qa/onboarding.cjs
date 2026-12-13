// Device-sized local Expo web. Exercise the spring, choice and first lesson, including motion preferences.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8833');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));

async function run(browser, width, height, colorScheme, reducedMotion) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true, colorScheme, reducedMotion });
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const btn = name => page.getByRole('button', { name, exact: true }).filter({ visible: true });
  const spring = page.getByTestId('welcome-spring');
  const puck = page.getByTestId('welcome-puck');
  const span = async () => (await spring.boundingBox()).height;
  const sample = async () => {
    const heights = [];
    for (let i = 0; i < 10; i++) {
      await page.waitForTimeout(45);
      heights.push(await span());
    }
    return heights;
  };
  try {
    await page.goto(new URL('/welcome', origin).href);
    await btn('Skip the opening animation').waitFor({ state: 'hidden' });
    await btn('Pull the puck').waitFor();
    const rest = await span();
    const start = await puck.boundingBox();
    const heading = await page.getByRole('heading', { name: 'Physics you can move.' }).boundingBox();
    assert.ok(start && heading);
    const x = start.x + start.width / 2, y = start.y + start.height / 2;
    await page.mouse.move(x, y); await page.mouse.down();
    await page.mouse.move(x, y + 145, { steps: 12 });
    await page.waitForTimeout(80);
    const held = await puck.boundingBox();
    assert.ok(await span() > rest + 36);
    assert.ok(held.y + held.height <= heading.y, 'max pull stays clear of the title');
    assert.equal(await page.getByText('Pull the puck', { exact: true }).count(), 0, 'the hint clears before the puck reaches it');
    await page.mouse.up();
    const release = await sample();
    if (reducedMotion === 'reduce') {
      assert.ok(release.every(h => h === rest), 'no spring oscillation on reduced motion');
      await btn('Pull the puck').focus();
      await page.keyboard.press('Space');
      await btn('Release the puck').waitFor();
      assert.ok(await span() > rest);
      await btn('Release the puck').tap();
      await btn('Pull the puck').waitFor();
      assert.equal(await span(), rest);
    } else {
      assert.ok(Math.max(...release) - Math.min(...release) > 40, 'drag really releases the spring');
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.waitForTimeout(160);
      assert.ok((await sample()).every(h => h === rest), 'changing the OS setting stops a live animation');
    }
    await btn('Start').tap();
    const unsure = page.getByRole('radio', { name: 'Not sure yet' });
    await unsure.waitFor();
    assert.equal(await btn('Continue').isDisabled(), true);
    await btn('Back').tap(); await btn('Start').tap();
    await unsure.tap();
    await btn('Continue').tap();
    await page.waitForURL(/\/lesson\/average-speed/);
    await btn('Cart B').waitFor();
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('profile/v1'))), { onboarded: true, exam: null });
    await btn('Close the lesson').tap();
    await page.waitForURL(origin.href);
    await page.getByRole('tab', { name: 'Home' }).waitFor();
    assert.deepEqual(errors, []);
    console.log('PASS', width, colorScheme, reducedMotion, 'spring drag, keyboard or live setting, exam Back, first lesson, Home');
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined });
  try {
    await run(browser, 320, 568, 'dark', 'reduce');
    await run(browser, 390, 844, 'light', 'no-preference');
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
