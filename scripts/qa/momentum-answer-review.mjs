import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { lessons } from '../../src/content/lessons.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2]);
assert(['127.0.0.1', 'localhost', '[::1]'].includes(origin.hostname));
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const lesson = lessons.momentum;
const index = itemsOf(lesson).findIndex(({ screen }) => screen?.id === 'first-p');
assert(index > 0);
try {
  for (const [width, height] of [[320, 568], [390, 844]]) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true });
    try {
      page.setDefaultTimeout(5000);
      await page.addInitScript(saved => {
        if (sessionStorage.getItem('momentum-review-fixture')) return;
        sessionStorage.setItem('momentum-review-fixture', '1');
        localStorage.setItem('progress/v2/momentum', JSON.stringify(saved));
        localStorage.setItem('prefs/v1', JSON.stringify({ mode: 'system', sound: false, haptics: false }));
      }, { v: 2, lessonId: 'momentum', revision: lesson.progressRevision,
        state: { ...startState, index }, updatedAt: Date.now() });
      await page.goto(new URL('/lesson/momentum?from=learn', origin).href);
      const step = page.getByTestId('lesson-step-momentum-first-p');
      const button = name => step.getByRole('button', { name, exact: true });
      const choose = async name => {
        // The verdict footer and the choices have different measured heights;
        // wait for the real choice page before touching its controls.
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(320);
        const radio = step.getByRole('radio', { name });
        for (let i = 0; i < 3 && !await radio.isVisible(); i++) await button('Next part').tap();
        await radio.tap();
        await button('Check').tap();
      };
      const review = async ({ section, action, amount }) => {
        await step.getByText(section, { exact: true }).waitFor();
        const figure = step.locator('svg text').filter({ hasText: amount }).first();
        const answer = step.getByText('Your answer:', { exact: true }).first();
        await figure.waitFor({ timeout: 1500 });
        if (section === 'Not quite') await answer.waitFor({ timeout: 1500 });
        const actionBox = await button(action).boundingBox(), figureBox = await figure.boundingBox();
        assert(actionBox && actionBox.y + actionBox.height <= height + 1, 'action fits');
        assert(figureBox && figureBox.y > 0 && figureBox.y < actionBox.y, 'apparatus is above the feedback');
        if (section === 'Not quite') {
          const answerBox = await answer.boundingBox();
          assert(answerBox && answerBox.y > figureBox.y && answerBox.y < actionBox.y, 'selection fits beside the hint');
        }
        assert.equal(await step.getByTestId('phone-page-indicator').count(), 0, 'feedback takes one phone screen');
      };
      await step.waitFor();
      if (width === 320) {
        await page.evaluate(() => document.fonts.ready);
        await step.getByRole('radio', { name: /^1\.20\s*N$/ }).waitFor({ timeout: 2500 });
        await step.getByRole('heading', { name: /find its momentum/i }).waitFor();
        const cards = await step.getByRole('radio').all();
        assert.equal(cards.length, 4);
        const boxes = await Promise.all(cards.map(card => card.boundingBox()));
        const frame = await step.getByRole('img').first().boundingBox();
        const check = await button('Check').boundingBox();
        assert(frame && check && boxes.every(b => b && b.width >= 44 && b.height >= 44 &&
          b.y >= frame.y + frame.height - 1 && b.y + b.height <= check.y + 1), 'the apparatus, choices and action fit together');
        assert.equal(await step.getByTestId('phone-page-indicator').count(), 0, 'short options do not need a separate page');
      }
      await choose(/^1\.20\s*N$/);
      await review({ section: 'Not quite', action: 'Try again', amount: /p = \?/ });
      assert.match(await step.innerText(), /A newton measures a force/);
      assert.equal(await step.getByRole('button', { name: 'Why?', exact: true }).count(), 0);
      await page.reload();
      await review({ section: 'Not quite', action: 'Try again', amount: /p = \?/ });
      await button('Try again').tap();
      await choose(/^1\.20\s*kg/);
      await review({ section: 'Correct!', action: 'Continue', amount: /p = \+1\.20/ });
      await button('Why?').tap();
      await page.getByText(/The momentum arrow points the same way as A/).first().waitFor();
      const state = await page.evaluate(() => JSON.parse(localStorage['progress/v2/momentum']).state);
      assert.equal(state.outcomes['first-p'], 'assisted');
      assert.deepEqual(state.wrong['first-p'], ['newton']);
      console.log('PASS Momentum first answer review', width, height);
    } finally { await page.close(); }
  }
} finally { await browser.close(); }
