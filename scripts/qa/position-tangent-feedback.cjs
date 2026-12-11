// Run against an isolated, local web export using Playwright's browser, not the learner's profile.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = new URL(process.argv[2] || 'http://127.0.0.1:8240');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(base.hostname));
const key = 'progress/v2/position-graph';

async function check(browser, width, correct) {
  const context = await browser.newContext({ viewport: { width, height: width === 320 ? 568 : 844 },
    reducedMotion: width === 320 ? 'reduce' : 'no-preference', colorScheme: width === 320 ? 'dark' : 'light' });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(7500);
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
    const triangle = graph.locator('[stroke-dasharray="4 4"]');
    const comparison = graph.locator('[stroke-dasharray="5 5"]');
    assert.equal(await triangle.count(), 0);
    assert.equal(await comparison.count(), 0);
    assert.equal(await btn('Why?').count(), 0);
    assert.equal(await page.locator('[aria-label*="the solid tangent reaches 16 metres" i]').count(), 0);
    assert.equal(await btn('Check answer').isDisabled(), true);

    if (correct) {
      await page.locator('[aria-label="Turn the line"]').focus();
      for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowUp');
    }
    await page.getByRole('textbox', { name: /^Velocity at 4 seconds/ }).fill('4');
    await btn('Check answer').focus();
    await page.keyboard.press('Enter');
    const mark = page.getByRole('heading', { name: correct ? 'Correct' : 'Partly correct', exact: true });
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
    await page.getByText('Your answer: 4 m/s', { exact: true }).waitFor();
    await triangle.waitFor();
    assert.equal(await comparison.count(), correct ? 0 : 1);
    const audio = page.locator(correct
      ? '[aria-label*="solid tangent passes through 0 metres at 2 seconds and 16 metres at 6 seconds"]'
      : '[aria-label*="your dashed line reaches 11 metres and the solid tangent reaches 16 metres"]');
    await audio.waitFor();
    assert.equal(await page.getByText(/Use the points on the straight line/).count(), 0);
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
    if (process.env.SHOTS) await page.screenshot({ path: `/tmp/physicsapp-kent-tangent-${width}-${correct ? 'full' : 'partial'}.png` });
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
    assert.equal(await comparison.count(), correct ? 0 : 1);
    assert.deepEqual(await page.evaluate(key => JSON.parse(localStorage.getItem(key)).state.marks['sled-tangent'], key),
      [correct ? 2 : 1, 2]);
    await btn('Continue').click();
    await page.getByText(/^Which position graph fits/).waitFor();
    console.log(`${width}px ${correct ? 'full' : 'partial'}: ${Math.round(fractionVisible * 100)}% of graph visible; keyboard, method, reload, Continue`);
  } finally { await context.close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try { await Promise.all([320, 390].flatMap(width => [true, false].map(correct => check(browser, width, correct)))); }
  finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
