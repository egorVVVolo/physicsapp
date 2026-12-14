// Home → Momentum. The unusually short viewport puts the opening over a page boundary.
// Capture from pointer-up: a wait for a settled page would miss the original reversal.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { course } = require('../../src/content/course.ts');
const url = new URL(process.argv[2]);
assert.ok(url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) &&
  url.href === url.origin + '/', 'Pass a loopback web-export URL');
const ids = course.levels.flatMap(l => l.lessons.filter(r => r.ready).map(r => r.id));
const slot = ids.indexOf('momentum');
assert.ok(slot > 0);

function record() {
  const box = el => {
    if (!el || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return null;
    const { y, height } = el.getBoundingClientRect();
    return height > 0 ? [y, height] : null;
  };
  addEventListener('pointerup', () => {
    const start = performance.now(), samples = [];
    function tick() {
      const ms = performance.now() - start;
      const root = document.querySelector('[data-testid="lesson-step-momentum-intro"]');
      if (root) samples.push({
        ms: Math.round(ms), title: box(root.querySelector('[role=heading]')),
        stage: box(root.querySelector('[data-testid="opening-instrument"] svg')),
        rail: box(root.querySelector('[data-testid="phone-page-indicator"]')),
        close: box(document.querySelector('[aria-label="Close the lesson"]')),
      });
      if (ms < 1500) requestAnimationFrame(tick);
      else window.__entryFrames = samples;
    }
    requestAnimationFrame(tick);
  }, { once: true, capture: true });
}

function track(samples, key) {
  const boxes = samples.filter(s => s[key]);
  assert.ok(boxes.length >= 2, 'missing ' + key);
  const ys = boxes.map(s => s[key][0]);
  const dy = ys.slice(1).map((y, i) => y - ys[i]).filter(d => Math.abs(d) > 1);
  return { first: boxes[0].ms, range: Math.max(...ys) - Math.min(...ys),
    reversals: dy.slice(1).filter((d, i) => Math.sign(d) !== Math.sign(dy[i])).length };
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || process.env.CHROMIUM_PATH });
  try {
    const page = await browser.newPage({ viewport: { width: 320, height: 500 }, hasTouch: true,
      isMobile: true, deviceScaleFactor: 3, reducedMotion: 'no-preference', colorScheme: 'dark' });
    page.setDefaultTimeout(7500);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(done => localStorage.setItem('finished/v1', JSON.stringify(done)), ids.slice(0, slot));
    await page.goto(url.href);
    const start = page.getByRole('button', { name: 'Start', exact: true });
    await start.tap({ trial: true });
    const session = await page.context().newCDPSession(page);
    await session.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await page.evaluate(record);
    await start.tap();
    await page.waitForFunction(() => window.__entryFrames);
    const samples = await page.evaluate(() => window.__entryFrames);
    assert.deepEqual(errors, []);
    const tracks = Object.fromEntries(['title', 'stage', 'close'].map(k => [k, track(samples, k)]));
    console.log(JSON.stringify({ n: samples.length, rail: samples.find(s => s.rail)?.ms, ...tracks }));
    if (process.env.QA_BASELINE !== '1') {
      for (const [k, t] of Object.entries(tracks)) assert.equal(t.reversals, 0, k + ' reversed during entry');
      assert.ok(tracks.stage.range <= 1, 'apparatus jumped after appearing');
    }
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
