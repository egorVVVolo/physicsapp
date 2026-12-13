// Run against a local Expo development server as well as a static export:
// React reports leaked native props only in development, where Expo's toast
// then covers Check. The wrapper must remain the single spoken description.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { lessons } from '../../src/content/lessons.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8147');
assert(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const sketches = ['free-body/pole', 'balance/moment-about', 'viscosity/fall-method', 'density-upthrust/ice',
  'momentum/rebound', 'collisions/gliders', 'moments/pedal', 'moments/wheel'];
try {
  for (const key of sketches) {
    const [id, step] = key.split('/');
    const lesson = lessons[id];
    const index = itemsOf(lesson).findIndex(item => item.screen?.id === step);
    assert.ok(index >= 0);
    const page = await browser.newPage({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true });
    const faults = [];
    page.on('pageerror', e => faults.push(e.message));
    page.on('console', m => { if (m.type() === 'error') faults.push(m.text()); });
    try {
      await page.addInitScript(progress => {
        localStorage['progress/v2/' + progress.lessonId] = JSON.stringify(progress);
        localStorage['prefs/v1'] = JSON.stringify({ sound: false, haptics: false, mode: 'system' });
      }, { v: 2, lessonId: id, revision: lesson.progressRevision, state: { ...startState, index }, updatedAt: Date.now() });
      await page.goto(new URL('/lesson/' + id + '?from=home', origin).href);
      const screen = page.getByTestId('lesson-step-' + id + '-' + step);
      await screen.waitFor();
      const drawings = screen.locator('[role="img"][aria-label] svg[aria-hidden="true"]');
      await drawings.first().waitFor({ state: 'attached' });
      for (const element of await drawings.all()) {
        const description = await element.evaluate(el => el.closest('[role="img"]').getAttribute('aria-label'));
        assert.ok(description.trim(), key + ': missing spoken description');
      }
      assert.deepEqual(faults, [], key + ': ' + faults.join('; '));
      console.log('PASS', key);
    } finally { await page.close(); }
  }
} finally { await browser.close(); }
