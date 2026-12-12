import assert from 'node:assert/strict';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { velocityGraph as lesson } from '../../src/content/motion/velocity.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';

const origin = new URL(process.argv[2] || 'http://127.0.0.1:8549');
assert.ok(['localhost','127.0.0.1'].includes(origin.hostname), 'use a disposable local browser');
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const index = itemsOf(lesson).findIndex(i => i.kind === 'screen' && i.screen.kind === 'challenge');
assert.ok(index >= 0);
try {
  for (const [width, height, colorScheme] of [[320,568,'dark'], [390,844,'light']]) {
    const page = await browser.newPage({ viewport: {width,height}, colorScheme, hasTouch:true, reducedMotion: width === 320 ? 'reduce' : 'no-preference' });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.setDefaultTimeout(7500);
    const key = 'progress/v2/' + lesson.id;
    await page.addInitScript(({key, value}) => {
      if (sessionStorage.seeded) return;
      sessionStorage.seeded = '1';
      localStorage.setItem('prefs/v1', JSON.stringify({mode:'system', sound:false, haptics:false}));
      localStorage.setItem(key, JSON.stringify(value));
    }, {key, value: {v:2, lessonId:lesson.id, revision:lesson.progressRevision, updatedAt:Date.now(), state:{...startState,index}}});
    const button = name => page.getByRole('button',{name,exact:true});
    const read = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)).state, key);
    async function fit() {
      const body = page.getByTestId('phone-page-body');
      await body.waitFor();
      await page.waitForFunction(() => {
        const node = document.querySelector('[data-testid="phone-page-body"]');
        return node && node.clientHeight > 0 && node.scrollHeight <= node.clientHeight + 3;
      });
    }
    async function visit(target) {
      await page.evaluate(() => document.fonts.ready);
      const back = page.getByTestId('phone-page-back');
      const next = page.getByTestId('phone-page-next').getByRole('button');
      for (let attempt=0; attempt<3; attempt++) {
        // Frame initially renders all blocks after a phase change; onLayout then paginates them.
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        if (!await target.isVisible()) {
          for (let i=0; i<10 && await back.isVisible() && await back.isEnabled(); i++) await back.click();
        }
        for (let i=0; i<12 && !await target.isVisible(); i++) {
          if (await next.isVisible()) await next.click(); else await page.waitForTimeout(100);
        }
        await target.waitFor();
        await fit();
        // A control found before measurement may now be on a different part.
        if (await target.isVisible()) {
          assert.equal(await page.getByTestId('phone-page-fallback').count(), 0, 'no fallback on a phone');
          return;
        }
      }
      assert.fail('control was not reachable after measured pagination');
    }
    const click = async name => { const b=button(name); await visit(b); await b.click(); };
    try {
      await page.goto(new URL('/lesson/velocity-graph', origin).href);
      await button('Close the lesson').waitFor();
      await visit(button('Check estimate'));
      assert.ok(await page.getByText(lesson.challenge.prompt).isVisible(), 'compare the widths with the question in view');
      await click('Check estimate');
      await visit(page.getByText(/Which width leaves less space/));
      await click('1 s strips'); await click('Check estimate');
      await visit(button('Add its size'));
      assert.ok(await page.getByText(/area below zero count/).isVisible(), 'the sign question must stay with its controls');
      await click('Add its size');
      await visit(page.getByText(/cart is moving backwards/));
      await click('Subtract its size');
      const entry = page.getByRole('textbox', {name:'Estimated displacement in metres'});
      await page.waitForTimeout(200);
      assert.equal(await entry.count(), 1, 'No displacement entry: a prediction alone reveals the signed estimate');
      await visit(entry);
      const chart = page.getByRole('img',{name:/at 1 s.*3 m.s.*at 3 s.*-5 m.s/});
      assert.ok(await chart.isVisible(), 'sample readings must be alongside the estimate');
      assert.ok(await button('Check displacement').isDisabled());
      assert.equal(await button('Why?').count(), 0);
      assert.equal(await page.getByText(/−6\s+m/).count(), 0);
      const shot = async name => {
        if (process.env.QA_SHOTS) await page.screenshot({path:join(process.env.QA_SHOTS, 'velocity-' + width + '-' + name + '.png')});
      };
      await shot('estimate');
      await click('Show method hint');
      await visit(page.getByText(/mean of each pair/));
      assert.ok(await chart.isVisible() && await entry.isVisible(), 'keep the hint with the graph and input');
      assert.equal(await button('Why?').count(),0);
      assert.equal(await page.getByText(/−6\s+m/).count(),0);
      await shot('hint');
      await click('Hide method hint');
      await entry.fill('16');
      await click('Check displacement');
      await visit(page.getByText(/distance, not displacement/).last());
      await shot('distance');
      assert.equal(await page.getByText(/−6\s+m/).count(),0);
      await click('Try again');
      assert.equal(await entry.inputValue(), '16');
      await entry.fill('-8');
      await click('Check displacement');
      await visit(page.getByText(/2\s+s strips/).last());
      await click('Why?');
      const why = page.getByRole('dialog',{name:'Why?'});
      await why.getByText(/3.5.*1.5/).waitFor();
      await why.getByText(/2.5.*8.5/).waitFor();
      await why.getByText(/−6\s+m/).waitFor();
      await shot('working');
      await why.getByRole('button', {name:'Hide explanation'}).click();
      await click('Try again');
      await entry.fill('6');
      await click('Change sign');
      assert.equal(await entry.inputValue(), '-6');
      await click('Check displacement');
      await visit(button('Read the gaps'));
      await shot('correct');
      await click('Read the gaps');
      assert.equal(await page.getByText(/displacement under the curve is about/).count(), 0);
      await visit(button('Check prediction'));
      assert.equal(await button('Check prediction').isEnabled(), false);
      for (const [name, cue] of [['The errors cancel',/Compare the gaps at 1 s and 3 s/], ['Not negative enough',/At 3 s, compare the dashed edge/]]) {
        await click(name); await click('Check prediction');
        await visit(page.getByText(cue));
        await visit(page.getByRole('img',{name:/With 2 second strips.*3 s the dashed edge reads -6 m\/s/}));
        assert.equal(await page.getByText(/displacement under the curve is about/).count(),0);
      }
      await click('Too negative');
      assert.equal(await page.getByText(/Both errors make/).count(),0,'choosing alone never settles an answer');
      await click('Check prediction');
      await visit(page.getByText(/Both errors make/)); await visit(page.getByText(/displacement under the curve is about/));
      const saved = await read();
      assert.equal(saved.index, index); assert.deepEqual(saved.outcomes, {}); assert.deepEqual(saved.wrong, {});
      await click('Continue');
      assert.deepEqual(errors.filter(s => !s.includes('Minified React error #418')), []);
      console.log(`PASS ${width}×${height}: width, sign, four-strip estimate, unscored retries, signed bias, final comparison and Continue`);
    } finally { await page.close(); }
  }
} finally { await browser.close(); }
