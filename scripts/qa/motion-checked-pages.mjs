// Run from the checkout: node <path>/motion-checked-pages.mjs http://127.0.0.1:8648 [root|model|flight|all] [--small]
// The active answer page alone can hide a clipped graph, table or question on a previous part.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { lessons } from '../../src/content/lessons.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8648');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(origin.hostname), 'use a disposable local browser');
const suites = {
  root: [
    ['average-speed','photo-speed-si','1.2 m/s',['0.6 m/s','1.6 m/s','2.4 m/s','1.2 m','8 m/s'], 'img'],
    ['transfer','rail-tangent','-2 m/s',['-1.25 m/s','0 m/s','2 m/s','8 m/s'], 'img'],
    ['transfer','fit-with-offset','8.5 m/s²',['4.25 m/s²','9.81 m/s²','11 m/s²']],
    ['motion-workout','cp1-raw-g','9.75 m/s²',['7.8 m/s²','4.9 m/s²','12 m/s²'], 'table'],
    ['motion-workout','beacon','−10 m',['−17.3 m','10 m'], 'img'],
    ['motion-workout','drop-data','9.8 m/s²',['4.9 m/s²']],
  ],
  model: [
    ['measuring-g','fit','9.8 m/s²',['4.9 m/s²','9.25 m/s²','10.5 m/s²'], 'img'],
    ['another-seat','camera-speed','6 m/s',['−6 m/s','1 m/s'], 'img'],
    ['another-seat','overtake','6 s',['4 s','3 s','10 s'], 'img'],
  ],
  flight: [
    ['adding-vectors','north-ref','9 km',['15.6 km','36 km'], 'img'],
    ['one-clock','range','2.8 m',['7 m','0.4 m','17.5 m'], 'img'],
  ],
};
const group = process.argv[3] || 'root';
const cases = group === 'all' ? Object.values(suites).flat() : suites[group];
assert.ok(cases, 'choose root, model, flight or all');
const sizes = [[320,568,'dark'], [390,844,'light']];
if (process.argv.includes('--small')) sizes.pop();
const failures = [];
let scenarios = 0, parts = 0;
const browser = await chromium.launch({executablePath: process.env.PLAYWRIGHT_CHROMIUM});
try {
  for (const [width, height, colorScheme] of sizes) for (const [id, q, answer, misses, role] of cases) {
    for (const input of [...misses, answer]) {
      const label = [width, id, q, input].join(' ');
      const page = await browser.newPage({viewport:{width,height}, colorScheme, hasTouch:true,
        isMobile:true,reducedMotion:width === 320 ? 'reduce' : 'no-preference'});
      page.setDefaultTimeout(7500);
      page.on('pageerror', e => failures.push(label+' '+e.message));
      const button = name => page.getByRole('button',{name,exact:typeof name === 'string'});
      const next = button(/^(Next part|View next part)$/);
      const back = button('Previous part');
      const body = page.getByTestId('phone-page-body');
      const field = page.getByRole('textbox',{name:'Value and unit'});
      const settle = () => page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r))));
      });
      const available = async el => await el.isVisible() && await el.isEnabled();
      async function reach(el) {
        for (let i=0;i<8;i++) {
          await settle();
          if (await el.isVisible()) return;
          if (await available(next)) await next.tap(); else await page.waitForTimeout(70);
        }
        await el.waitFor();
      }
      try {
        const transfer = id === 'transfer';
        if (!transfer) {
          const lesson = lessons[id];
          const index = itemsOf(lesson).findIndex(i=>i.kind==='screen' && i.screen.id===q && i.phase==='check');
          assert.ok(index >= 0);
          await page.addInitScript(({key,progress}) => {
            if (sessionStorage.seeded) return;
            sessionStorage.seeded = '1';
            localStorage.setItem(key,JSON.stringify(progress));
          }, {key:'progress/v2/'+id,progress:{v:2,lessonId:id,revision:lesson.progressRevision,
            updatedAt:Date.now(),state:{...startState,index}}});
        }
        await page.goto(new URL(transfer ? '/practice/transfer-'+q : '/lesson/'+id, origin).href);
        await button(transfer ? 'Leave the practice' : 'Close the lesson').waitFor();
        if (q === 'camera-speed') {
          await settle();
          await button('1 s').tap();
          await body.getByRole('img', { name: /Station view at 1 second/ }).waitFor();
          assert.ok(await field.isVisible(), 'Both speeds belong on the page with the question');
        }
        await reach(field);
        await field.fill(input);
        await reach(button('Check answer'));
        assert.equal(await button('Why?').count(),0);
        await button('Check answer').tap();
        await page.getByRole('heading',{name:input===answer ? 'Correct · 1/1' : 'Not correct · 0/1', exact:true}).waitFor();
        await settle();
        if (q === 'camera-speed') {
          assert.ok(await body.getByRole('img', { name: /Station view at 1 second/ }).isVisible(),
            'Keep the chosen instant in sight after checking');
          assert.ok(await field.isVisible());
          assert.equal(await page.getByTestId('phone-page-indicator').count(), 0);
        }
        for (let i=0;i<8 && await available(back);i++) { await back.tap(); await settle(); }
        assert.ok(!await available(back),'first part reachable');
        let sawField = false, sawEvidence = !role;
        for (let i=1;i<=8;i++) {
          await settle();
          const dimensions = () => body.evaluate(el=>({h:el.clientHeight,s:el.scrollHeight,
            fallback:!!el.querySelector('[data-testid="phone-page-fallback"]'), wide:el.scrollWidth>el.clientWidth+3}));
          const fits = d=>d.h>0 && d.s<=d.h+3 && !d.fallback && !d.wide;
          let d = await dimensions();
          if (!fits(d)) { await page.waitForTimeout(160); d=await dimensions(); }
          if (!fits(d)) failures.push(label+' part '+i+': '+JSON.stringify(d));
          if (await field.isVisible()) {
            sawField = true;
            assert.equal(await field.inputValue(),input);
            assert.equal(await field.isEditable(),false);
          }
          if (role && await body.getByRole(role).first().isVisible()) sawEvidence = true;
          parts++;
          if (!await available(next)) break;
          await next.tap();
        }
        assert.ok(!await available(next) && sawEvidence && sawField,'all evidence and the locked answer reachable');
        await button('Why?').tap();
        const why = page.getByTestId('answer-explanation');
        await why.waitFor(); await settle();
        const scroll = await why.evaluate(el=>[...el.querySelectorAll('div')].some(n=>
          /^(auto|scroll)$/.test(getComputedStyle(n).overflowY) && n.scrollHeight>n.clientHeight+3));
        if (scroll) failures.push(label+' Why needs scrolling');
        await why.getByRole('button', { name: 'Hide explanation', exact: true }).tap();
        await why.waitFor({state: 'hidden'});
        await button('Continue').waitFor();
        scenarios++;
      } catch (e) {
        failures.push(label+' '+e.message.slice(0,200));
      } finally { await page.close(); }
    }
  }
} finally { await browser.close(); }
console.log({group,scenarios,parts,failures});
assert.equal(failures.length,0);
