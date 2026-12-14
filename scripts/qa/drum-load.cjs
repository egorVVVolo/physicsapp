// Production Expo web export. Check actual mount cost without a machine-specific fps threshold.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { course } = require('../../src/content/course.ts');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8088');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));
const ids = course.levels.flatMap(level => level.lessons.filter(row => row.ready).map(row => row.id));
const middle = ids.indexOf('momentum');

async function check(browser, width, height, colorScheme, reducedMotion) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true, colorScheme, reducedMotion });
  const errors = [], coldChunks = [];
  const drum = page.getByTestId('learn-drum-scroll');
  const puck = i => page.getByTestId('learn-puck-' + i);
  const tab = name => page.getByRole('tab', { name, exact: true });
  const start = page.getByRole('button', { name: 'Start', exact: true });
  const inspect = async i => {
    await page.locator('[data-testid="learn-puck-' + i + '"][aria-pressed=true]').waitFor();
    const counts = await drum.evaluate(node => {
      const buttons = [...node.querySelectorAll('[role=button][aria-pressed]')];
      const active = buttons.findIndex(b => b.getAttribute('aria-pressed') === 'true');
      const painted = buttons.filter(b => b.querySelector('svg'));
      return { total: buttons.length, painted: painted.length, nodes: node.querySelectorAll('*').length,
        ready: buttons.slice(Math.max(0, active - 1), active + 2).every(b => b.querySelector('svg') && b.offsetHeight >= 44),
        labels: buttons.every(b => b.getAttribute('aria-label') && b.offsetHeight >= 44) };
    });
    assert.equal(counts.total, ids.length, 'all stop targets remain mounted, including keyboard destinations');
    assert.ok(counts.labels && counts.ready, 'all targets stay accessible and both neighbours are ready');
    assert.ok(counts.painted <= 7, 'mounted ' + counts.painted + ' full SVG pucks for one phone viewport');
    return counts;
  };
  try {
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(done => {
      localStorage.setItem('course/v1', 'mechanics-materials');
      localStorage.setItem('finished/v1', JSON.stringify(done));
    }, ids.slice(0, middle));
    await page.goto(origin.href);
    const skip = page.getByRole('button', { name: 'Skip the opening animation' });
    if (await skip.isVisible()) await skip.tap();
    await start.tap({ trial: true });
    await page.waitForLoadState('networkidle');
    // Loading the route code must not mount a hidden drum or start a lesson.
    assert.equal(await drum.count(), 0);
    assert.equal(await page.getByTestId(/^lesson-step-/).count(), 0);
    page.on('request', req => {
      const path = decodeURIComponent(new URL(req.url()).pathname);
      if (req.resourceType() === 'script' && /\/(learn|\[id\])-[^/]+\.js$/.test(path)) coldChunks.push(path);
    });
    await tab('Learn').tap();
    const counts = await inspect(middle);
    // Browser Home/End and the return shortcut can jump many stops in one frame.
    // The destination may be focused before React receives the scroll event.
    await drum.evaluate(node => {
      const keys = [...node.querySelectorAll('[role=button][aria-pressed]')];
      window.missingPucks = [];
      window.checkPaint = () => {
        if (!window.checkPaint) return;
        const viewport = node.getBoundingClientRect();
        for (const key of keys) {
          const box = key.getBoundingClientRect();
          if (box.top >= viewport.top && box.bottom <= viewport.bottom && !key.querySelector('svg'))
            window.missingPucks.push(key.getAttribute('aria-label'));
        }
        requestAnimationFrame(window.checkPaint);
      };
      requestAnimationFrame(window.checkPaint);
    });
    await puck(middle).focus();
    for (const [key, i] of [['End', ids.length - 1], ['Home', 0]]) {
      await page.keyboard.press(key);
      await inspect(i);
      assert.ok(await puck(i).evaluate(b => b === document.activeElement), key + ' keeps the same target focused');
    }
    await page.getByRole('button', { name: 'Back to your next lesson' }).tap();
    await inspect(middle);
    const missing = await page.evaluate(() => { window.checkPaint = null; return window.missingPucks; });
    assert.deepEqual(missing, [], 'no empty frame on a long jump');
    await tab('Home').tap();
    await start.tap({ trial: true });
    await tab('Learn').tap();
    await inspect(middle);
    await start.tap();
    await page.getByTestId(/^lesson-step-momentum-/).first().waitFor();
    assert.deepEqual(coldChunks, [], 'no cold Learn or player chunk after the first tap');
    assert.deepEqual(errors, []);
    console.log(width, counts, 'Home → Learn → jumps → return → Momentum');
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || process.env.CHROMIUM_PATH });
  try {
    await check(browser, 320, 568, 'dark', 'reduce');
    await check(browser, 390, 844, 'light', 'no-preference');
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
