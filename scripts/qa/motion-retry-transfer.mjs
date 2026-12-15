import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { bankOf } from '../../src/practice/bank.ts';
import { emptyMemory, recordAnswers } from '../../src/practice/memory.ts';
import { addDays, dayKey } from '../../src/session/streak.ts';
import { startState } from '../../src/session/logic.ts';
import { lessons } from '../../src/content/lessons.ts';
import { motionResponseDisplay } from '../../src/content/motion/response-display.ts';
import { motionTransfer } from '../../src/practice/motion-transfer.ts';

const origin = new URL(process.argv[2] || 'http://127.0.0.1:8553');
assert.ok(['localhost', '127.0.0.1'].includes(origin.hostname), 'use a disposable local browser');
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const today = dayKey(new Date());
const cases = [
  { width: 320, height: 568, colorScheme: 'dark', lessonId: 'motion-workout', id: 'inspection',
    answer: '4 m/s', ok: true, mode: 'transfer-elapsed', fresh: '3 m/s', freshOk: true },
  { width: 390, height: 844, colorScheme: 'light', lessonId: 'motion-workout', id: 'encoder',
    answer: '16 m', ok: true, mode: 'transfer-signed-area', fresh: '5 m', freshOk: false },
  { width: 320, height: 568, colorScheme: 'dark', lessonId: 'motion-workout', id: 'inspection',
    answer: '5 m/s', ok: false },
  { width: 320, height: 568, colorScheme: 'dark', lessonId: 'motion-workout', id: 'inspection',
    answer: '5 m/s', ok: false, earnedCard: 'average-speed', cardLabel: 'Review average speed' },
  { width: 320, height: 568, colorScheme: 'dark', lessonId: 'measuring-g', id: 'fit',
    answer: '9.8 m/s²', ok: true, mode: 'transfer-fit-with-offset', fresh: '9.8 m/s²', freshOk: false },
  { width: 390, height: 844, colorScheme: 'light', lessonId: 'motion-workout', id: 'drop-data',
    answer: '9.8 m/s²', ok: true, mode: 'transfer-fit-with-offset', fresh: '8.5 m/s²', freshOk: true },
  { width: 320, height: 568, colorScheme: 'dark', lessonId: 'another-seat', id: 'camera-speed',
    answer: '6 m/s', ok: true, mode: 'transfer-kayak-camera', fresh: '-4 m/s', freshOk: false },
  { width: 390, height: 844, colorScheme: 'light', lessonId: 'adding-vectors', id: 'north-ref',
    answer: '9 km', ok: true, mode: 'transfer-buoy-drift', fresh: '-16 m', freshOk: true },
  { width: 390, height: 844, colorScheme: 'light', lessonId: 'constant-acceleration', id: 'without-time',
    answer: '24 m', ok: true, mode: 'transfer-two-stage-braking', fresh: '54 m', freshOk: false },
  { width: 320, height: 568, colorScheme: 'dark', lessonId: 'constant-acceleration', id: 'without-time',
    answer: '24 m', ok: true, mode: 'transfer-two-stage-braking', fresh: '66 m', freshOk: true },
];

try {
  for (const { width, height, colorScheme, lessonId, id, answer, ok, mode, fresh, freshOk, earnedCard, cardLabel } of cases) {
    const key = `${lessonId}/${id}`;
    const source = bankOf([lessonId]).find(it => it.key === key);
    assert.ok(source);
    const progressKey = 'progress/v2/' + lessonId;
    const runKey = 'runs/v1/' + lessonId;
    const first = recordAnswers(emptyMemory(), [{ key, outcome: 'revealed' }], [], addDays(today, -7));
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true, colorScheme, reducedMotion: 'reduce' });
    page.setDefaultTimeout(7500);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(({ first, progressKey, runKey, state, lessonId, revision, id, earnedCard }) => {
      if (sessionStorage.seeded) return;
      sessionStorage.seeded = '1';
      const entries = {
        'profile/v1': { onboarded: true, exam: null },
        'prefs/v1': { mode: 'system', sound: false, haptics: false },
        'finished/v1': earnedCard ? [lessonId, earnedCard] : [lessonId],
        'memory/v1': first,
        [progressKey]: { v: 2, lessonId, revision, updatedAt: Date.now(), state: { ...state, finished: true, outcomes: { [id]: 'revealed' } } },
        [runKey]: [{ at: Date.now(), ms: 1, outcomes: { [id]: 'revealed' }, marks: {} }],
      };
      for (const [k,v] of Object.entries(entries)) localStorage.setItem(k, JSON.stringify(v));
    }, { first, progressKey, runKey, state: startState, lessonId, revision: lessons[lessonId].progressRevision, id, earnedCard });
    const button = name => page.getByRole('button', { name, exact: typeof name === 'string' });
    const practiceSlot = 'practice-tab/v1';
    const slot = () => page.evaluate(k => sessionStorage.getItem(k), practiceSlot);
    let checked;
    const get = (...keys) => page.evaluate(a => a.map(key => localStorage.getItem(key)), keys);
    const summary = page.getByRole('heading', { name: /of 1 right first time/ });
    const follow = button('Try a similar problem');
    const original = button(/Retry one Motion question/);

    async function fit() {
      const body = page.getByTestId('phone-page-body');
      await body.waitFor();
      await page.waitForFunction(() => {
        const node = document.querySelector('[data-testid="phone-page-body"]');
        return node && node.clientHeight > 0 && node.scrollHeight <= node.clientHeight + 3;
      });
    }
    async function visit(target) {
      const back = page.getByTestId('phone-page-back');
      const next = page.getByTestId('phone-page-next').getByRole('button');
      for (let attempt = 0; attempt < 3; attempt++) {
        await page.evaluate(async () => {
          await document.fonts.ready;
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        });
        if (!await target.isVisible()) {
          for (let i=0; i<10 && await back.isVisible() && await back.isEnabled(); i++) await back.click();
        }
        for (let i=0; i<12 && !await target.isVisible(); i++) {
          if (await next.isVisible()) await next.click(); else await page.waitForTimeout(100);
        }
        await target.waitFor();
        await fit();
        if (await target.isVisible()) return;
      }
      assert.fail('control was not reachable after measured pagination');
    }
    async function solve(value, correct, variant) {
      const staged = variant === 'transfer-two-stage-braking';
      await button('Leave the practice').waitFor();
      await page.getByRole('progressbar', { name: 'Question 1 of 1' }).waitFor();
      assert.equal(await button('Why?').count(), 0, 'no explanation before committing an answer');
      const entry = page.getByRole('textbox', { name: 'Value and unit' });
      if (staged) {
        const schematic = page.getByRole('img', { name: /^Braking sequence, not to scale/ });
        await visit(schematic);
        assert.doesNotMatch(await schematic.getAttribute('aria-label') ?? '', /\b66|56|54|10 metres|2 seconds to stop/);
        const prompt = page.getByRole('heading', { name: /Find the total braking distance/ });
        await prompt.waitFor();
        assert.ok(await schematic.isVisible(), 'The learner can read the prompt and the evidence together');
      }
      await visit(entry);
      assert.equal(await entry.inputValue(), '', 'do not prefill either saved or worked answers');
      await entry.fill(value);
      const check = button('Check answer');
      await visit(check); await check.tap();
      await page.getByRole('heading', { name: correct ? 'Correct · 1/1' : 'Not correct · 0/1', exact: true }).waitFor();
      assert.equal(await follow.count(), 0, 'the offer belongs only on the finished retry receipt');
      if (staged) {
        const verdict = page.getByTestId('answer-feedback-panel');
        await verdict.getByText(correct ? /starting speed for stage 2/ : /endpoints assumes one straight line/)
          .and(verdict.locator(':not([aria-live])')).waitFor();
        assert.doesNotMatch(await verdict.innerText(), /\b66\s*m|\b56\s*m|\b10\s*m/);
        await verdict.getByRole('button', { name: 'Why?', exact: true }).tap();
        const explanation = page.getByTestId('answer-explanation');
        await explanation.getByText(/56\s*m/).first().waitFor();
        await explanation.getByText(/66\s*m/).waitFor();
        await explanation.getByRole('button', { name: 'Hide explanation' }).tap();
      }
      if (variant === 'transfer-fit-with-offset') {
        const verdict = page.getByTestId('answer-feedback-panel');
        if (!correct) {
          // Check the visible cue, not its separate screen-reader announcement.
          await verdict.getByText(/actual fit gives/).and(verdict.locator(':not([aria-live])')).waitFor();
          assert.doesNotMatch(await verdict.innerText(), /8[.,]5 m/);
        }
        await verdict.getByRole('button', { name: 'Why?', exact: true }).tap();
        const explanation = page.getByTestId('answer-explanation');
        await explanation.getByText(/4.25 m\/s².*8.5 m\/s²/).waitFor();
        await explanation.getByRole('button', { name: 'Hide explanation' }).tap();
      }
      if (!variant) {
        checked = await slot();
        assert.equal(JSON.parse(checked).checked[0].key, key, 'keep a genuine unfinished review receipt');
      }
      await visit(button('Continue')); await button('Continue').tap();
      await summary.waitFor();
      assert.equal(await summary.textContent(), `${correct ? '1' : '0'} of 1 right first time`);
    }
    async function checkReceipt() {
      const boxes = await Promise.all([summary.boundingBox(), button('Done').boundingBox(),
        mode ? follow.boundingBox() : cardLabel ? button(cardLabel).boundingBox() : Promise.resolve(null)]);
      assert.ok(boxes[0] && boxes[1] && boxes[0].y + boxes[0].height < boxes[1].y);
      assert.ok(boxes[1].height >= 44 && boxes[1].y + boxes[1].height <= height);
      if (boxes[2]) assert.ok(boxes[2].height >= 44 && boxes[2].y + boxes[2].height <= boxes[1].y);
      assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 3));
    }

    try {
      await page.goto(new URL('/revise', origin).href);
      await button('Review past work').tap();
      await original.waitFor();
      const lessonsBefore = await get(progressKey, runKey);
      await original.tap();
      await page.waitForURL(/\/practice\/retry-motion$/);
      // Displayed prompts can differ from immutable bank text. Inspection
      // now splits the raw sentence between a question and a time strip.
      if (id === 'inspection') {
        await visit(page.getByRole('heading', { name: 'Find the mean speed for the full cable inspection.' }));
        await visit(page.getByRole('img', { name: 'A cable inspector travels 480 metres in 80 seconds, then waits 40 seconds, then travels 120 metres in 30 seconds.' }));
      } else {
        const originalPrompt = motionResponseDisplay(lessonId, source.screen).prompt;
        await visit(page.getByText(originalPrompt, { exact: true }));
      }
      await solve(answer, ok);
      await checkReceipt();
      assert.deepEqual(await get(progressKey, runKey), lessonsBefore);
      const recorded = await get('memory/v1', 'streak/v1', 'finished/v1', progressKey, runKey);
      const card = JSON.parse(recorded[0]).cards[key];
      assert.equal(card.last, ok ? 'independent' : 'revealed', 'the actual retry updates ordinary practice history');
      assert.equal(card.n, first.cards[key].n + 1);

      if (mode) {
        const shown = motionTransfer(mode);
        assert.ok(shown);
        // A separate Review left in the same tab must survive both opening
        // and closing this one-off exercise. Use the actual packet above.
        await page.evaluate(([k, v]) => sessionStorage.setItem(k, v), [practiceSlot, checked]);
        await follow.tap();
        await page.waitForURL(new RegExp(`/practice/${mode}$`));
        await visit(page.getByText(shown.screen.prompt, { exact: true }));
        assert.equal(await slot(), checked, 'the transfer must not claim the prior review');
        await solve(fresh, freshOk, mode);
        assert.equal(await follow.count(), 0, 'one optional problem only');
        assert.equal(await page.getByText(/lesson score and review schedule are unchanged/).count(), 1);
        assert.deepEqual(await get('memory/v1', 'streak/v1', 'finished/v1', progressKey, runKey), recorded);
      } else {
        assert.equal(await follow.count(), 0, 'misses and unmapped items offer no transfer');
      }

      if (earnedCard) {
        const expected = lessons[earnedCard];
        await button(cardLabel).tap();
        await page.waitForURL(new RegExp('/notebook\\?card=' + earnedCard + '$'));
        const face = button(expected.card.formula + '. ' + expected.title);
        await face.tap();
        await button(expected.card.idea).waitFor();
        assert.deepEqual(await get('memory/v1', 'streak/v1', 'finished/v1', progressKey, runKey), recorded);
        await button('Back').tap();
      } else {
        assert.equal(await button(/^Review (average speed|the no-time equation)$/).count(), 0, 'no independent or unearned refresher');
        await button('Done').tap();
      }
      if (await button('Review past work').isVisible()) await button('Review past work').tap();
      await page.getByRole('heading', { name: 'Review past work', exact: true }).waitFor();
      if (mode) assert.equal(await slot(), checked, 'the transfer must not erase the prior review on exit');
      if (ok) await original.waitFor({ state: 'hidden' });
      else await original.waitFor();
      assert.deepEqual(errors.filter(x => !x.includes('Minified React error #418')), []);
      console.log(`PASS ${width}×${height} ${id}: ${mode ? mode + ', score and history untouched by transfer' : earnedCard ? 'earned Notebook principle and Back' : 'no optional problem'}, returns to Revise`);
    } finally { await page.close(); }
  }
} finally { await browser.close(); }
