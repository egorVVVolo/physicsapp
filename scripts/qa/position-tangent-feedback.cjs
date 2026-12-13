// Run against an isolated, local web export using Playwright's browser, not the learner's profile.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = new URL(process.argv[2] || 'http://127.0.0.1:8240');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(base.hostname));
const key = 'progress/v2/position-graph';

async function check(browser, width, line, estimate = '4', cue) {
  const value = Number(estimate.replace('−', '-').replace(',', '.'));
  const score = Number(line) + Number(value >= 3.5 && value <= 4.5);
  const full = score === 2;
  const context = await browser.newContext({ viewport: { width, height: width === 320 ? 568 : 844 },
    reducedMotion: width === 320 ? 'reduce' : 'no-preference', colorScheme: width === 320 ? 'dark' : 'light' });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(25000);
    const btn = name => page.getByRole('button', { name, exact: true });
    await page.addInitScript(key => {
      if (sessionStorage.tangentCheck) return;
      sessionStorage.tangentCheck = '1';
      localStorage.setItem(key, JSON.stringify({ v: 2, lessonId: 'position-graph', revision: 3, updatedAt: 1,
        state: { index: 8, outcomes: {}, picks: {}, wrong: {}, finished: false, lastAt: null, activeMs: 1 } }));
    }, key);
    await page.goto(new URL('/lesson/position-graph', base).href);
    const graph = page.getByRole('img', { name: /^Position against time/ });
    await btn('Close the lesson').waitFor();
    await page.evaluate(() => document.fonts.ready);
    const prompt = page.getByText('Set a tangent at 4 s. Calculate the sled’s velocity.', { exact: true });
    await prompt.waitFor();
    // Allow Frame to keep the graph on the first part when the prompt fits.
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)))));
    if (!await graph.isVisible()) await page.getByTestId('phone-page-next').getByRole('button').click();
    await graph.waitFor();
    // Frame returns focus to the newly visible page on its next animation
    // frame. Let that finish before sending keyboard events to the handle.
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const triangle = graph.locator('[stroke-dasharray="4 4"]');
    const comparison = graph.locator('[stroke-dasharray="5 5"]');
    assert.equal(await triangle.count(), 0);
    assert.equal(await comparison.count(), 0);
    assert.equal(await btn('Why?').count(), 0);
    assert.equal(await page.locator('[aria-label*="the solid tangent reaches 16 metres" i]').count(), 0);
    assert.equal(await btn('Check answer').isDisabled(), true);

    if (line) {
      const control = page.locator('[aria-label="Turn the line"]');
      await control.focus();
      await page.waitForFunction(node => document.activeElement === node, await control.elementHandle());
      for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowUp');
      await page.locator('[aria-label="Turn the line"][aria-valuetext*="16 metres"]').waitFor();
    }
    const reading = page.getByRole('textbox', { name: /^Velocity at 4 seconds/ });
    if (line && estimate === '4') {
      await reading.fill('4 m/s');
      const format = page.getByText('Enter just the number.', { exact: true });
      await format.waitFor({ timeout: 3000 });
      assert.equal(await page.getByText('m/s', { exact: true }).count(), 0, 'do not repeat the pasted unit');
      assert.equal(await btn('Check answer').isDisabled(), true);
      assert.equal(await reading.evaluate(node => document.activeElement === node), true);
      if (width === 320) {
        // Simulate the remaining screen above the keyboard. The hint and the
        // field must fit together, even though the plot gets its own part.
        await page.setViewportSize({ width, height: 300 });
        const body = page.getByTestId('phone-page-body');
        await page.waitForFunction(() => document.querySelector('[data-testid=phone-page-body]')?.clientHeight < 160);
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        assert.ok(await body.evaluate(node => node.scrollHeight <= node.clientHeight + 3), 'format hint clipped above the keyboard');
        assert.ok(await reading.isVisible() && await format.isVisible());
        await page.setViewportSize({ width, height: 568 });
      }
    }
    await reading.fill(estimate);
    await btn('Check answer').and(page.locator(':not([aria-disabled=true])')).waitFor();
    await btn('Check answer').focus();
    await page.keyboard.press('Enter');
    const mark = page.getByRole('heading', { name: full ? 'Correct' : score ? 'Partly correct' : 'Not quite', exact: true });
    await mark.waitFor();
    const headline = await mark.elementHandle();
    await page.waitForFunction(node => {
      const rect = node.getBoundingClientRect();
      const hit = document.elementFromPoint(rect.x + rect.width * .25, rect.y + rect.height / 2);
      if (!hit || (!node.contains(hit) && !hit.contains(node))) return false;
      let opacity = 1;
      for (let cursor = node; cursor; cursor = cursor.parentElement) opacity *= +getComputedStyle(cursor).opacity;
      return opacity > .98;
    }, headline);
    await page.getByText('Your answer: ' + estimate + ' m/s', { exact: true }).waitFor();
    if (cue) assert.ok(await page.getByText(cue).count(), 'missing diagnostic for ' + estimate);
    await triangle.waitFor();
    assert.equal(await comparison.count(), line ? 0 : 1);
    const audio = page.locator(line
      ? '[aria-label*="solid tangent passes through 0 metres at 2 seconds and 16 metres at 6 seconds"]'
      : '[aria-label*="your dashed line reaches 11 metres and the solid tangent reaches 16 metres"]');
    await audio.waitFor();
    assert.equal(await page.getByText(/Use the points on the straight line/).count(), 0);
    const fit = await page.getByTestId('phone-page-body').evaluate(node => ({
      extra: node.scrollHeight - node.clientHeight, fallback: !!node.querySelector('[data-testid="phone-page-fallback"]'),
    }));
    assert.ok(!fit.fallback && fit.extra <= 2, 'marked graph must fit: ' + JSON.stringify(fit));
    const fractionVisible = await graph.evaluate(node => {
      const graph = node.getBoundingClientRect();
      const findScroll = start => {
        for (let cursor = start; cursor; cursor = cursor.parentElement) {
          if (/auto|scroll/.test(getComputedStyle(cursor).overflowY)) return cursor.getBoundingClientRect();
        }
        return { top: 0, bottom: innerHeight };
      };
      const frame = findScroll(node);
      return (Math.min(graph.bottom, frame.bottom) - Math.max(graph.top, frame.top)) / graph.height;
    });
    assert.ok(fractionVisible >= .95, `Only ${Math.round(fractionVisible * 100)}% of marked tangent visible at ${width}px`);
    if (process.env.SHOTS) await page.screenshot({ path: `/tmp/physicsapp-kent-tangent-${width}-${score + '-of-2-' + estimate}.png` });
    await btn('Why?').focus();
    await page.keyboard.press('Enter');
    const explanation = page.getByRole('dialog', { name: 'Why?', exact: true });
    await explanation.waitFor();
    await explanation.getByText(/Use the points on the straight line at 2\s+s and 6\s+s/).waitFor();
    assert.ok(await explanation.evaluate(node => node.matches(':modal') && node.contains(document.activeElement)),
      'The explanation owns keyboard focus; the lesson behind it is inert');
    await explanation.getByRole('button', { name: 'Hide explanation', exact: true }).click();
    await explanation.waitFor({ state: 'hidden' });
    await mark.waitFor();
    assert.equal(await btn('Continue').isEnabled(), true);

    await page.reload();
    await mark.waitFor();
    assert.equal(await btn('Check answer').count(), 0);
    assert.equal(await comparison.count(), line ? 0 : 1);
    assert.deepEqual(await page.evaluate(key => JSON.parse(localStorage.getItem(key)).state.marks['sled-tangent'], key),
      [score, 2]);
    await btn('Continue').click();
    await page.getByText(/^Which position graph fits/).waitFor();
    console.log(`${width}px ${score + '-of-2-' + estimate}: ${Math.round(fractionVisible * 100)}% of graph visible; keyboard, method, reload, Continue`);
  } finally { await context.close(); }
}

// A valid mark can outlive an optional sketch. Never compare the student
// against the default slider position or expose a raw empty string in Expo.
async function oldMark(browser, width, entry, marks, showEntry = entry !== undefined) {
  const page = await browser.newPage({ viewport: { width, height: width === 320 ? 568 : 844 },
    reducedMotion: 'reduce', colorScheme: width === 320 ? 'dark' : 'light', hasTouch: true });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', e => { if (e.type() === 'error') errors.push(e.text()); });
  try {
    await page.addInitScript(({ key, entry, marks }) => {
      const picks = entry === undefined ? {} : { 'sled-tangent': entry };
      localStorage.setItem(key, JSON.stringify({ v: 2, lessonId: 'position-graph', revision: 3, updatedAt: 1,
        state: { index: 8, outcomes: { 'sled-tangent': 'independent' }, picks,
          marks: { 'sled-tangent': marks }, wrong: {}, finished: false, lastAt: null, activeMs: 1 } }));
    }, { key, entry, marks });
    await page.goto(new URL('/lesson/position-graph', base).href);
    const next = page.getByRole('button', { name: 'Continue', exact: true });
    await next.waitFor();
    assert.deepEqual(errors, []);
    await page.getByRole('heading', { name: 'Correct', exact: true }).waitFor();
    await page.getByRole('img', { name: /solid tangent passes through 0 metres at 2 seconds and 16 metres at 6 seconds/ }).waitFor();
    assert.equal(await page.getByText(/dashed 11/).count(), 0);
    assert.equal(await page.getByText(/^Your answer:/).count(), showEntry ? 1 : 0);
    assert.equal(await page.getByRole('textbox').count(), 0);
    await next.tap();
    await page.getByText(/^Which position graph fits/).waitFor();
    assert.deepEqual(await page.evaluate(k => JSON.parse(localStorage.getItem(k)).state.marks['sled-tangent'], key), marks);
    assert.deepEqual(errors, []);
    console.log(width + 'px: preserved ' + marks.join('/') + ' with no saved line, no invented comparison');
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    await oldMark(browser, 320, undefined, [2, 2]);
    await oldMark(browser, 390, '4', [1, 1]);
    // Both the line and estimate belong to an incompatible draft, not this full-mark receipt.
    await oldMark(browser, 320, JSON.stringify({ slope: 1.5, entry: '1' }), [2, 2], false);
    for (const width of [320, 390]) {
      await Promise.all([true, false].map(line => check(browser, width, line)));
    }
    await Promise.all([
      check(browser, 320, false, '99999999999999', /dashed 11/),
      check(browser, 320, true, '−9999999999999', /two points/),
    ]);
    await Promise.all([
      check(browser, 320, true, '8', /height is a position/),
      check(browser, 320, true, '3', /whole run averages/),
    ]);
    await Promise.all([
      check(browser, 390, true, '−4', /velocity is positive/),
      check(browser, 320, false, '4.000000000001'),
    ]);
  }
  finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
