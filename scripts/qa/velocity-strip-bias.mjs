import assert from 'node:assert/strict';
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
    const page = await browser.newPage({ viewport: {width,height}, colorScheme, reducedMotion: 'reduce' });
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
        if (await target.isVisible()) return;
      }
      assert.fail('control was not reachable after measured pagination');
    }
    const click = async name => { const b=button(name); await visit(b); await b.click(); };
    try {
      await page.goto(new URL('/lesson/velocity-graph', origin).href);
      await button('Close the lesson').waitFor();
      await click('Check estimate');
      await visit(page.getByText('Look at the gap between each dashed edge and the curve. Which width leaves less out?'));
      await click('1 s strips'); await click('Check estimate');
      await click('Subtract its size');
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
      console.log(`PASS ${width}×${height}: width, sign, two unscored retries, signed bias, final comparison and Continue`);
    } finally { await page.close(); }
  }
} finally { await browser.close(); }
