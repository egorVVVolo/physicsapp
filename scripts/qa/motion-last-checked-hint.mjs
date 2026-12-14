// A draft is not another attempt. Reproduce in a disposable local browser only.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { lessons } from '../../src/content/lessons.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';
import { writeResponseDraft } from '../../src/session/response-draft.ts';

const origin = new URL(process.argv[2] || 'http://127.0.0.1:8648');
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(origin.hostname));
const lesson = lessons['another-seat'];
const key = 'progress/v2/' + lesson.id;
const index = itemsOf(lesson).findIndex(i => i.kind === 'screen' && i.screen.id === 'base' && i.phase === 'story');
assert.ok(index >= 0);
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const failures = [];

try {
  for (const [width, height, colorScheme] of [[320, 568, 'dark'], [390, 844, 'light']]) {
    for (const [first, edit, initialCue, forbidden, outcome] of [
      ['7 m/s', '−2 m/s', /opposite signs/i, /view from the deck/i, 'revealed'],
      ['3 m', '3 m/s', /Use the requested unit/i, /Use the requested unit/i, 'assisted'],
    ]) {
      const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true, colorScheme, reducedMotion: 'reduce' });
      page.setDefaultTimeout(7500);
      page.on('pageerror', e => failures.push(e.message));
      const field = page.getByRole('textbox', { name: 'Value and unit' });
      const btn = name => page.getByRole('button', { name, exact: true });
      const panel = page.getByTestId('answer-feedback-panel');
      const state = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)).state, key);
      const settled = () => page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      });
      async function inspectDraft(stage) {
        await field.waitFor();
        await settled();
        assert.equal(await field.inputValue(), edit);
        assert.equal(await btn('Why?').count(), 0, 'No solution while an attempt is still open');
        const saved = await state();
        assert.deepEqual(saved.wrong.base, [first], 'Edits do not count as attempts');
        assert.equal(saved.outcomes.base, undefined);
        assert.equal(await panel.isVisible(), false, `${width} ${stage}: a revised draft is not a wrong answer`);
        assert.equal(await page.getByText(forbidden).count(), 0, 'No diagnostic for an unsubmitted revision');
      }
      try {
        await page.addInitScript(({ key, progress }) => {
          if (sessionStorage.seeded) return;
          sessionStorage.seeded = '1';
          localStorage.setItem(key, JSON.stringify(progress));
        }, { key, progress: { v: 2, lessonId: lesson.id, revision: lesson.progressRevision,
          updatedAt: Date.now(), state: { ...startState, index } } });
        await page.goto(new URL('/lesson/another-seat', origin).href);
        await field.waitFor();
        await settled();
        assert.ok(await btn('Check answer').isDisabled());
        for (const invalid of ['m/s', '−', '1e500 m/s', '2 + 5', '7.3.4']) {
          await field.fill(invalid);
          await settled();
          assert.ok(await btn('Check answer').isDisabled(), invalid);
          assert.equal(await panel.count(), 0);
          assert.equal((await state()).wrong.base, undefined);
        }
        await field.fill(first);
        await btn('Check answer').tap();
        await panel.getByText(initialCue).first().waitFor();
        await page.waitForTimeout(350);
        assert.ok(await btn('Check again').isDisabled(), 'unchanged answer must not spend the second try');
        await field.fill(first.replace(' ', '.0 '));
        await settled();
        assert.ok(await btn('Check again').isDisabled(), 'rewriting the same quantity is not a new try');
        await field.fill('m/s');
        await settled();
        assert.ok(await btn('Check again').isDisabled());
        assert.equal(await panel.count(), 0);
        await field.fill(edit);
        await page.waitForFunction(({ k, draft }) => JSON.parse(localStorage.getItem(k)).state.picks.base === draft,
          { k: key, draft: writeResponseDraft(edit, false) });
        await inspectDraft('live');
        await page.reload();
        await inspectDraft('reloaded');
        await btn('Check again').tap();
        await btn('Why?').waitFor();
        assert.equal(await field.isEditable(), false);
        if (outcome === 'revealed') await panel.getByText(/view from the deck/i).first().waitFor();
        const saved = await state();
        assert.equal(saved.outcomes.base, outcome);
        assert.deepEqual(saved.wrong.base, outcome === 'revealed' ? [first, edit] : [first]);
      } finally {
        await page.close();
      }
    }
  }
  assert.deepEqual(failures, []);
  console.log('PASS: 4 checked-hint and reload journeys, with assisted and revealed outcomes preserved.');
} finally {
  await browser.close();
}
