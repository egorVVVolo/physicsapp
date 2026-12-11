// Local Expo export; fixtures touch only a fresh browser context.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { lessons } from '../../src/content/lessons.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';

const origin = new URL(process.argv[2] || 'http://127.0.0.1:8297');
assert.ok(['localhost', '127.0.0.1'].includes(origin.hostname));
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const lesson = lessons['motion-workout'];
const key = 'progress/v2/' + lesson.id;
const routes = [
  { id: 'runway-clearance', task: /gap above the wall top|above the wall top does the ball pass/i,
    evidence: ['img', /Side view, not to scale/], condition: /Use g = 9\.81\s*m\/s².*Ignore air resistance/i,
    context: 'Gap above the wall top (m)', input: '5.38 m', cue: /height above the floor/, solution: /Gap above wall:.*2\.38\s*m/s,
    outcome: 'revealed' },
  { id: 'cp1-raw-g', task: /estimate g/i, evidence: ['table', 'Measured drop readings'],
    condition: /released from rest.*all four heights against time squared.*two points far apart/i,
    context: 'Your estimate of g (m/s²) · Only the estimate is marked', input: '9.75 m/s²', cue: /half of g/, solution: /about 9\.8\s*m\/s²/,
    outcome: 'independent' },
];
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
try {
  for (const [width, height] of [[320, 568], [390, 844]]) {
    for (const [route, place] of routes.flatMap(route => [[route, 'lesson'], [route, 'review']])) {
      const page = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true,
        colorScheme: width === 320 ? 'dark' : 'light', reducedMotion: width === 320 ? 'reduce' : 'no-preference' });
      page.setDefaultTimeout(7500);
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      const button = name => page.getByRole('button', { name, exact: true }).and(page.locator(':not([inert], [inert] *)'));
      const task = page.getByRole('heading', { name: route.task });
      const evidence = page.getByRole(route.evidence[0], { name: route.evidence[1] });
      const input = page.getByRole('textbox', { name: 'Value and unit' });
      const state = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)).state, key);
      const settle = async () => {
        await page.evaluate(() => document.fonts.ready);
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      };
      const fit = async () => {
        await page.waitForFunction(() => {
          const body = document.querySelector('[data-testid=phone-page-body]');
          return body?.clientHeight > 0 && body.scrollHeight <= body.clientHeight + 1 &&
            document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight + 1;
        });
        assert.equal(await page.getByTestId('phone-page-fallback').count(), 0);
      };
      const reachAnswer = async () => {
        await settle();
        const nextPart = page.getByTestId('phone-page-next').getByRole('button');
        for (let i=0; i<5 && !await input.isVisible(); i++) {
          await nextPart.tap();
          await settle();
        }
        await input.waitFor();
        await page.getByText(route.context, { exact: true }).waitFor();
        await fit();
      };
      try {
        const index = itemsOf(lesson).findIndex(item => item.kind === 'screen' && item.screen.id === route.id);
        const prior = Object.fromEntries(lesson.skillCheck.slice(0, lesson.skillCheck.findIndex(s => s.id === route.id))
          .map(s => [s.id, 'independent']));
        await page.addInitScript(({key, revision, index, state, reviewId}) => {
          if (sessionStorage.workoutTaskFixture) return;
          sessionStorage.workoutTaskFixture = '1';
          localStorage.setItem('prefs/v1', JSON.stringify({mode: 'system', sound: false, haptics: false}));
          if (reviewId) {
            localStorage.setItem('finished/v1', '["motion-workout"]');
            localStorage.setItem('memory/v1', JSON.stringify({v:1, cards:{
              ['motion-workout/'+reviewId]: {s:1,d:5,n:2,seen:'2026-01-01',lapses:1,last:'revealed'},
            }, slips:[]}));
          }
          localStorage.setItem(key, JSON.stringify({v: 2, lessonId: 'motion-workout', revision, updatedAt: Date.now(),
            state: {...state, index}}));
        }, { key, revision: lesson.progressRevision, index, state: {...startState, outcomes: prior},
          reviewId: place === 'review' ? route.id : null });
        await page.goto(new URL(place === 'lesson' ? '/lesson/motion-workout' : '/practice/mistakes', origin).href);
        if (place === 'lesson') await button('Close the lesson').waitFor();
        else await button('Start review').tap();
        await settle(); await fit();
        assert.ok(await evidence.isVisible(), 'The learner can inspect the evidence on arrival');
        assert.ok(await task.isVisible(), route.id + ': the first page must identify the task alongside the evidence');
        assert.ok(await page.getByText(route.condition).isVisible(), 'The task includes its original conditions');
        for (const locator of [task, evidence, page.getByText(route.condition)]) {
          const inside = await locator.evaluate(el => {
            const box = el.getBoundingClientRect(), body = el.closest('[data-testid=phone-page-body]').getBoundingClientRect();
            return box.top >= body.top - 1 && box.bottom <= body.bottom + 1 && box.left >= 0 && box.right <= innerWidth + 1;
          });
          assert.ok(inside, 'Not just present; the active page fits the whole block');
        }
        assert.equal(await button('Why?').count(), 0);
        if (process.env.QA_TASK_SHOTS) {
          // Wait for ScreenEnter's opacity; geometry is available before it fades in.
          await page.waitForTimeout(330);
          await page.screenshot({path: process.env.QA_TASK_SHOTS + '/' + width + '_' + route.id + '_' + place + '.png'});
        }
        await reachAnswer(); await input.fill(route.input);
        if (place === 'lesson') {
          await page.waitForFunction(({key,id,raw}) => JSON.parse(localStorage.getItem(key)).state.picks[id]?.includes(raw), {key,id:route.id,raw:route.input});
          await page.reload(); await button('Close the lesson').waitFor();
          await reachAnswer();
          assert.equal(await input.inputValue(), route.input);
        }
        assert.deepEqual((await state()).outcomes, prior);
        await button('Check answer').tap();
        const panel = page.getByTestId('answer-feedback-panel');
        await panel.getByText(route.cue).last().waitFor();
        assert.equal(await panel.getByText(route.solution).count(), 0);
        await fit(); await panel.getByRole('button', { name: 'Why?', exact: true }).tap();
        const explanation = page.getByTestId('answer-explanation');
        await explanation.getByText(route.solution).waitFor();
        await explanation.getByRole('button', { name: 'Hide explanation' }).tap();
        const actual = (await state()).outcomes;
        const next = panel.getByRole('button', { name: 'Continue', exact: true });
        if (place === 'lesson') {
          assert.deepEqual(actual, {...prior, [route.id]: route.outcome});
          await next.tap();
          await page.waitForFunction(({key,index}) => JSON.parse(localStorage.getItem(key)).state.index === index+1, {key,index});
        } else {
          assert.deepEqual(actual, prior, 'Review does not update the lesson attempt');
          await next.tap();
          await button('Done').waitFor();
          assert.deepEqual((await state()).outcomes, prior);
        }
        assert.deepEqual(errors, []);
        console.log('PASS', width, route.id, place, 'task + evidence, answer, verdict and Why');
      } catch (e) {
        console.error((await page.locator('body').innerText()).slice(0, 1000));
        throw e;
      } finally { await page.close(); }
    }
  }
} finally { await browser.close(); }
