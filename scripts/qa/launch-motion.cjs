// Delay only the local JS bundle: the static first paint and the hydrated app have different obligations.
// node scripts/qa/launch-motion.cjs http://127.0.0.1:8240 [--baseline]
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8240');
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(origin.hostname), 'Use a disposable local export.');
const baseline = process.argv.includes('--baseline');
const label = 'Skip the opening animation';
const selector = '[aria-label="' + label + '"]';

async function exercise(browser, path, mode, motion, action, width = 390) {
  const reduced = motion === 'reduce';
  const opening = !reduced && (path === '/' || baseline);
  const viewport = { width, height: width === 320 ? 568 : 844 };
  const context = await browser.newContext({ viewport, colorScheme: mode, reducedMotion: motion, hasTouch: true });
  const page = await context.newPage(), found = [];
  // Orbit belongs to the regular Home illustration. Empty profiles use the
  // interactive first experiment instead (covered by first-flight.cjs).
  if (path === '/' && !baseline) await page.addInitScript(() => localStorage.setItem('first-flight/v1', 'done'));
  page.setDefaultTimeout(7500);
  page.on('pageerror', err => found.push(err.message));
  page.on('console', msg => { if (msg.type() === 'error' && /hydration|#418|hydrate/i.test(msg.text())) found.push(msg.text()); });
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  try {
    await page.route(/\.js(?:\?|$)/, async route => { await gate; await route.continue().catch(() => {}); });
    await page.goto(new URL(path, origin).toString(), { waitUntil: 'commit' });
    // The exported tree is complete, but JavaScript is still behind the gate.
    await page.waitForFunction(() => document.readyState !== 'loading');
    const skip = page.locator(selector);
    const pre = await skip.isVisible();
    assert.equal(pre, baseline, 'the export must not contain a full-screen skip target before hydration');
    if (!baseline) {
      const prepaint = await page.locator('#orbit-prepaint').evaluate(el => ({
        bg: getComputedStyle(el).backgroundColor, hit: getComputedStyle(el).pointerEvents,
      }));
      assert.equal(prepaint.hit, 'none', 'prepaint must not block taps');
      if (mode === 'dark') assert.equal(prepaint.bg, 'rgb(16, 20, 25)', 'no white first paint on dark devices');
      assert.equal(await page.getByRole('button', { name: label }).count(), 0, 'hidden from accessibility tree');
      assert.equal(await page.evaluate(sel => {
        const el = document.querySelector(sel);
        el?.focus();
        return document.activeElement === el;
      }, selector), false, 'no static control can steal focus');
    }
    await page.evaluate(sel => {
      window.launchProbe = { visibleFrames: 0 };
      function tick() {
        const el = document.querySelector(sel);
        if (el && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden') window.launchProbe.visibleFrames++;
        if (!window.launchProbe.stop) requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    }, selector);
    release();
    await page.waitForLoadState('domcontentloaded');
    await page.unrouteAll({ behavior: 'wait' });
    const start = page.getByRole('button', { name: 'Start', exact: true });
    if (path === '/') await start.waitFor();
    else await page.getByTestId('lesson-cover-density-upthrust').waitFor();
    if (opening && !baseline) {
      await skip.waitFor();
      await page.waitForFunction(() => {
        const svg = document.querySelector('#orbit-launch svg');
        return svg?.getBoundingClientRect().width > 0 && svg.getBoundingClientRect().height > 0 &&
          [...svg.querySelectorAll('circle')].some(c => Number(c.getAttribute('r')) > 0 && Number(c.getAttribute('opacity')) > 0);
      }, undefined, { timeout: 1250 });
      assert.ok(await start.evaluate(el => {
        const r = el.getBoundingClientRect();
        return r.height >= 44 && el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
      }), 'the first lesson is tappable while the orbit is still moving');
      const box = await skip.boundingBox();
      const heading = await page.getByRole('heading', { name: 'Average speed' }).boundingBox();
      assert.ok(box && heading && box.y + box.height <= heading.y, 'animation stays in its own illustration space');
    }
    const before = Date.now();
    if (action === 'skip') {
      await skip.focus();
      assert.equal(await skip.evaluate(el => document.activeElement === el), true);
      await skip.press('Enter');
    } else if (action === 'reduce') {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.locator('#orbit-launch').waitFor({ state: 'detached', timeout: 900 });
      await page.emulateMedia({ reducedMotion: 'no-preference' });
    } else if (action === 'start') {
      await start.tap();
      await page.getByRole('button', { name: 'Cart B', exact: true }).waitFor();
    }
    await skip.waitFor({ state: 'detached', timeout: 8000 });
    const doneMs = Date.now() - before;
    if (action === 'skip') assert.ok(doneMs < 1300, 'keyboard skip should not wait for the full animation');
    if (action === 'auto') assert.ok(doneMs >= 850 && doneMs < 6000, 'automatic handoff: ' + doneMs + ' ms');
    await page.waitForTimeout(180);
    const frames = await page.evaluate(() => { window.launchProbe.stop = true; return window.launchProbe.visibleFrames; });
    if (!opening && !baseline) assert.equal(frames, 0, 'no intro frame on deep links or with Reduce Motion');
    if (opening) assert.ok(frames > 0, 'regular intro still draws');
    if (path === '/' && action !== 'start') {
      await page.getByRole('tab', { name: 'Learn', exact: true }).click();
      await page.getByRole('button', { name: /Open course map/ }).waitFor();
      if (!baseline) {
        await page.getByRole('tab', { name: 'Home', exact: true }).click();
        await page.waitForURL(origin.href);
        await start.waitFor();
        assert.equal(await skip.count(), 0, 'no replay on tab return');
        await page.reload();
        await start.waitFor();
        assert.equal(await skip.count(), 0, 'no replay on reload');
      }
    }
    if (baseline && reduced) {
      assert.ok(found.some(e => /#418|hydration/i.test(e)), found);
      for (const error of found) assert.match(error, /#418|hydration/i);
    } else assert.deepEqual(found, [], 'no React hydration or page errors');
    console.log(JSON.stringify({ path, mode, width, motion, action, staticOverlay: pre, visibleFrames: frames, doneMs, hydrationErrors: found.length }));
  } finally { release(); await context.close(); }
}

(async () => {
  const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM } : {});
  try {
    for (const mode of ['light', 'dark']) {
      for (const path of ['/', '/lesson/density-upthrust']) {
        await exercise(browser, path, mode, 'no-preference', path === '/' ? 'skip' : baseline ? 'auto' : 'none');
        await exercise(browser, path, mode, 'reduce', 'none');
      }
      if (!baseline) {
        await exercise(browser, '/', mode, 'no-preference', 'auto', 320);
        await exercise(browser, '/', mode, 'no-preference', 'start', 320);
        await exercise(browser, '/', mode, 'no-preference', 'reduce');
      }
    }
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
