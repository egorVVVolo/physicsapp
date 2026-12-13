// Old bookmarks should open the requested view once, not resurrect dismissed screens on refresh.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8847');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));

async function run(browser, width, path) {
  const page = await browser.newPage({ viewport: { width, height: width === 320 ? 568 : 844 },
    colorScheme: width === 320 ? 'dark' : 'light', reducedMotion: width === 320 ? 'reduce' : 'no-preference',
    isMobile: true, hasTouch: true });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(7500);
  const button = name => page.getByRole('button', { name, exact: typeof name === 'string' });
  const heading = name => page.getByRole('heading', { name, exact: true });
  const history = '["average-speed"]';
  try {
    await page.addInitScript(saved => {
      if (!sessionStorage.getItem('return-seed')) {
        localStorage.setItem('finished/v1', saved);
        sessionStorage.setItem('return-seed', '1');
      }
    }, history);
    await page.goto(new URL(path, origin).href);
    await button('Skip the opening animation').waitFor({ state: 'hidden' });
    if (path === '/welcome') {
      await button('Start').tap();
      await page.getByRole('radio', { name: 'Not sure yet' }).tap();
      await button('Continue').tap();
      await heading('Distance, displacement and direction').or(button('Cart B')).first().waitFor();
      assert.equal(new URL(page.url()).pathname, '/', 'a returning learner should not be sent back to lesson one');
      await heading('Distance, displacement and direction').waitFor();
    } else if (path === '/' || path === '/me') {
      const streak = button(/^Study streak:/);
      await streak.focus();
      await page.keyboard.press('Enter');
      await button('Got it').waitFor();
      const dialog = page.getByRole('dialog', { name: '0-day streak' });
      assert.equal(await dialog.count(), 1, 'the sheet must have an accessible name');
      const focused = () => button('Got it').evaluate(node => document.activeElement === node);
      assert.equal(await focused(), true, 'initial focus is visible, not the backdrop');
      for (const key of ['Tab', 'Shift+Tab']) {
        await page.keyboard.press(key);
        assert.equal(await focused(), true);
      }
      await page.keyboard.press('Escape');
      await dialog.waitFor({ state: 'hidden' });
      assert.equal(await streak.evaluate(node => document.activeElement === node), true);
      await streak.tap();
      await button('Got it').tap();
      await dialog.waitFor({ state: 'hidden' });
    } else {
      if (path.includes('week')) {
        await button('Got it').tap();
      } else {
        await heading('Motion').waitFor();
        if (path.includes('lessons')) await button('Back to lesson results').tap();
        await button('Close level').tap();
      }
      await button('Settings').waitFor();
      await button('Got it').waitFor({ state: 'hidden' });
      // Expo commits the URL after the close render, especially with reduce motion.
      await page.waitForURL(url => url.pathname === '/me' && !url.searchParams.has('mode') && !url.searchParams.has('level'));
      await page.reload();
      await page.getByTestId('me-topic-label-materials').waitFor();
      assert.equal(await button('Got it').count(), 0, 'the dismissed week must not reopen');
      assert.equal(await heading('Me').count(), 1, 'the dismissed level must not reopen');
      assert.equal(new URL(page.url()).search, '');
    }
    assert.equal(await page.evaluate(() => localStorage.getItem('finished/v1')), history);
    assert.deepEqual(errors, []);
    console.log('PASS', width, path);
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || process.env.CHROMIUM_PATH });
  const failed = [];
  try {
    for (const width of [320, 390]) for (const path of ['/welcome', '/me-detail?section=week',
        '/me-detail?section=record&level=motion', '/me-detail?section=lessons&level=motion', '/me', '/']) {
      try { await run(browser, width, path); }
      catch (err) { console.error(width, path, err); failed.push([width, path]); }
    }
    assert.deepEqual(failed, []);
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
