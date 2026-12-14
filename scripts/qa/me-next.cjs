// Disposable local Expo profile. The app creates and resumes the practice set.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { FRESH_KEY } = require('../../src/practice/fresh-state.ts');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8584');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));

async function run(browser, width, height, colorScheme, reducedMotion) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true, colorScheme, reducedMotion });
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const active = page.locator(':not([inert], [inert] *)');
  const byId = id => page.getByTestId(id).and(active);
  const button = name => page.getByRole('button', { name, exact: true }).and(active);
  const read = key => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
  const next = byId('me-next');
  const results = page.getByRole('heading', { name: 'Lesson results', exact: true }).and(active);
  const attempt = page.getByText('Last completed attempt', { exact: true }).and(active);
  const runKey = 'runs/v1/distance-direction';
  const receipts = [{ at: Date.now() - 60000, ms: 46000, prediction: null, wrong: {}, feel: null,
    outcomes: { 'yard-distance': 'independent', 'yard-velocity': 'independent', 'vector-pair': 'revealed' },
    marks: { 'yard-distance': [1, 1], 'yard-velocity': [1, 1], 'vector-pair': [0, 1] } }];
  async function checkAction(expected) {
    await next.waitFor();
    await page.evaluate(() => document.fonts.ready.then(() => new Promise(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())))));
    assert.match(await next.innerText(), expected);
    const box = await next.boundingBox();
    const nav = await page.getByRole('tab', { name: 'Me', exact: true }).and(active).boundingBox();
    assert.ok(box.height >= 44 && box.y + box.height <= nav.y + 1, JSON.stringify({ box, nav }));
    assert.ok(await byId('me-results').evaluate(el =>
      el.scrollHeight <= el.clientHeight + 2 && el.scrollWidth <= el.clientWidth + 2), 'No scrolling at default text size');
  }
  try {
    await page.addInitScript(seed => {
      if (sessionStorage.getItem('me-next-seed')) return;
      sessionStorage.setItem('me-next-seed', '1');
      for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, JSON.stringify(v));
    }, { 'finished/v1': ['average-speed', 'distance-direction'], [runKey]: receipts });
    await page.goto(new URL('/me', origin).href);
    await button('Settings').waitFor();
    await button('Skip the opening animation').waitFor({ state: 'hidden', timeout: 12000 });
    await byId('me-topic-label-motion').tap();
    await results.waitFor();
    await checkAction(/^Try 3 new questions|^Practise displacement/);
    const summaryURL = page.url();
    await next.tap();
    await page.waitForURL(/sessionId=/);
    const fresh = await read(FRESH_KEY);
    assert.equal(fresh.active.skillId, 'displacement');
    await button('Finish now').waitFor();
    if (width === 390) await page.goBack();
    else await button('Back').tap();
    await results.waitFor();
    await checkAction(/^Continue practice/);
    assert.equal(page.url(), summaryURL);

    // Expo's stack Back must leave the local topic history intact.
    await byId('me-result-distance-direction').tap();
    await attempt.waitFor();
    const detailURL = page.url();
    await page.goBack();
    await results.waitFor();
    await page.waitForFunction(() => document.activeElement?.getAttribute('data-testid') === 'me-result-distance-direction');
    await page.goForward();
    await attempt.waitFor();
    await checkAction(/^Continue practice/);
    await next.tap();
    await page.waitForURL(url => url.searchParams.get('sessionId') === fresh.active.sessionId);
    await button('Back').tap();
    await attempt.waitFor();
    await checkAction(/^Continue practice/);
    assert.equal(page.url(), detailURL);
    await page.reload();
    await attempt.waitFor();
    await checkAction(/^Continue practice/);
    assert.deepEqual(await read(FRESH_KEY), fresh, 'No duplicate set or consumed questions');
    assert.deepEqual(await read(runKey), receipts, 'Practice navigation did not rewrite marks');
    assert.deepEqual(errors, []);
    console.log('PASS', width, 'Me: new set, resume, local Back/Forward, stacked Back, reload, unchanged marks');
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || process.env.CHROMIUM_PATH });
  try {
    await run(browser, 320, 568, 'dark', 'reduce');
    await run(browser, 390, 844, 'light', 'no-preference');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
