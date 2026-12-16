// Device read/write errors only in an isolated localhost browser context.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8847');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));

const prefs = 'prefs/v1', profile = 'profile/v1';
const initial = {
  [prefs]: { mode: 'dark', sound: false, haptics: false },
  [profile]: { onboarded: true, exam: '2027-05' },
  'finished/v1': ['average-speed'],
};
const readMessage = 'Couldn’t load your settings.';
const examMessage = 'Couldn’t load your exam session.';
const saveMessage = 'Some settings couldn’t be saved.';

async function run(browser, width, scenario) {
  const page = await browser.newPage({ viewport: { width, height: width === 320 ? 568 : 844 },
    colorScheme: 'light', reducedMotion: width === 320 ? 'reduce' : 'no-preference', isMobile: true, hasTouch: true,
    timezoneId: 'Europe/Nicosia' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(7500);
  const control = (role, name) => page.getByRole(role, { name, exact: true }).filter({ visible: true });
  const button = name => control('button', name);
  const radio = name => control('radio', name);
  const sound = control('switch', 'Sound'), haptics = control('switch', 'Vibration');
  const get = key => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
  const text = label => page.getByText(label, { exact: true }).filter({ visible: true });
  const expectSelection = async (mode, enabled) => {
    await sound.waitFor();
    assert.equal(await sound.getAttribute('aria-checked'), String(enabled));
    assert.equal(await haptics.getAttribute('aria-checked'), String(enabled));
    assert.equal(await radio(mode).getAttribute('aria-checked'), 'true');
  };
  try {
    await page.clock.setFixedTime(new Date('2026-12-11T13:00:00+02:00'));
    await page.addInitScript(({ initial, scenario }) => {
      if (!sessionStorage.getItem('seeded')) {
        for (const [k,v] of Object.entries(initial)) localStorage.setItem(k, JSON.stringify(v));
        if (scenario === 'damaged') localStorage.setItem('prefs/v1', '{');
        sessionStorage.setItem('seeded', '1');
      }
      window.readDenied = scenario === 'prefs' ? 'prefs/v1'
        : scenario === 'profile' || scenario === 'direct' ? 'profile/v1' : null;
      window.writeDenied = scenario === 'write';
      const read = Storage.prototype.getItem, write = Storage.prototype.setItem;
      Storage.prototype.getItem = function(key) {
        if (this === localStorage && key === window.readDenied) throw new DOMException('Unavailable', 'SecurityError');
        return read.call(this, key);
      };
      Storage.prototype.setItem = function(key, value) {
        if (this === localStorage && key === 'prefs/v1' && window.writeDenied) throw new DOMException('Full', 'QuotaExceededError');
        return write.call(this, key, value);
      };
    }, { initial, scenario });
    await page.goto(new URL(scenario === 'direct' ? '/onboarding/exam?from=settings' : '/settings', origin).href);
    if (['prefs', 'profile', 'direct'].includes(scenario)) {
      const issue = text(scenario === 'prefs' ? readMessage : examMessage);
      const fallback = scenario === 'prefs' ? sound : scenario === 'direct' ? radio('Not sure yet') : button('Exam session Not set');
      await issue.or(fallback).first().waitFor();
      assert.equal(await issue.count(), 1, 'a denied read is not an unset preference');
      assert.equal(await fallback.count(), 0, 'no fabricated choice while the device is unavailable');
      await page.evaluate(() => { window.readDenied = null; });
      await button('Try again').tap();
      if (scenario === 'direct') {
        await radio('May–June 2027').waitFor();
        assert.equal(await radio('May–June 2027').getAttribute('aria-checked'), 'true');
        await radio('October 2027').tap();
        await page.evaluate(() => { window.readDenied = 'profile/v1'; });
        await button('Save').tap();
        await text('Couldn’t save your session. Try again.').waitFor();
        await page.evaluate(() => { window.readDenied = null; });
        await button('Back').tap();
      }
      await expectSelection('Dark', false);
      await button('Exam session May–June 2027').waitFor();
      assert.deepEqual(await get(prefs), initial[prefs]);
    } else if (scenario === 'damaged') {
      await expectSelection('System', true);
      assert.equal(await page.evaluate(() => localStorage.getItem('prefs/v1')), '{', 'reading never repairs by writing');
      await sound.tap();
      await page.waitForFunction(() => localStorage.getItem('prefs/v1').includes('"sound":false'));
      assert.deepEqual(await get(prefs), { mode: 'system', sound: false, haptics: true });
    } else {
      await expectSelection('Dark', false);
      await sound.tap();
      await haptics.tap();
      await radio('Light').tap();
      await text(saveMessage).waitFor();
      await button('Back').tap();
      await button('Settings').tap();
      await expectSelection('Light', true);
      assert.equal(await text(saveMessage).count(), 1, 'failed writes must remain retryable after returning');
      assert.deepEqual(await get(prefs), initial[prefs]);
      await page.evaluate(() => { window.writeDenied = false; });
      await button('Try again').tap();
      await text(saveMessage).waitFor({ state: 'hidden' });
      assert.deepEqual(await get(prefs), { mode: 'light', sound: true, haptics: true });
      await page.reload();
      await expectSelection('Light', true);
      assert.equal(await text(saveMessage).count(), 0);
    }
    assert.deepEqual(await get(profile), initial[profile]);
    assert.deepEqual(await get('finished/v1'), initial['finished/v1']);
    assert.deepEqual(errors, []);
    console.log('PASS', width, scenario);
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || process.env.CHROMIUM_PATH });
  const failures = [];
  try {
    for (const width of [320, 390]) for (const scenario of ['prefs', 'profile', 'direct', 'write', 'damaged']) {
      try { await run(browser, width, scenario); }
      catch (error) { console.error(width, scenario, error); failures.push([width, scenario]); }
    }
    assert.deepEqual(failures, []);
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
