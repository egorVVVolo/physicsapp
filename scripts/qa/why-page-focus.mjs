// A learner should be able to page a multipart Why? review without losing keyboard focus.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { lessons } from '../../src/content/lessons.ts';
import { learnerScreen } from '../../src/content/learner-screen.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';

const origin = new URL(process.argv[2]);
assert(['127.0.0.1', 'localhost', '[::1]'].includes(origin.hostname));
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const id = 'work', sid = 'mover', lesson = lessons[id], items = itemsOf(lesson);
const index = items.findIndex(x => x.screen?.id === sid);
assert(index >= 0);
const screen = learnerScreen(id, items[index].screen);
const correct = screen.options.find(o => o.correct);
assert(correct);
try {
  for (const [width, height, colorScheme, reducedMotion] of
    [[320, 568, 'dark', 'reduce'], [375, 667, 'light', 'no-preference'], [390, 844, 'light', 'no-preference']]) {
    const page = await browser.newPage({ viewport: { width, height }, colorScheme, reducedMotion, hasTouch: true });
    try {
      page.setDefaultTimeout(7500);
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.addInitScript(({ id, sid, revision, state }) => {
        localStorage.setItem('prefs/v1', JSON.stringify({ mode: 'system', sound: false, haptics: false }));
        localStorage.setItem('progress/v2/' + id, JSON.stringify({
          v: 2, lessonId: id, revision, updatedAt: Date.now(),
          state: { ...state, outcomes: { [sid]: 'independent' } },
        }));
      }, { id, sid, revision: lesson.progressRevision, state: { ...startState, index } });
      await page.goto(new URL('/lesson/work?from=learn', origin).href);
      const why = page.getByRole('button', { name: 'Why?', exact: true });
      await why.focus();
      await why.press('Enter');
      const dialog = page.getByRole('dialog', { name: 'Why?', exact: true });
      if (height <= 680) {
        await dialog.getByText('Explanation · 1 of 2').waitFor();
        const next = dialog.getByRole('button', { name: 'Next part', exact: true });
        await next.focus();
        await next.press('Enter');
        await dialog.getByText('Explanation · 2 of 2').waitFor();
        const back = dialog.getByRole('button', { name: 'Back', exact: true });
        await back.focus();
        await back.press('Enter');
        await dialog.getByText('Explanation · 1 of 2').waitFor();
        assert.equal(await next.evaluate(el => document.activeElement === el), true, 'Back on page 2 should leave focus on Next part, not the document');
      } else {
        await dialog.getByText('Answer explanation', { exact: true }).waitFor();
      }
      await page.keyboard.press('Escape');
      await dialog.waitFor({ state: 'hidden' });
      assert.equal(await why.evaluate(el => document.activeElement === el), true, 'Escape should restore the Why? invoker');
      assert.deepEqual(errors, []);
      console.log('PASS Why? multipart keyboard focus', width, height);
    } finally { await page.close(); }
  }
} finally { await browser.close(); }
