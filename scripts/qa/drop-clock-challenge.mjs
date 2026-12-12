import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { freeFall as lesson } from '../../src/content/motion/modelling.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';

const origin = new URL(process.argv[2] || 'http://127.0.0.1:8574');
assert.ok(['localhost','127.0.0.1'].includes(origin.hostname), 'use a disposable local browser');
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const snap = (page, name) => process.env.QA_SHOTS ? page.screenshot({path: process.env.QA_SHOTS + '/' + name + '.png'}) : undefined;
const index = itemsOf(lesson).findIndex(i => i.kind === 'screen' && i.screen.kind === 'challenge');
assert.ok(index >= 0);
try {
  for (const [width, height, colorScheme, prediction] of [[320,568,'dark','Unchanged'], [390,844,'light','Higher']]) {
    const page = await browser.newPage({ viewport: {width,height}, colorScheme, isMobile:true, hasTouch:true, reducedMotion:'reduce' });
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
    const url = new URL('/lesson/'+lesson.id, origin).href;
    async function fit() {
      await page.waitForFunction(() => {
        const node = document.querySelector('[data-testid="phone-page-body"]');
        return node && node.clientHeight > 0 && node.scrollHeight <= node.clientHeight + 3;
      });
      assert.equal(await page.getByTestId('phone-page-fallback').count(),0);
    }
    async function reach(node) {
      await page.evaluate(() => document.fonts.ready);
      for (let k=0; k<2; k++) {
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        if (!await node.isVisible()) {
          const back = page.getByTestId('phone-page-back');
          for (let j=0;j<12 && await back.isVisible() && await back.isEnabled(); j++) await back.click();
        }
        for (let j=0; j<12 && !await node.isVisible(); j++) {
          const next = page.getByTestId('phone-page-next').getByRole('button').or(button('View next part'));
          if (await next.isVisible()) await next.click(); else await page.waitForTimeout(100);
        }
        await node.waitFor(); await fit();
        if (await node.isVisible()) return;
      }
      assert.fail('control not reachable after measured pagination');
    }
    const click = async name => {
      const node = button(name); await reach(node);
      const box = await node.boundingBox();
      assert.ok(box && box.height>=44 && box.y+box.height<=height+1 && box.x>=-1 && box.x+box.width<=width+1, name);
      await node.click();
    };
    async function go() {
      await page.goto(url); await button('Close the lesson').waitFor();
    }
    try {
      await go();
      await reach(page.getByRole('img',{name:/Elapsed time.*0.60 s.*0.40 s/})); await snap(page, width+'-intervals');
      await reach(button('Check prediction'));
      assert.equal(await button('Check prediction').isEnabled(),false);
      await click(prediction);
      assert.equal(await page.getByTestId('answer-feedback-panel').count(),0);
      assert.equal(await page.getByLabel(/22.5 metres per second squared/).count(),0);
      await click('Check prediction'); await reach(page.getByLabel(/22.5 metres per second squared/)); await snap(page, width+'-prediction');
      await page.getByTestId('answer-feedback-panel').getByText(prediction==='Higher'?'Correct':'Not quite',{exact:true}).first().waitFor();
      await click('Why?'); await button('Back to lesson').click(); await click('Test a fix');
      await reach(page.getByRole('img',{name:/Drop distance.*1.80 m.*1.60 m/}));
      await click('Measure from the late start'); await click('Check fix'); await reach(page.getByLabel(/20.0 metres per second squared/));
      await click('Try another fix'); await click('Start timing at release'); await click('Check fix');
      await reach(page.getByLabel(/10.0 metres per second squared/));
      assert.ok(await button('Continue').isVisible());
      assert.ok(await button('Try a light gate').isVisible(),'The optional gate and Continue share the checked repair page');
      await snap(page,width+'-gate-opt-in');
      await click('Try a light gate');
      const beam = page.getByRole('img',{name:/lower edge.*upper edge.*12\.2 cm.*0\.020 s/i});
      const field = page.getByRole('textbox',{name:'Mean speed while the beam is blocked'});
      await reach(field); assert.ok(await beam.isVisible());
      assert.ok(await page.getByText(/lower edge.*1\.80\s+m.*beam/i).isVisible(), 'The distance to the beam belongs to the lower edge');
      assert.equal(await button('Check speed').isEnabled(),false);
      assert.equal(await page.getByText(/6\.1\s+m\/s/).count(),0);
      await snap(page,width+'-gate-card');
      await field.fill('6.1 s'); await click('Check speed'); await reach(field);
      await page.getByText(/Use m\/s/).waitFor(); await snap(page,width+'-gate-unit');
      assert.equal(await page.getByText('m/s',{exact:true}).count(),0,'An explicit unit replaces the printed suffix');
      assert.equal(await page.getByTestId('answer-feedback-panel').count(),0);
      await field.fill('90'); await click('Check speed');
      const panel = page.getByTestId('answer-feedback-panel');
      await panel.getByText(/before the timer starts/).last().waitFor();
      assert.equal(await panel.getByText(/6\.1\s+m\/s/).count(),0);
      await snap(page,width+'-gate-mismatch');
      await click('Try again'); await field.fill('610 m/s'); await click('Check speed');
      await panel.getByText(/centimetres/).last().waitFor(); await click('Try again');
      await field.fill('6'); await click('Check speed');
      await panel.getByText(/first breaks/).last().waitFor(); await click('Try again');
      await field.fill(width === 320 ? '6,1' : '6.10 m/s'); await click('Check speed');
      await panel.getByText('Correct',{exact:true}).first().waitFor();
      assert.equal(await page.getByText('m/s',{exact:true}).count(),width===320 ? 1 : 0);
      assert.ok(await page.getByRole('img',{name:/lower edge travels 12\.2 cm/}).isVisible());
      await snap(page,width+'-gate-correct');
      await click('Why?'); await page.getByText(/0\.122.*0\.020.*6\.1\s+m\/s/).first().waitFor();
      await button('Back to lesson').click();
      const challengeState = await read();
      assert.equal(challengeState.index,index);
      assert.deepEqual(challengeState.outcomes,{}); assert.deepEqual(challengeState.picks,{});
      await click('Continue');
      await page.waitForFunction(({key,index}) => JSON.parse(localStorage.getItem(key)).state.index===index+1,{key,index});
      let saved=await read(); assert.deepEqual(saved.outcomes,{}); assert.deepEqual(saved.wrong,{}); assert.deepEqual(saved.picks,{});
      await page.evaluate(k => {sessionStorage.removeItem('seeded'); localStorage.removeItem(k);},key);
      await go(); await click('Higher'); await click('Check prediction'); await click('Test a fix');
      await click('Start timing at release'); await click('Check fix'); await click('Continue');
      await page.waitForFunction(({key,index}) => JSON.parse(localStorage.getItem(key)).state.index===index+1,{key,index});
      await page.evaluate(k => {sessionStorage.removeItem('seeded'); localStorage.removeItem(k);},key);
      await go(); await click('One hint'); await reach(page.getByText('Both timers stop at the gate. Which part of the fall did the late timer miss?',{exact:true})); await click('Skip challenge');
      await page.waitForFunction(({key,index}) => JSON.parse(localStorage.getItem(key)).state.index===index+1,{key,index});
      saved=await read(); assert.deepEqual(saved.outcomes,{}); assert.deepEqual(saved.picks,{});
      assert.deepEqual(errors, []);
      console.log(`PASS ${width}×${height}: clock intervals, prediction, Why?, both repairs, light-gate comparison, three trap retries, direct Continue and optional Skip; no grade or persisted choice.`);
    } finally { await page.close(); }
  }
} finally { await browser.close(); }
