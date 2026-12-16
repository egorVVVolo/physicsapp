// Settings, forgotten sessions and writing to unavailable storage. Never run on a live origin.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8833');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));

async function run(browser, width, height, colorScheme) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true, colorScheme,
    reducedMotion: 'reduce', timezoneId: 'Europe/Nicosia' });
  page.setDefaultTimeout(5200);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const el = (role, name) => page.getByRole(role, { name, exact: typeof name === 'string' }).filter({ visible: true });
  const button = name => el('button', name);
  const radio = name => el('radio', name);
  const go = path => page.goto(new URL(path, origin).href);
  const saved = key => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
  const old = { exam: '2025-01', onboarded: true };
  await page.addInitScript(previous => {
    if (!sessionStorage.getItem('prefs-fixture')) {
      localStorage.setItem('profile/v1', JSON.stringify(previous));
      localStorage.setItem('finished/v1', JSON.stringify(['average-speed']));
      sessionStorage.setItem('prefs-fixture', '1');
    }
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key, value) {
      if (this === localStorage && key === window.blockSetting) throw new DOMException('Unavailable', 'QuotaExceededError');
      return write.call(this, key, value);
    };
  }, old);
  try {
    await page.clock.setFixedTime(new Date('2026-12-11T13:00:00+02:00'));
    await go('/onboarding/exam?from=settings');
    await radio('January 2027').waitFor();
    await page.getByText('Your saved session has started. Pick a new one or choose Not sure yet.', { exact: true }).waitFor();
    assert.equal(await page.getByRole('radio', { checked: true }).count(), 0);
    assert.ok(await button('Save').isDisabled(), 'a hidden past session cannot be saved');
    await radio('October 2027').tap();
    await button('Back').tap();
    await page.waitForURL(/\/settings$/);
    assert.deepEqual(await saved('profile/v1'), old, 'Back is a cancellation');

    await el('switch', 'Sound').waitFor();
    // Dispatch adjacent controls in a single event loop turn to exercise native-style overlapping writes.
    await page.evaluate(() => {
      for (const sw of document.querySelectorAll('[role=switch]')) sw.click();
      Array.from(document.querySelectorAll('[role=radio]')).find(el => el.innerText === 'Light').click();
    });
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('prefs/v1'))?.mode === 'light');
    assert.deepEqual(await saved('prefs/v1'), { mode: 'light', sound: false, haptics: false });
    await page.reload();
    await el('switch', 'Sound').waitFor();
    for (const label of ['Sound','Vibration']) {
      const row = el('switch', label);
      assert.equal(await row.getAttribute('aria-checked'), 'false');
      await row.focus(); await page.keyboard.press('Space');
      assert.equal(await row.getAttribute('aria-checked'), 'true');
    }
    await radio('Light').focus(); await page.keyboard.press('ArrowRight');
    assert.equal(await radio('Dark').getAttribute('aria-checked'), 'true');
    await page.keyboard.press('ArrowLeft');
    assert.equal(await radio('Light').getAttribute('aria-checked'), 'true');
    await radio('Dark').focus(); await page.keyboard.press('Space');
    assert.equal(await radio('Dark').getAttribute('aria-checked'), 'true');
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('prefs/v1'))?.mode === 'dark');
    assert.deepEqual(await saved('prefs/v1'), { mode: 'dark', sound: true, haptics: true });
    await page.evaluate(() => { window.blockSetting = 'prefs/v1'; });
    await el('switch', 'Sound').tap();
    await page.getByText('Some settings couldn’t be saved.', { exact: true }).waitFor();
    assert.equal((await saved('prefs/v1')).sound, true);
    await page.evaluate(() => { window.blockSetting = null; });
    await button('Try again').tap();
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('prefs/v1'))?.sound === false);

    await button(/^Exam session/).tap();
    await radio('May–June 2027').focus(); await page.keyboard.press('Space');
    assert.equal(await radio('May–June 2027').getAttribute('aria-checked'), 'true');
    const box = await button('Save').boundingBox();
    assert.ok(box && box.y + box.height <= height, 'Save fits');
    assert.deepEqual(await page.evaluate(() => Array.from(document.querySelectorAll('div'))
      .filter(el => !el.closest('[aria-hidden=true]') && el.clientHeight && el.scrollHeight > el.clientHeight + 2 &&
        /scroll|auto/.test(getComputedStyle(el).overflowY)).map(el => el.scrollHeight - el.clientHeight)), [], 'session options fit without scrolling');
    await page.evaluate(() => { window.blockSetting = 'profile/v1'; });
    await button('Save').tap();
    await page.getByText('Couldn’t save your session. Try again.', { exact: true }).waitFor();
    assert.deepEqual(await saved('profile/v1'), old);
    assert.equal(await radio('May–June 2027').getAttribute('aria-checked'), 'true');
    await page.evaluate(() => { window.blockSetting = null; });
    await button('Save').tap();
    await button('Exam session May–June 2027').waitFor();
    assert.deepEqual(await saved('profile/v1'), { exam: '2027-05', onboarded: true });
    await button(/^Exam session/).tap();
    await radio('Not sure yet').tap();
    await button('Save').tap();
    await button('Exam session Not set').tap();
    await radio('Not sure yet').waitFor();
    assert.equal(await radio('Not sure yet').getAttribute('aria-checked'), 'true');
    await button('Back').tap();
    await page.waitForURL(/\/settings$/);
    assert.deepEqual(await saved('finished/v1'), ['average-speed']);
    assert.deepEqual(errors, [], 'no export hydration or rendering failure');
    console.log('PASS', width, colorScheme, 'stale exam, Back, fast preferences, keyboard, failed writes, retry and reload');
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined });
  try {
    await run(browser, 320, 568, 'dark');
    await run(browser, 390, 844, 'light');
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
