// An exam session is a month, not an official exam date. All storage is disposable.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8847');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));

async function run(browser, width, height, colorScheme) {
  const page = await browser.newPage({ viewport: { width, height }, colorScheme,
    hasTouch: true, isMobile: true, reducedMotion: width === 320 ? 'reduce' : 'no-preference', timezoneId: 'Europe/Nicosia' });
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const item = (role, name) => page.getByRole(role, { name, exact: typeof name === 'string' }).filter({ visible: true });
  const button = name => item('button', name);
  const radio = name => item('radio', name);
  const target = button(/^Exam session:/);
  const profile = () => page.evaluate(() => JSON.parse(localStorage.getItem('profile/v1')));
  const fit = async () => {
    const labels = page.getByTestId('me-topic-label-materials');
    await labels.waitFor();
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.getByTestId('me-overflow-scroll').count(), 0, 'standard text still fits');
    const [last, tab, hit] = await Promise.all([labels.boundingBox(), item('tab', 'Me').boundingBox(), target.boundingBox()]);
    assert.ok(last && tab && last.y + last.height <= tab.y + 1, 'Materials above the tab bar');
    assert.ok(hit && hit.height >= 44 && hit.x >= 0 && hit.x + hit.width <= width + 1, 'session target fits');
  };
  try {
    await page.clock.setFixedTime(new Date('2026-12-30T23:59:58+02:00'));
    await page.addInitScript(() => {
      if (!sessionStorage.getItem('exam-fixture')) {
        localStorage.setItem('profile/v1', JSON.stringify({ onboarded: true, exam: '2027-01' }));
        localStorage.setItem('finished/v1', '["average-speed"]');
        sessionStorage.setItem('exam-fixture', '1');
      }
    });
    await page.goto(new URL('/me', origin).href);
    await page.getByTestId('me-topic-label-materials').waitFor();
    assert.equal(await target.count(), 1, 'the selected exam session is visible on Me');
    await target.getByText('January starts in 2 days', { exact: true }).waitFor();
    await fit();
    await button('Skip the opening animation').waitFor({ state: 'hidden' });
    if (process.env.ME_SHOTS) await page.screenshot({path: process.env.ME_SHOTS + '/me-target-' + width + '.png'});
    await page.clock.setFixedTime(new Date('2026-12-31T00:00:01+02:00'));
    await target.getByText('January starts tomorrow', { exact: true }).waitFor();
    await target.tap();
    assert.equal(await radio('January 2027').getAttribute('aria-checked'), 'true');
    await radio('May–June 2027').tap();
    await button('Back').tap();
    await target.getByText('January starts tomorrow', { exact: true }).waitFor();
    await target.tap();
    await radio('May–June 2027').tap();
    // Model a slow device on the first read AFTER the editor has saved. The
    // old month must not reappear as an active button during that read.
    await page.evaluate(() => {
      const read = Storage.prototype.getItem;
      Storage.prototype.getItem = function(key) {
        const value = read.call(this, key);
        if (this === localStorage && key === 'profile/v1' && JSON.parse(value)?.exam === '2027-05') {
          Storage.prototype.getItem = read;
          return new Promise(resolve => { window.releaseExamRead = () => resolve(value); });
        }
        return value;
      };
    });
    await button('Save').tap();
    await page.waitForFunction(() => !!window.releaseExamRead);
    await button('Settings').waitFor();
    assert.equal(await button(/^Exam session: January/).count(), 0, 'not actionable while returning to Me');
    await page.evaluate(() => window.releaseExamRead());
    await target.getByText('Exam session: May–June 2027', { exact: true }).waitFor();
    assert.deepEqual(await profile(), { onboarded: true, exam: '2027-05' });
    await fit();
    await page.reload();
    await target.getByText('Exam session: May–June 2027', { exact: true }).waitFor();
    await target.tap();
    await radio('Not sure yet').tap();
    await button('Save').tap();
    await page.getByText('Choose a topic to see your lesson results.', { exact: true }).waitFor();
    assert.equal(await target.count(), 0);
    assert.deepEqual(await profile(), { onboarded: true, exam: null });
    assert.equal(await page.evaluate(() => localStorage.getItem('finished/v1')), '["average-speed"]');
    assert.deepEqual(errors, []);
    console.log('PASS', width, colorScheme, 'exam month, rollover, cancel, save, reload, remove');
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || process.env.CHROMIUM_PATH });
  try {
    await run(browser, 320, 568, 'dark');
    await run(browser, 390, 844, 'light');
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
