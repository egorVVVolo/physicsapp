// Test the published web routes, not only the in-app Contents button. No real saves.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { readyRefs } = require('../../src/session/progress.ts');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8833');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));

async function run(browser, width, height, colorScheme) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true, colorScheme, reducedMotion: 'reduce' });
  page.setDefaultTimeout(4500);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const btn = name => page.getByRole('button', { name, exact: typeof name === 'string' }).filter({ visible: true });
  const line = text => page.getByText(text, { exact: true }).filter({ visible: true }).last();
  const go = path => page.goto(new URL(path, origin).href);
  const done = readyRefs.slice(0, 7).map(({ r }) => r.id);
  try {
    await go('/revise');
    await btn('Notebook').waitFor();
    await page.evaluate(ids => localStorage.setItem('finished/v1', JSON.stringify(ids)), done);
    await go('/notebook?card=average-speed');
    await line('Page 1 of 8').waitFor();
    await btn('Next page').tap();
    await line('Page 2 of 8').waitFor();
    await btn('Contents').tap();
    await btn('Average speed').tap();
    await line('Page 1 of 8').waitFor();
    await btn(/Average speed =/).tap();
    await btn('Replay Average speed').waitFor();
    await btn('Next page').tap();
    await line('Page 2 of 8').waitFor();
    assert.equal(await btn(/^Replay/).count(), 0, 'next card starts on the formula side');
    await page.reload();
    await line('Page 2 of 8').waitFor();
    await btn('Contents').tap();
    await btn('Reading a position graph').tap();
    await line('Page 3 of 8').waitFor();
    await btn('Contents').tap();
    await page.getByRole('heading', { name: 'Contents' }).waitFor();
    await btn('Back').tap();
    await line('Page 3 of 8').waitFor();
    await go('/notebook-index');
    await btn('Next page').tap();
    if (width === 320) await btn('Next page').tap();
    await btn('Free fall and measuring g').tap();
    await line('Page 7 of 8').waitFor();
    await btn('Next page').tap();
    await line('Your next card').waitFor();
    await btn('Previous page').tap();
    await line('Page 7 of 8').waitFor();
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('finished/v1'))), done);
    await page.evaluate(() => localStorage.removeItem('finished/v1'));
    await go('/notebook-index');
    await line('Finish a lesson to save its formula card here.').waitFor();
    await btn('Go to Learn').tap();
    await page.waitForURL(u => u.pathname === '/learn');
    assert.deepEqual(errors, [], 'no export hydration or rendering failure');
    console.log('PASS', width, colorScheme, 'same card, page reload, Contents Back, locked and empty notebook, direct links');
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined });
  try {
    await run(browser, 320, 568, 'dark');
    await run(browser, 390, 844, 'light');
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
