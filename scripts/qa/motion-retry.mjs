import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { direction as lesson } from '../../src/content/motion/direction.ts';
import { bankOf } from '../../src/practice/bank.ts';
import { emptyMemory, recordAnswers } from '../../src/practice/memory.ts';
import { addDays, dayKey } from '../../src/session/streak.ts';
import { startState } from '../../src/session/logic.ts';

const origin = new URL(process.argv[2] || 'http://127.0.0.1:8551');
assert.ok(['localhost', '127.0.0.1'].includes(origin.hostname), 'use a disposable local browser');
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const current = 'distance-direction/recall-crossing';
const second = 'constant-acceleration/without-time';
const outsider = 'f-ma/lab-a';
const source = bankOf(['distance-direction']).find(item => item.key === current);
const retry = 'Retry one Motion question';
const answer = (ok) => source.screen.options.find(option => Boolean(option.correct) === ok).label;
const today = dayKey(new Date());
try {
  for (const [width, height, colorScheme, correct] of [[320, 568, 'dark', true], [390, 844, 'light', false]]) {
    const page = await browser.newPage({ viewport: { width, height }, colorScheme, reducedMotion: 'reduce' });
    const error = [];
    page.on('pageerror', e => error.push(e.message));
    page.setDefaultTimeout(7500);
    const original = JSON.stringify({ v: 2, lessonId: 'distance-direction', revision: lesson.progressRevision,
      state: { ...startState, index: 0, finished: true, outcomes: { 'recall-crossing': 'revealed' } }, updatedAt: Date.now() });
    const first = recordAnswers(emptyMemory(), [
      { key: current, outcome: 'revealed' }, { key: outsider, outcome: 'revealed' },
    ], [], addDays(today, -7));
    const memory = correct ? recordAnswers(first, [{ key: second, outcome: 'assisted' }], [], addDays(today, -6)) : first;
    const run = JSON.stringify([{ at: Date.now() - 3_600_000, ms: 26_000, outcomes: { 'recall-crossing': 'revealed' },
      wrong: { 'recall-crossing': ['alt0'] }, marks: {} }]);
    await page.addInitScript(({ memory, original, run }) => {
      if (sessionStorage.seeded) return;
      sessionStorage.seeded = '1';
      localStorage.setItem('prefs/v1', JSON.stringify({ mode: 'system', sound: false, haptics: false }));
      localStorage.setItem('profile/v1', JSON.stringify({ onboarded: true, exam: null }));
      localStorage.setItem('finished/v1', JSON.stringify(['distance-direction', 'constant-acceleration', 'f-ma']));
      localStorage.setItem('memory/v1', JSON.stringify(memory));
      localStorage.setItem('progress/v2/distance-direction', original);
      localStorage.setItem('runs/v1/distance-direction', run);
      localStorage.setItem('progress/pilot/braking-lift/v1', JSON.stringify({ anchor: { at: Date.now() - 49 * 3_600_000, outcome: 'assisted' }, consulted: false }));
    }, { memory, original, run });
    const button = name => page.getByRole('button', { name, exact: typeof name === 'string' });
    const read = key => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
    const pages = () => page.getByTestId('phone-page-body');
    async function fit(body) {
      await body.waitFor();
      await page.waitForFunction(node => node.clientHeight > 0 && node.scrollHeight <= node.clientHeight + 3, await body.elementHandle())
        .catch(async e => {
          if (process.env.QA_SHOTS) await page.screenshot({path:join(process.env.QA_SHOTS, `retry-overflow-${width}.png`)});
          console.log(await body.evaluate(node => ({client:node.clientHeight, scroll:node.scrollHeight, children:[...node.querySelectorAll('[role=button], [role=heading]')].map(el=>[el.innerText, Math.round(el.getBoundingClientRect().top), Math.round(el.getBoundingClientRect().height)])})));
          throw e;
        });
    }
    async function visit(target) {
      await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      });
      const back = page.getByTestId('phone-page-back');
      if (!await target.isVisible()) {
        for (let i = 0; i < 10 && await back.isVisible() && await back.isEnabled(); i++) {
          await fit(pages()); if (!await back.isEnabled()) break; await back.click();
        }
      }
      for (let i = 0; i < 10 && !await target.isVisible(); i++) {
        const next = page.getByTestId('phone-page-next').getByRole('button');
        if (await next.isVisible()) {
          await fit(pages()); await next.click();
        } else await page.waitForTimeout(100);
      }
      await target.waitFor();
      await fit(pages());
    }
    try {
      await page.goto(new URL('/revise', origin).href);
      const shortcut = button(new RegExp(retry));
      const note = button(/Notebook/);
      const revise = page.getByTestId('revise-screen');
      const fitRevise = () => fit(revise);
      const past = button('Review past work');
      const openPast = async () => {
        await past.filter({visible:true}).or(shortcut.filter({visible:true})).first().waitFor();
        if (await past.isVisible()) await past.click();
      };
      await past.waitFor();
      await note.waitFor();
      await fitRevise();
      await openPast();
      await button(/^Lift check/).waitFor();
      await button(/^Lesson questions/).waitFor();
      await shortcut.waitFor();
      await page.getByText('Distance, displacement and direction', { exact: true }).waitFor();
      if (process.env.QA_SHOTS) {
        await page.screenshot({ path: join(process.env.QA_SHOTS, `revise-${width}.png`) });
      }
      await shortcut.click();
      await visit(page.getByText(source.screen.prompt, { exact: true }));
      await page.getByRole('progressbar', { name: 'Question 1 of 1' }).waitFor();
      assert.equal(await button('Why?').count(), 0);
      assert.equal(await page.getByText(/Finish − start is/).count(), 0);
      await visit(button('Check'));
      assert.equal(await button('Check').isEnabled(), false);
      if (correct) {
        await button('Leave the practice').click();
        await openPast();
        await shortcut.waitFor();
        assert.deepEqual(await read('memory/v1'), memory, 'leaving without an attempt changes no history');
        await shortcut.click();
      }
      const option = page.getByRole('radio', { name: answer(correct), exact: true });
      await visit(option);
      await option.click();
      const check = button('Check');
      await visit(check);
      await check.click();
      // The silent live region can carry the same text as the visible result.
      await visit(page.getByRole('heading', { name: correct ? 'Correct!' : 'Not quite', exact: true }));
      await button('Why?').waitFor();
      assert.deepEqual(await read('memory/v1'), memory, 'checked practice is saved only when its set finishes');
      // A history Back must offer the same choice as ×, not silently lose a checked answer.
      await page.goBack({waitUntil:'commit'});
      const end = page.getByRole('dialog',{ name: 'End this set?' });
      await end.waitFor();
      assert.match(new URL(page.url()).pathname, /practice\/retry-motion$/);
      await button('Keep going').click();
      await end.waitFor({state:'hidden'});
      await page.keyboard.press('Escape');
      await end.waitFor();
      await page.keyboard.press('Escape');
      await end.waitFor({state:'hidden'});
      await button('Why?').waitFor();
      assert.deepEqual(await read('memory/v1'), memory, 'staying in a checked set does not finish it');
      if (correct) {
        await page.reload();
        await page.getByRole('heading', { name: 'All answers checked' }).waitFor();
        await button('See result').click();
      } else {
        const advance = button('Continue');
        await visit(advance);
        await advance.click();
      }
      await page.getByText(/original lesson score is unchanged/).waitFor();
      assert.match(await page.getByRole('heading').textContent(), new RegExp(`^${correct ? '1' : '0'} of 1 right first time$`));
      const after = await read('memory/v1');
      assert.equal(after.cards[current].last, correct ? 'independent' : 'revealed');
      assert.equal(after.cards[current].n, memory.cards[current].n + 1);
      assert.deepEqual(after.cards[outsider], memory.cards[outsider]);
      assert.deepEqual(await read('progress/v2/distance-direction'), JSON.parse(original));
      assert.deepEqual(await read('runs/v1/distance-direction'), JSON.parse(run));
      assert.deepEqual(await read('streak/v1'), { days: [today] }, 'normal practice counts for its day');
      const card = button('Review distance and displacement');
      if (correct) {
        assert.equal(await card.count(), 0, 'independent retry needs no refresher');
        await button('Done').click();
      } else {
        const saved = await page.evaluate(() => JSON.stringify([localStorage.getItem('memory/v1'), localStorage.getItem('streak/v1')]));
        if (process.env.QA_SHOTS) await page.screenshot({path: join(process.env.QA_SHOTS, `retry-result-${width}.png`)});
        await card.click();
        await page.waitForURL(/\/notebook\?card=distance-direction$/);
        const face = button(lesson.card.formula + '. ' + lesson.title);
        await face.waitFor();
        await face.click();
        await button(lesson.card.idea).waitFor();
        if (process.env.QA_SHOTS) await page.screenshot({path: join(process.env.QA_SHOTS, `retry-principle-${width}.png`)});
        await button('Back').click();
        await page.waitForURL(/\/(?:revise|revision-library)$/);
        assert.equal(await page.evaluate(() => JSON.stringify([localStorage.getItem('memory/v1'), localStorage.getItem('streak/v1')])), saved,
          'reading the earned card does not count as another attempt');
      }
      await openPast();
      await shortcut.waitFor();
      await page.getByText(correct ? 'Constant acceleration' : 'Distance, displacement and direction', { exact: true }).waitFor();
      assert.deepEqual(error.filter(x => !x.includes('Minified React error #418')), []);
      console.log(`PASS ${width}×${height} ${colorScheme}: found with full Revise, one saved question, no spoiler, ${correct ? 'independent + reload + next retry' : 'miss + stays eligible'}, original score unchanged`);
    } finally { await page.close(); }
  }

  const empty = await browser.newPage({ viewport: { width: 320, height: 568 }, reducedMotion: 'reduce' });
  try {
    await empty.goto(new URL('/practice/retry-motion', origin).href);
    await empty.getByText('No Motion question to retry', { exact: true }).waitFor();
    await empty.getByRole('button', { name: 'Back', exact: true }).click();
    await empty.getByRole('heading', { name: 'Practice', exact: true }).waitFor();
    assert.equal(await empty.getByRole('button', { name: new RegExp(retry) }).count(), 0);
    console.log('PASS direct link and empty Revise without any eligible history');
  } finally { await empty.close(); }
} finally { await browser.close(); }
