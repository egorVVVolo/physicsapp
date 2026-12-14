// A student's real Check can be followed by a second physical tap on the
// replacement action. Exercise short and tall phone reviews in local Chromium.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { lessons } from '../../src/content/lessons.ts';
import { learnerScreen } from '../../src/content/learner-screen.ts';
import { puzzleMoment } from '../../src/session/puzzle.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || process.env.PREVIEW_ORIGIN || 'http://127.0.0.1:8081');
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(origin.hostname));
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });

async function run(width, height, colorScheme, reducedMotion, sound, id, step) {
  const lesson = lessons[id];
  const items = itemsOf(lesson);
  const index = items.findIndex(it => it.screen?.id === step);
  const screen = learnerScreen(id, items[index].screen);
  const right = screen.options.find(o => o.correct);
  const wrong = screen.options.find(o => !o.correct);
  const successCue = puzzleMoment(lesson)?.id === step ? 'reveal' : 'correct';
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true, colorScheme, reducedMotion });
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const panel = page.getByTestId('answer-feedback-panel');
  const live = panel.locator('[aria-live="polite"]');
  const button = name => page.getByRole('button', { name, exact: true });
  const radio = option => page.getByRole('radio', { name: option.label, exact: true });
  const selected = page.getByRole('radio', { checked: true });
  const check = button('Check'), why = button('Why?');
  const settle = () => page.evaluate(() => document.fonts.ready.then(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve))))));
  const state = () => page.evaluate(id => {
    const { index, wrong, outcomes, picks, marks } = JSON.parse(localStorage['progress/v2/' + id]).state;
    return { index, wrong, outcomes, picks, marks };
  }, lesson.id);
  const reach = async target => {
    for (let i = 0; i < 6; i++) {
      await settle();
      if (await target.isVisible()) return;
      const next = page.getByTestId('phone-page-next').getByRole('button');
      if (!await next.isVisible()) break;
      await next.tap();
    }
    await target.waitFor();
  };
  const submit = async double => {
    await reach(check);
    if (double) {
      // Locator.tap() would wait for the control to be re-enabled and miss the bug.
      const { x, y, width, height } = await check.boundingBox();
      const tap = () => page.touchscreen.tap(x + width / 2, y + height / 2);
      await tap(); await tap();
    } else await check.press('Enter');
    await panel.waitFor(); await settle();
    assert.equal((await state()).index, index, 'a second tap must not advance');
    assert.equal(await live.count(), 1);
    assert.doesNotMatch(await live.innerText(), /\*\*|Try again|Why\?|Continue/);
  };
  try {
    await page.addInitScript(({ progress, sound }) => {
      localStorage['prefs/v1'] = JSON.stringify({ mode: 'system', sound, haptics: false });
      localStorage['progress/v2/' + progress.lessonId] = JSON.stringify(progress);
      // Observe requests, not speakers. No sound is played in the test session.
      window.cues = [];
      HTMLMediaElement.prototype.play = function () {
        window.cues.push(this.src.split('/').pop().split('.')[0]);
        return Promise.resolve();
      };
    }, { sound, progress: { v: 2, lessonId: lesson.id, revision: lesson.progressRevision,
      state: { ...startState, index }, updatedAt: Date.now() } });
    await page.goto(new URL('/lesson/' + lesson.id + '?from=learn', origin).href);
    await page.getByTestId('lesson-step-' + lesson.id + '-' + screen.id).waitFor();
    await button('Skip the opening animation').waitFor({ state: 'hidden' });
    await reach(radio(right));
    assert.ok(await check.isDisabled());
    const geometry = () => page.getByRole('radio').evaluateAll(rows => rows.map(e => e.offsetHeight));
    const heights = await geometry();
    await radio(right).press('ArrowDown');
    assert.equal(await selected.count(), 1);
    assert.ok(await selected.evaluate(e => e === document.activeElement));
    await selected.press('End');
    await selected.press('Home');
    assert.equal(await page.getByRole('radio').first().getAttribute('aria-checked'), 'true');
    await radio(wrong).tap();
    assert.deepEqual(await geometry(), heights, 'selecting an answer moved its neighbours');
    await submit(true);
    assert.equal(await why.count(), 0, 'a retry revealed the explanation');
    assert.ok((await live.innerText()).includes(wrong.hint));
    assert.ok(!(await live.innerText()).includes(right.label));
    assert.deepEqual((await state()).wrong[screen.id], [wrong.id]);
    assert.equal((await state()).outcomes[screen.id], undefined);
    await button('Try again').tap();
    await reach(radio(right));
    assert.ok(await radio(wrong).isDisabled());
    assert.ok(await check.isDisabled());
    await radio(right).press('Space');
    await submit(width === 320);
    assert.equal((await state()).outcomes[screen.id], 'assisted');
    assert.ok((await live.innerText()).includes(screen.why.split('. ')[0]), 'missing spoken physics cue');
    if (width !== 320) {
      assert.ok(await why.evaluate(e => e === document.activeElement), 'Check lost keyboard focus');
      assert.ok(await button('Continue').isEnabled(), 'keyboard activation should not lock the next action');
    }
    const before = await state();
    for (const close of ['Escape', 'Back to lesson', 'Hide explanation']) {
      await why.press('Enter');
      const dialog = page.getByRole('dialog', { name: 'Why?', exact: true });
      await dialog.waitFor();
      assert.ok(await dialog.evaluate(e => e.contains(document.activeElement)));
      if (close === 'Escape') await page.keyboard.press('Escape');
      else await dialog.getByRole('button', { name: close, exact: true }).tap();
      await dialog.waitFor({ state: 'hidden' });
      assert.ok(await why.evaluate(e => e === document.activeElement), 'dialog did not restore the invoking button');
      assert.deepEqual(await state(), before, 'Why? changed progress');
    }
    const cues = await page.evaluate(() => window.cues);
    assert.deepEqual(cues.filter(c => ['correct', 'wrong', 'reveal'].includes(c)),
      sound ? ['wrong', successCue, 'reveal', 'reveal', 'reveal'] : [], 'one cue for each result or reveal');
    if (!sound) assert.deepEqual(cues, [], 'muted play request');
    await button('Continue').tap();
    await page.waitForFunction(({ id, next }) => JSON.parse(localStorage['progress/v2/' + id]).state.index === next,
      { id: lesson.id, next: index + 1 });
    assert.deepEqual(errors, []);
    console.log('PASS', id, width, colorScheme, reducedMotion, sound ? 'sound' : 'muted',
      'double tap, hint, keyboard retry, disclosure focus/return, one grade');
  } finally { await page.close(); }
}

try {
  await run(320, 568, 'dark', 'reduce', false, 'another-seat', 'turn');
  await run(390, 844, 'light', 'no-preference', true, 'another-seat', 'turn');
  await run(390, 844, 'dark', 'reduce', true, 'free-body', 'foot');
} finally { await browser.close(); }
