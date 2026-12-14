// The real lesson screen with disposable local progress, never a component harness.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { lessons } from '../../src/content/lessons.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';
import { restoreResponseDraft } from '../../src/session/response-draft.ts';

const origin = new URL(process.argv[2] || 'http://127.0.0.1:8297');
assert.ok(['localhost', '127.0.0.1'].includes(origin.hostname));
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const lesson = lessons['motion-workout'];
const key = 'progress/v2/' + lesson.id;
const index = itemsOf(lesson).findIndex(item => item.kind === 'screen' && item.screen.id === 'film');
const rubric = /zero horizontal velocity relative to the trolley.*keeps its horizontal velocity while falling relative to the ground/;
const profiles = [
  { width: 320, height: 568, colorScheme: 'dark', reducedMotion: 'reduce' },
  { width: 390, height: 844, colorScheme: 'light', reducedMotion: 'no-preference' },
];
const receipts = [
  { choice: 'My explanation covers this', score: 'Self-assessed · 1/1', outcome: 'independent',
    draft: 'The cart camera shares the ball’s horizontal speed, so the ball falls vertically. The ground camera sees it continue horizontally as it falls.' },
  { choice: 'I missed this point', score: 'Self-assessed · 0/1', outcome: 'revealed',
    draft: 'The cameras measure the same vertical acceleration.' },
];
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
try {
  for (const { width, height, colorScheme, reducedMotion } of profiles) {
    for (const { choice, score, outcome, draft } of receipts) {
      const page = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true, colorScheme, reducedMotion });
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      page.setDefaultTimeout(7500);
      const button = name => page.getByRole('button', { name, exact: true }).and(page.locator(':not([inert], [inert] *)'));
      const readState = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)).state, key);
      const heading = page.getByRole('heading', { name: /released without a push.*trolley camera.*ground camera/i });
      const input = page.getByRole('textbox', { name: 'Your explanation' });
      const compare = button('Compare with mark point');
      const criterion = page.getByText(rubric);
      const verdict = page.getByTestId('answer-feedback-panel');
      const settle = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      async function reach(locator) {
        await button('Close the lesson').waitFor();
        await page.evaluate(() => document.fonts.ready);
        const nextPart = button('Next part').or(button('View next part'));
        for (let i = 0; i < 6; i++) {
          await settle();
          await locator.or(nextPart).filter({visible:true}).first().waitFor();
          if (await locator.isVisible()) {
            await settle();
            if (await locator.isVisible()) return;
          }
          if (await nextPart.isVisible()) await nextPart.tap();
        }
        await locator.waitFor();
      }
      async function fit() {
        await page.waitForFunction(() => {
          const body = document.querySelector('[data-testid=phone-page-body]');
          return body?.clientHeight > 0 && body.scrollHeight <= body.clientHeight + 1
            && document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight + 1;
        });
        assert.equal(await page.getByTestId('phone-page-fallback').count(), 0, 'No fallback scroll on ordinary phones');
      }
      try {
        await page.addInitScript(({key, revision, index, state}) => {
          if (sessionStorage.workoutFilmFixture) return;
          sessionStorage.workoutFilmFixture = '1';
          localStorage.setItem('prefs/v1', JSON.stringify({mode:'system', sound:false, haptics:false}));
          localStorage.setItem(key, JSON.stringify({v:2, lessonId:'motion-workout', revision, updatedAt:Date.now(), state:{...state,index}}));
        }, { key, revision:lesson.progressRevision, index, state:startState });
        await page.goto(new URL('/lesson/motion-workout', origin).href);
        await heading.waitFor();
        assert.equal(await criterion.count(), 0, 'The question must not reveal the self-mark before comparison');
        await reach(input);
        await fit();
        await input.fill(draft);
        await compare.tap();
        await reach(criterion);
        await fit();
        const saved = await readState();
        assert.equal(saved.outcomes.film, undefined, 'The learner makes the mark decision, not the app');
        assert.equal(saved.index, index);
        assert.equal(restoreResponseDraft({ saved:saved.picks.film, written:true, phase:'check' }).text, draft);
        await page.reload();
        await reach(criterion);
        await fit();
        assert.equal(await criterion.count(), 1);
        await button(choice).tap();
        await verdict.getByRole('heading', { name: score }).waitFor();
        assert.equal((await readState()).outcomes.film, outcome);
        await fit();
        await verdict.getByRole('button', { name:'Why?', exact:true }).tap();
        await page.getByTestId('answer-explanation').getByText(/gravity accelerates it downwards/).waitFor();
        await page.getByTestId('answer-explanation').getByRole('button', { name: 'Hide explanation', exact: true }).tap();
        await verdict.getByRole('button', { name:'Continue', exact:true }).tap();
        await page.waitForFunction(({key,index}) => JSON.parse(localStorage.getItem(key)).state.index === index+1,{key,index});
        assert.deepEqual(errors, []);
        console.log('PASS', width, colorScheme, outcome, 'two-camera criterion, compared draft refresh, self-mark and Why');
      } catch (error) {
        console.error((await page.locator('body').innerText()).slice(0, 1000));
        throw error;
      } finally { await page.close(); }
    }
  }
} finally { await browser.close(); }
