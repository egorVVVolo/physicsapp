// Freeze the page clock during a real slider step. A pause must preserve
// position and velocity, while a deliberate edit in pause should still work.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { open } = require('./material-player.cjs');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8595');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));

async function trial(browser, step) {
  const upright = step === 'zero-mark';
  const page = await browser.newPage({ viewport: { width: 390, height: 844 },
    isMobile: true, hasTouch: true, reducedMotion: 'no-preference', colorScheme: 'light' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  try {
    await page.clock.install({ time: new Date('2026-01-03T00:00:00Z') });
    await open(page, origin, 'hooke', step, 'light');
    await page.clock.pauseAt(new Date('2026-01-03T00:05:00Z'));
    await page.clock.runFor(2000);
    const slider = page.getByRole('slider');
    const control = name => page.getByRole('button', { name, exact: true });
    const hook = page.locator(upright
      ? 'svg circle[cx="104"][r="3"]:visible'
      : 'svg rect[width="9"][height="32"]:visible');
    const read = async () => Number(await hook.getAttribute(upright ? 'cy' : 'x'));
    const start = await read();
    await slider.press('End');
    await page.clock.runFor(80);
    const moving = await read();
    assert.ok(moving > start, 'The spring never started moving.');
    await control('Pause the animation').tap({ force:true });
    await page.clock.runFor(800);
    const held = await read();
    assert.equal(held, moving, 'Pause must not jump to the equilibrium point.');
    await control('Play the animation').tap({ force:true });
    await page.clock.runFor(1800);
    const end = await read();
    assert.ok(Math.abs(end - (upright ? 138 : 215.6)) < 0.1, 'Play must finish the same run.');
    await control('Pause the animation').tap({ force:true });
    await slider.press('Home');
    await page.clock.runFor(100);
    assert.ok(Math.abs(await read() - (upright ? 102 : 110)) < 0.1, 'A paused slider must still respond to a new load.');
    assert.deepEqual(errors, []);
    console.log('PASS', step, { start, moving, held, end });
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
  try {
    for (const step of ['zero-mark','graph']) await trial(browser, step);
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
