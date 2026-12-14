import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { lessons } from '../../src/content/lessons.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8570');
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(origin.hostname));
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const lesson = lessons['average-speed'];
const key = 'photo-speed-si';
const steps = itemsOf(lesson);
const index = steps.findIndex(i => i.screen?.id === key);
assert.ok(index > 0 && steps[index + 2]);
try {
  for (const [width, height] of [[320, 568], [390, 844]]) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce', hasTouch: true });
    await page.addInitScript(saved => {
      if (sessionStorage.getItem('one-advance-seed')) return;
      sessionStorage.setItem('one-advance-seed', 'yes');
      localStorage['prefs/v1'] = JSON.stringify({ mode: 'system', sound: false, haptics: false });
      localStorage['progress/v2/' + saved.lessonId] = JSON.stringify(saved);
    }, { v: 2, lessonId: lesson.id, revision: lesson.progressRevision,
         state: { ...startState, index }, updatedAt: 12345 });
    await page.goto(new URL('/lesson/' + lesson.id, origin).href);
    const field = page.getByRole('textbox', { name: 'Value and unit', exact: true });
    await page.getByTestId('phone-lesson-frame').waitFor();
    for (let i = 0; i < 10 && !await field.isVisible(); i++) {
      await page.getByTestId('phone-page-next').getByRole('button').click();
    }
    await field.fill('1.2 m/s');
    await page.getByRole('button', { name: 'Check answer', exact: true }).click();
    const panel = page.getByTestId('answer-feedback-panel');
    await panel.getByRole('heading', { name: 'Correct · 1/1', exact: true }).waitFor();
    const go = panel.getByRole('button', { name: 'Continue', exact: true });
    await go.click({ trial: true }); // Wait past the newly revealed verdict's tap-through lock.
    // Deliver both activations in one browser turn, before React swaps out
    // this question. The second activation belongs to the old button.
    await go.evaluate(el => { el.click(); el.click(); });
    const read = () => page.evaluate(id => JSON.parse(localStorage['progress/v2/' + id]).state, lesson.id);
    await page.waitForFunction(([id, n]) => JSON.parse(localStorage['progress/v2/' + id]).state.index > n, [lesson.id, index]);
    const progress = await read();
    assert.equal(progress.index, index + 1, 'duplicate Continue skipped a lesson checkpoint at ' + width);
    assert.deepEqual(progress.marks[key], [1, 1]);
    assert.deepEqual(Object.keys(progress.outcomes), [key]);
    await page.close();
  }
} finally {
  await browser.close();
}
console.log('PASS rapid Continue advances one checkpoint and records one mark on both phone sizes');
