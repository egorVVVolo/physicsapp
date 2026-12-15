// Exercise the last checkpoint after a resume, not a component gallery.
// The test owns disposable preferences; never seed a real learner's device.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { motionLessons } from '../../src/content/motion/index.ts';
import { questionIds } from '../../src/content/types.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';
import { skillCheckScore } from '../../src/session/breakdown.ts';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8240');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(origin.hostname));
const browser = await chromium.launch({executablePath: process.env.PLAYWRIGHT_CHROMIUM});
const paired = new Set(['scaled-route', 'tray-transfer', 'sled-tangent', 'same-speed-or-place']);
const failures = [];
const cases = motionLessons.map(lesson => ({lesson, blankMiss: false}));
// An older saved miss may not have displayable text. Its grade must still survive,
// without returning a raw empty string under <View> in the Expo dev client.
cases.unshift({lesson: motionLessons.find(lesson => lesson.id === 'average-speed'), blankMiss: true});
try {
  for (const [width, height, colorScheme] of [[320,568,'dark'], [390,844,'light']]) {
    const page = await browser.newPage({viewport: {width, height}, colorScheme, reducedMotion: 'reduce', hasTouch: true});
    page.setDefaultTimeout(25000);
    const button = name => page.getByRole('button', {name, exact: true});
    const settle = () => page.evaluate(() => document.fonts.ready.then(() => new Promise(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)))));
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', e => { if (e.type() === 'error') errors.push(e.text()); });
    await page.addInitScript(() => {
      localStorage.clear();
      localStorage.setItem('prefs/v1', JSON.stringify({mode: 'system', sound: false, haptics: false}));
      const save = new URLSearchParams(location.search).get('seed');
      if (save) localStorage.setItem('progress/v2/' + JSON.parse(save).lessonId, save);
    });
    await page.goto(new URL('/lesson/motion-workout', origin).href);
    await page.getByTestId('lesson-step-motion-workout-brief').waitFor();
    await settle();
    if (!await page.getByTestId('lesson-scene-motion-workout').isVisible()) failures.push([width, 'Workout illustration missing']);
    assert.ok(await button('Continue').isVisible());
    assert.ok(await button('Continue').isDisabled());
    await button('Mean velocity').tap();
    await button('Continue').tap();
    await page.getByTestId('lesson-step-motion-workout-check-intro').waitFor();
    await button('Start').tap();
    await page.getByTestId('lesson-step-motion-workout-inspection').waitFor();
    for (const {lesson, blankMiss} of cases) {
      const id = lesson.id;
      const outcomes = Object.fromEntries([...lesson.story, ...lesson.skillCheck].flatMap(questionIds).map(key => [key, 'independent']));
      const marks = Object.fromEntries(lesson.skillCheck.flatMap(q => q.kind === 'examCard'
        ? q.parts.map(part => [q.id + '.' + part.id, [part.marks, part.marks]])
        : questionIds(q).map(key => [key, paired.has(key) ? [2,2] : [1,1]])));
      const wrong = blankMiss ? {turn: [' ']} : {};
      if (blankMiss) outcomes.turn = 'assisted';
      const state = {...startState, wrong, index: itemsOf(lesson).length - 1, activeMs: 123000, outcomes, marks};
      const url = new URL('/lesson/' + id, origin);
      url.searchParams.set('seed', JSON.stringify({v: 2, lessonId: id, revision: lesson.progressRevision, state, updatedAt: 12345}));
      await page.goto(url.href, {waitUntil: 'domcontentloaded'});
      await page.locator('[data-testid^="lesson-step-"]').first().waitFor();
      await settle();
      const completed = page.getByRole('heading', {name: 'Lesson complete', exact: true});
      for (let i=0; i<10 && !await completed.isVisible(); i++) {
        const action = page.getByRole('button', {name: /skip|^continue$|finish|next part|^next$/i}).first();
        await action.tap(); await settle();
      }
      await completed.waitFor();
      const run = await page.evaluate(id => JSON.parse(localStorage.getItem('runs/v1/' + id)).at(-1), id);
      assert.deepEqual(run.wrong, wrong);
      assert.deepEqual(run.marks, marks); assert.deepEqual(run.outcomes, outcomes);
      const score = skillCheckScore(lesson, state);
      const marksText = await page.getByTestId('lesson-complete-marks').innerText();
      assert.equal(marksText.replace(/\s+/g,' '), 'Final questions · ' + score.earned + '/' + score.available + ' marks');
      assert.ok(await page.getByTestId('lesson-complete-next').isVisible());
      assert.ok(await button('Play again').isVisible());
      assert.ok(await button('View results').isVisible(), 'results are not buried behind a recap');
      await button('View results').tap(); await settle();
      await page.getByRole('heading', {name: 'Your breakdown', exact: true}).waitFor();
      assert.ok(await page.getByText('Final questions · ' + score.earned + '/' + score.available + ' marks', {exact:true}).isVisible());
      if (await page.getByText('PREDICTION', {exact:true}).count()) failures.push([width, id, 'empty prediction field']);
      if (blankMiss) assert.equal(await page.getByText(/^First answer:\s*$/).count(), 0);
      assert.deepEqual(errors, []);
    }
    await page.close();
  }
} finally { await browser.close(); }
console.log({failures, scenarios: 2 * (cases.length + 1)});
if (failures.length) process.exitCode = 1;
