// Run against a local Expo export using disposable storage, never the owner's progress.
const assert = require('node:assert/strict');
const { mkdir } = require('node:fs/promises');
const { join } = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8517');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
  const captures = process.env.SETTINGS_RESET_SCREENSHOTS;
  try {
    if (captures) await mkdir(captures, { recursive: true });
    for (const [width, height, colorScheme, reducedMotion] of [[320, 568, 'dark', 'reduce'], [390, 844, 'light', 'no-preference']]) {
      const page = await browser.newPage({ viewport: { width, height }, colorScheme, reducedMotion, hasTouch: true });
      page.setDefaultTimeout(4500);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.addInitScript(() => {
        if (sessionStorage.settingsResetFixture) return;
        sessionStorage.settingsResetFixture = '1';
        localStorage.setItem('prefs/v1', JSON.stringify({ mode: 'system', sound: false, haptics: false }));
        localStorage.setItem('finished/v1', '["average-speed"]');
      });
      const button = name => page.getByRole('button', { name, exact: typeof name === 'string' });
      const key = name => page.keyboard.press(name);
      const retained = () => page.evaluate(() => localStorage.getItem('finished/v1'));
      const focused = locator => locator.evaluate(el => el === document.activeElement);
      const awaitFocus = locator => locator.and(page.locator(':focus')).waitFor();

      await page.goto(new URL('/me', origin).href);
      await button('Skip the opening animation').waitFor({ state: 'hidden', timeout: 12000 });
      await button('Settings').tap();
      const trigger = button(/^Reset progress/);
      await trigger.waitFor();
      const dialog = page.getByRole('dialog', { name: 'Reset progress?', exact: true });
      const keep = dialog.getByRole('button', { name: 'Keep progress', exact: true });
      const reset = dialog.getByRole('button', { name: 'Reset', exact: true });
      await trigger.scrollIntoViewIfNeeded();
      await trigger.focus();
      await key('Enter');
      await dialog.waitFor();
      assert.equal(await dialog.getByRole('button').count(), 2, 'The scrim is not a second accessible Keep button');
      assert.match(await dialog.ariaSnapshot(), /clears lesson progress.+can’t be undone/i);
      await awaitFocus(keep);
      await key('Tab');
      assert.ok(await focused(reset));
      await key('Tab');
      assert.ok(await focused(keep));
      await key('Shift+Tab');
      assert.ok(await focused(reset));
      // Even programmatic focus cannot reach the settings background.
      await page.locator('[role="switch"][aria-label="Sound"]').evaluate(el => el.focus());
      assert.ok(await focused(reset), 'Modal keeps background controls inert');
      await key('Escape');
      await dialog.waitFor({ state: 'hidden' });
      await awaitFocus(trigger);
      assert.equal(await retained(), '["average-speed"]', 'Escape must not reset');

      await trigger.tap();
      await dialog.waitFor();
      await keep.tap();
      await dialog.waitFor({ state: 'hidden' });
      await awaitFocus(trigger);
      assert.equal(await retained(), '["average-speed"]');

      await trigger.tap();
      await dialog.waitFor();
      // Tap the scrim as a pointer option. Keyboard users only get Keep / Reset.
      await page.touchscreen.tap(Math.round(width / 2), 80);
      await dialog.waitFor({ state: 'hidden' });
      await awaitFocus(trigger);
      assert.equal(await retained(), '["average-speed"]');

      if (width === 320) {
        await page.addStyleTag({ content: 'dialog [dir=auto] { font-size: 30px !important; line-height: 39px !important; }' });
      }
      await trigger.tap();
      await dialog.waitFor();
      await page.waitForFunction(() => Array.from(document.querySelectorAll('dialog [role="button"]')).every(el => {
        const r = el.getBoundingClientRect();
        return r.height >= 44 && r.bottom <= innerHeight - 8;
      }));
      for (const action of [keep, reset]) {
        const r = await action.boundingBox();
        assert.ok(r && r.x >= 0 && r.y >= 0 && r.width >= 44 && r.height >= 44 && r.y + r.height <= height + 1,
          'Action fits at expanded copy: ' + JSON.stringify(r));
      }
      if (captures) await page.screenshot({ path: join(captures, `reset-${width}.png`) });
      await reset.tap();
      await dialog.waitFor({ state: 'hidden' });
      await page.getByText('Progress reset.', { exact: true }).waitFor();
      await awaitFocus(trigger);
      assert.equal(await retained(), null);
      assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('prefs/v1')).sound), false, 'Settings survive reset');
      await button(/^Exam session/).tap();
      await page.getByRole('heading', { name: 'Choose your Unit 1 exam session', exact: true }).waitFor();
      assert.equal(await page.getByText(/we count the days/i).count(), 0);
      if (captures) await page.screenshot({ path: join(captures, `exam-session-${width}.png`) });
      const firstSession = page.getByRole('radio').first();
      const sessionName = (await firstSession.innerText()).trim();
      await firstSession.tap();
      await button('Save').tap();
      await page.waitForURL(/\/settings$/);
      await button('Exam session ' + sessionName).waitFor();
      assert.match(await page.evaluate(() => JSON.parse(localStorage.getItem('profile/v1')).exam), /^\d{4}-\d{2}$/);
      await button('Exam session ' + sessionName).tap();
      await page.getByRole('radio', { name: 'Not sure yet', exact: true }).tap();
      await button('Save').tap();
      await button('Exam session Not set').waitFor();
      assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('profile/v1')).exam), null);
      assert.deepEqual(errors, []);
      console.log(`PASS ${width}×${height} ${colorScheme}: modal name, initial/trapped/restored focus, escape, both safe dismissals, enlarged text, explicit reset, exam session round trip.`);
      await page.close();
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
