// Take frame samples from the real mobile player, before and after Check.
// A deliberate switch to a verdict layout is allowed. A second movement once
// that layout is visible is not: it can expose a false extra page for a frame.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8241/');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));

function record() {
  const frames = window.practiceFrames = [];
  const visible = el => el && !el.closest('[inert], [aria-hidden=true]') &&
    el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
    el.getBoundingClientRect().height > 0;
  let active = true;
  window.takePracticeFrames = () => { active = false; return frames; };
  function sample() {
    if (!active) return;
    const body = Array.from(document.querySelectorAll('[data-testid="phone-page-body"]')).find(visible);
    if (body) {
      const first = Array.from(body.querySelectorAll('[data-testid="phone-page-block"], [data-testid="phone-page-fallback"]')).find(visible);
      const radio = Array.from(body.querySelectorAll('[role=radio]')).find(visible);
      const receipt = document.querySelector('[data-testid="answer-feedback-panel"]');
      if (first && (radio || visible(receipt))) {
        frames.push([visible(receipt) ? 'answer' : 'open', first.getBoundingClientRect().top]);
      }
    }
    requestAnimationFrame(sample);
  }
  requestAnimationFrame(sample);
}

async function profile(browser, width, height, compact) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true,
    colorScheme: compact ? 'dark' : 'light', reducedMotion: compact ? 'reduce' : 'no-preference' });
  page.setDefaultTimeout(13000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const live = page.locator(':not([inert], [inert] *)');
  const button = name => page.getByRole('button', { name, exact: true }).and(live);
  const radio = name => page.getByRole('radio', name ? { name, exact: true } : {}).and(live).first();
  const settle = () => page.evaluate(() => document.fonts.ready.then(() =>
    new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))));
  await page.addInitScript(record);
  try {
    for (const id of ['starter', 'gradient', 'camera', 'work', 'parallel']) {
      const starter = id === 'starter';
      await page.goto(new URL(starter ? '/revise' : '/quick-check?item=' + id, origin).href);
      if (starter) await button('Try 1 question').tap();
      const option = radio(starter ? 'Sam' : undefined);
      await option.waitFor();
      await settle();
      await page.waitForTimeout(500);
      await option.tap();
      await button('Check').tap();
      await page.getByTestId('answer-feedback-panel').waitFor();
      await page.waitForTimeout(560);
      const frames = await page.evaluate(() => window.takePracticeFrames());
      for (const state of ['open', 'answer']) {
        const ys = frames.filter(f => f[0] === state).map(f => f[1]);
        assert.ok(ys.length >= 2, width + ' ' + id + ' ' + state + ': sample was too short');
        const movements = ys.slice(1).map((y, i) => y - ys[i]).filter(delta => Math.abs(delta) > 2);
        const reverse = movements.slice(1).some((delta, i) => Math.sign(delta) !== Math.sign(movements[i]));
        const range = Math.max(...ys) - Math.min(...ys);
        if (state === 'answer') assert.ok(!reverse && range <= 2,
          width + ' ' + id + ' checked layout moved: ' + JSON.stringify({ range, movements }));
        else assert.equal(reverse, false, width + ' ' + id + ' opening moved backwards');
        console.log('PASS', width, id, state, ys.length, 'frames', Number(range.toFixed(2)), 'px');
      }
    }
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
  try {
    await profile(browser, 320, 568, true);
    await profile(browser, 390, 844, false);
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
