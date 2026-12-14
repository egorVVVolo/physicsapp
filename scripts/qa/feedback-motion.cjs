// Probe the visible controls on an ungraded exercise; no learner history is needed.
// Run with PLAYWRIGHT_MODULE and PLAYWRIGHT_CHROMIUM against a local Expo web export.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8594/');
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(origin.hostname));
const spread = values => Math.max(...values) - Math.min(...values);

async function check(browser, width, height, reduce) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true,
    colorScheme: width === 320 ? 'dark' : 'light', reducedMotion: reduce ? 'reduce' : 'no-preference' });
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const button = name => page.getByRole('button', { name, exact: true });
  const panel = page.getByTestId('answer-feedback-panel');
  try {
    await page.addInitScript(() => {
      localStorage['prefs/v1'] = JSON.stringify({ mode: 'system', sound: false, haptics: false });
    });
    await page.goto(new URL('/lab/micrometer', origin).href);
    await button('Close empty jaws').tap();

    for (const [label, expected] of [['0.62', 'Not quite'], ['0.60', 'Correct on retry']]) {
      await page.getByRole('radio', { name: label, exact: true }).tap();
      const action = button('Check'), b = await action.boundingBox();
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
      await action.evaluate(el => {
        const face = el.firstElementChild;
        const read = () => {
          const { transform, opacity, backgroundColor } = getComputedStyle(face);
          return [transform, opacity, backgroundColor, getComputedStyle(el).backgroundColor];
        };
        el.addEventListener('pointerdown', () => {
          const before = read(), start = performance.now(), top = face.getBoundingClientRect().top;
          window.press = {};
          const changed = () => {
            if (read().some((part, i) => part !== before[i])) {
              window.press = { ms: Math.round(performance.now() - start), dy: face.getBoundingClientRect().top - top };
              return;
            }
            if (performance.now() - start < 1000) requestAnimationFrame(changed);
          };
          requestAnimationFrame(changed);
        }, { once: true });
      });
      await page.mouse.down();
      await page.waitForFunction(() => window.press?.ms !== undefined);
      assert.equal(await panel.count(), 0, 'feedback must not submit on press-in');
      const press = await page.evaluate(() => window.press);
      await page.mouse.up();
      await panel.getByRole('heading', { name: expected, exact: true }).waitFor();
      const frames = await page.evaluate(() => new Promise(resolve => {
        const t0 = performance.now(), rows = [];
        const sample = () => {
          const radio = document.querySelector('[role="radio"][aria-checked=true]').getBoundingClientRect();
          const sheet = document.querySelector('[data-testid="answer-feedback-panel"]');
          const mark = sheet.querySelector('svg').getBoundingClientRect();
          rows.push({ x: radio.x, w: radio.width, h: radio.height, mark: mark.width, footer: sheet.getBoundingClientRect().y });
          if (performance.now() - t0 < 460) requestAnimationFrame(sample);
          else resolve(rows);
        };
        sample();
      }));
      const range = key => spread(frames.map(f => f[key]));
      console.log(width, reduce ? 'reduced' : 'normal', expected, 'press', press,
        'card travel', range('x'), 'width change', range('w'), 'glyph range', range('mark'));
      for (const key of ['x', 'w', 'h', 'footer']) assert.ok(range(key) < 0.5, 'moving ' + key + ' during ' + expected);
      if (reduce) {
        assert.equal(press.dy, 0, 'reduced motion moves the button face');
        assert.equal(range('mark'), 0, 'reduced motion animates the result');
      }
      if (label === '0.62') await button('Try again').tap();
    }
    await button('Why?').press('Enter');
    await button('Back to lab').tap();
    assert.ok(await button('Predict E').isEnabled());
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
  try {
    for (const [w, h] of [[320, 568], [390, 844]]) for (const reduce of [false, true]) await check(browser, w, h, reduce);
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
