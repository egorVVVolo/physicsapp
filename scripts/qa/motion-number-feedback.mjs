import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { lessons } from '../../src/content/lessons.ts';
import { itemsOf } from '../../src/session/logic.ts';

const origin = new URL(process.argv[2] || 'http://127.0.0.1:8537');
assert.ok(['localhost', '127.0.0.1'].includes(origin.hostname), 'use a disposable local browser');
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
// Existing default verifies Constant acceleration; pass workout to verify the mixed check.
const route = process.argv[3] ?? 'acceleration';
assert.ok(['acceleration', 'workout'].includes(route), 'choose acceleration or workout');
const lesson = lessons[route === 'workout' ? 'motion-workout' : 'constant-acceleration'];
const cases = route === 'workout' ? [
  ['inspection', '5 m/s', /different times/, /600\s+m.*150\s+s/],
  ['inspection', '5.45 m/s', /stop|wait/, /600\s+m.*150\s+s/],
  ['inspection', '4 m/s', /clock/, /600\s+m.*150\s+s/, true],
  ['encoder', '6 m', /final speed.*area/, /= 16\s+m/],
  ['encoder', '1 m', /gradient.*acceleration/, /= 16\s+m/],
  ['encoder', '16 m', /area under the trace over the whole four seconds/, /= 16\s+m/, true],
  ['sled', '4 m/s²', /factor multiplying/, /obtain 2\s+m\/s²/],
  ['cp1-raw-g', '4.9 m/s²', /matches the fitted gradient/, /about 9\.8\s+m\/s²/],
  ['cp1-raw-g', '7.8 m/s²', /horizontal axis should be time squared/, /about 9\.8\s+m\/s²/],
  ['cp1-raw-g', '4.9 m/s', /Use the requested unit: m\/s²/, /about 9\.8\s+m\/s²/],
  ['cp1-raw-g', '9.75 m/s²', /Double the gradient/, /about 9\.8\s+m\/s²/, true],
] : [
  ['without-time', '4 m', /time, not a distance/, /24\s+m/],
  ['westbound-gate', '+7.5 m/s', /rover’s direction at the exit/, /−7\.5\s+m\/s/],
  ['westbound-gate', '+7.5', /Use the requested unit: m\/s/, /−7\.5\s+m\/s/],
  ['scan-displacement', '6 m', /area below zero subtracts/, /−6\s+m/],
  ['scan-displacement', '12.75 m', /matches the length of the trip/, /−6\s+m/],
  ['scan-displacement', '−6 m', /westward part outweighs/, /−6\s+m/, true],
];
let passed = 0;
try {
  for (const [width, height, colorScheme, reducedMotion] of [[320,568,'dark','reduce'], [390,844,'light','no-preference']]) {
    for (const [id, input, cue, solution, correct] of cases) {
      const index = itemsOf(lesson).findIndex(i => i.kind === 'screen' && i.screen.id === id);
      assert.ok(index >= 0);
      const page = await browser.newPage({ viewport: { width, height }, colorScheme, reducedMotion });
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      page.setDefaultTimeout(7500);
      try {
        await page.addInitScript(({ id, revision, index }) => {
          if (sessionStorage.seeded) return;
          sessionStorage.seeded = '1';
          localStorage.setItem('prefs/v1', JSON.stringify({ mode: 'system', sound: false, haptics: false }));
          localStorage.setItem('progress/v2/' + id, JSON.stringify({
            v: 2, lessonId: id, revision, updatedAt: Date.now(),
            state: { index, outcomes: {}, wrong: {}, picks: {}, finished: false, activeMs: 1, lastAt: null },
          }));
        }, { id: lesson.id, revision: lesson.progressRevision, index });
        await page.goto(new URL('/lesson/' + lesson.id, origin).href);
        const entry = page.getByRole('textbox', { name: 'Value and unit' });
        await page.getByRole('button', { name: 'Close the lesson' }).waitFor();
        await page.evaluate(() => document.fonts.ready);
        const nextPart = page.getByTestId('phone-page-next').getByRole('button');
        // Wait for the first measured page. A form that is still mounting is
        // not evidence that the question needs a second part.
        for (let i = 0; i < 6; i++) {
          await entry.or(nextPart).filter({ visible: true }).first().waitFor();
          if (await entry.isVisible()) break;
          await nextPart.click();
        }
        await entry.fill('not a measurement');
        assert.equal(await page.getByRole('button', { name: 'Check answer', exact: true }).isEnabled(), false);
        assert.equal(await page.getByRole('button', { name: 'Why?', exact: true }).count(), 0);
        assert.equal(await entry.getAttribute('aria-invalid'), 'true');
        await entry.fill(input);
        assert.equal(await page.getByText(cue).count(), 0, 'cue stays hidden before checking');
        await page.getByRole('button', { name: 'Check answer', exact: true }).click();
        const panel = page.getByTestId('answer-feedback-panel');
        const verdict = panel.getByRole('heading', { name: correct ? 'Correct · 1/1' : 'Not correct · 0/1', exact: true });
        await verdict.waitFor();
        await panel.getByText(cue).first().waitFor();
        assert.equal(await panel.getByText(solution).count(), 0, 'no worked answer in the verdict');
        const boundsBefore = await panel.boundingBox();
        assert.ok(boundsBefore && boundsBefore.y >= 0 && boundsBefore.y + boundsBefore.height <= height + 1);
        await page.waitForFunction(() => {
          const body = document.querySelector('[data-testid="phone-page-body"]');
          return body && body.scrollHeight <= body.clientHeight + 3;
        });
        const why = panel.getByRole('button', { name: 'Why?', exact: true });
        await why.click();
        const explanation = page.getByTestId('answer-explanation');
        await explanation.getByText(solution).waitFor();
        await explanation.getByRole('button', { name: 'Hide explanation' }).click();
        assert.ok(await why.evaluate(el => document.activeElement === el));
        await page.reload();
        await verdict.waitFor();
        await panel.getByText(cue).first().waitFor();
        const next = panel.getByRole('button', { name: 'Continue', exact: true });
        const bounds = await next.boundingBox();
        assert.ok(bounds && bounds.height >= 44 && bounds.y + bounds.height <= height + 1);
        const saved = await page.evaluate(id => JSON.parse(localStorage.getItem('progress/v2/' + id)).state, lesson.id);
        assert.equal(saved.outcomes[id], correct ? 'independent' : 'revealed');
        assert.equal(saved.wrong[id]?.length ?? 0, correct ? 0 : 1);
        await next.click();
        await page.waitForFunction(([id, index]) => {
          const state = JSON.parse(localStorage.getItem('progress/v2/' + id))?.state;
          return state && (state.index > index || state.finished);
        }, [lesson.id, index]);
        assert.deepEqual(errors.filter(message => !/Minified React error #418/.test(message)), []);
        console.log('PASS', width, colorScheme, id, input);
        passed++;
      } finally { await page.close(); }
    }
  }
} finally { await browser.close(); }
assert.equal(passed, cases.length * 2);
