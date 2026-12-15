import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { lessons } from '../../src/content/lessons.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';

const origin = new URL(process.argv[2] || 'http://127.0.0.1:8297');
assert.ok(['localhost','127.0.0.1'].includes(origin.hostname));
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const lesson = lessons['one-clock'], key = 'progress/v2/one-clock';
const index = itemsOf(lesson).findIndex(i => i.kind === 'screen' && i.screen.id === 'challenge');
assert.ok(index >= 0);
const b = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM});
try {
  for (const [width,height] of [[320,568],[390,844]]) {
    const page = await b.newPage({viewport:{width,height},colorScheme:width===320?'dark':'light',
      isMobile:true,hasTouch:true,reducedMotion:width===320?'reduce':'no-preference'});
    page.setDefaultTimeout(7500);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const btn = name => page.getByRole('button',{name,exact:true});
    const closeExplanation = async () => {
      const overlay = page.getByTestId('answer-explanation');
      await overlay.getByRole('button', {name:'Hide explanation',exact:true}).tap();
      await overlay.waitFor({state:'hidden'});
    };
    const goto = () => page.goto(new URL('/lesson/one-clock',origin).href);
    const inspect = async () => {
      await page.evaluate(() => document.fonts.ready.then(() => new Promise(resolve =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)))));
      await page.waitForFunction(() => {
        const body = document.querySelector('[data-testid=phone-page-body]');
        return body?.clientHeight > 0 && body.scrollHeight <= body.clientHeight + 1 &&
          !document.querySelector('[data-testid=phone-page-fallback]') && document.documentElement.scrollWidth <= innerWidth;
      });
    };
    async function reach(target) {
      await inspect();
      for (let i=0; i<5 && !await target.isVisible(); i++) {
        const next = page.getByTestId('phone-page-next').getByRole('button').or(btn('View next part'));
        if (!await next.isVisible()) break;
        await next.tap(); await inspect();
      }
      await target.waitFor();
    }
    const tap = async label => {
      const node = btn(label);
      await reach(node);
      const box = await node.boundingBox();
      assert.ok(box && box.height>=44 && box.y + box.height <= height+1, label + ' needs a complete target');
      await node.tap();
    };
    const shot = async name => {
      if (!process.env.QA_PASS_SHOTS) return;
      await page.waitForTimeout(330);
      await page.screenshot({path:process.env.QA_PASS_SHOTS + '/' + width + '_' + name + '.png'});
    };
    const state = () => page.evaluate(key=>JSON.parse(localStorage.getItem(key)).state,key);
    try {
      await page.addInitScript(({key,index,state,revision}) => {
        if(sessionStorage.twopassFixture)return;
        sessionStorage.twopassFixture='1';
        localStorage.setItem('prefs/v1',JSON.stringify({mode:'system', sound:false,haptics:false}));
        localStorage.setItem(key,JSON.stringify({v:2,lessonId:'one-clock',revision,updatedAt:Date.now(),state:{...state,index}}));
      },{key,index,state:{...startState,outcomes:{base:'independent'}},revision:lesson.progressRevision});
      await goto();
      await btn('Close the lesson').waitFor();
      const original = page.getByRole('textbox',{name:'Horizontal displacement relative to the carriage'});
      await reach(original);
      for (const invalid of ['no number', '0 s']) {
        await original.fill(invalid);
        await inspect();
        assert.ok(await btn('Check answer').isDisabled(), invalid);
        assert.equal(await btn('Why?').count(), 0);
        assert.equal(await btn('Try two passes').count(), 0);
      }
      const carriageResult = page.getByTestId('answer-feedback-panel');
      await original.fill('2.4 m');
      await tap('Check answer');
      await carriageResult.getByRole('heading', {name:'Not quite', exact:true}).waitFor();
      await inspect(); await shot('train-miss');
      assert.doesNotMatch(await carriageResult.innerText(), /answer is|\b0\s*m\b/, 'A first miss must not reveal the answer');
      assert.equal(await btn('Why?').count(),0);
      assert.equal(await btn('Try two passes').count(),0);
      const view = camera => page.getByRole('img',{name:new RegExp(camera+' view.*halfway','i')});
      await view('Platform').waitFor();
      assert.equal(await btn('Replay').count(),width===320 ? 0 : 1);
      await page.getByText('Your prediction: 2.4 m', {exact:true}).waitFor();
      await tap('Carriage');
      await view('Carriage').waitFor();
      await inspect(); await shot('carriage-midpoint');
      await tap('Try again');
      await reach(original);
      assert.equal(await original.inputValue(),'2.4 m');
      await original.fill('2.400');
      assert.ok(await btn('Check answer').isDisabled(), 'The same wrong value cannot be resubmitted');
      if (width === 390) {
        await original.fill('1.2 m');
        await tap('Check answer');
        await view('Platform').waitFor();
        await tap('Why?');
        await page.getByTestId('answer-explanation').getByText(/carriage frame/).waitFor();
        await closeExplanation();
        await tap('Try again');
        await reach(original);
        assert.equal(await original.inputValue(),'1.2 m');
      }
      await original.fill('0 m');
      await tap('Check answer');
      await page.getByTestId('answer-feedback-panel').getByRole('heading',{name:'Correct',exact:true}).waitFor();
      await page.getByRole('img',{name:/Platform view.*landing/i}).waitFor();
      await inspect(); await shot('platform-landing');
      assert.equal(await page.getByTestId('phone-page-indicator').count(),0);
      if (width === 390) {
        const picture = page.getByRole('img',{name:/Platform view.*landing/i});
        const centre = async () => picture.locator('svg circle').last().evaluate(ball => {
          const box = ball.getBoundingClientRect();
          return [box.x + box.width/2, box.y + box.height/2];
        });
        const end = await centre();
        await tap('Replay');
        const early = await centre();
        assert.ok(early[0] < end[0] - 25 && early[1] < end[1] - 25, 'Replay starts at the release point');
        await page.getByText('Landing',{exact:true}).waitFor();
        const final = await centre();
        assert.ok(final.every((v,i)=>Math.abs(v-end[i]) < 1),'No jump at the frozen endpoint');
      }
      await tap('Carriage');
      await page.getByRole('img',{name:/Carriage view.*landing/i}).waitFor();
      await inspect(); await shot('carriage-landing');
      await tap('Why?');
      await page.getByTestId('answer-explanation').getByText(/carriage frame/).waitFor();
      await closeExplanation();
      await tap('Try two passes');
      const path = page.getByRole('img',{name:/two crossings at the same height/i});
      await path.waitFor();
      await inspect();
      assert.ok(await btn('0.50 s').isVisible() && await btn('1.50 s').isVisible(), 'Both roots must appear on the diagram page');
      assert.equal(await btn('Why?').count(),0);
      assert.doesNotMatch(await page.locator('body').innerText(),/6\.0 m|vertical velocity is negative/);
      await shot('two-pass-pick');
      await tap('0.50 s'); await tap('Check time');
      const panel = page.getByTestId('answer-feedback-panel');
      await panel.getByRole('heading',{name:'Not quite',exact:true}).waitFor();
      await panel.getByText(/upward/).last().waitFor();
      await inspect();
      const ascent = page.getByRole('img',{name:/0\.50\s*s.*vertical velocity is \+5 metres per second/});
      assert.ok(await ascent.isVisible(), 'The checked crossing explains the miss on the same page');
      await shot('wrong-pass');
      await tap('Try again');
      await tap('1.50 s'); await tap('Check time');
      await panel.getByRole('heading',{name:'Correct',exact:true}).waitFor();
      await panel.getByRole('button',{name:'Why?',exact:true}).tap();
      const explanation = page.getByTestId('answer-explanation');
      await explanation.getByText(/\+5\s*m\/s.*−5\s*m\/s/s).waitFor();
      await explanation.getByRole('button',{name:'Hide explanation',exact:true}).tap();
      await tap('Use the descending time');
      const distance = page.getByRole('textbox',{name:'Distance on the descending pass'});
      await reach(distance);
      for (const invalid of ['2 s', 'test']) {
        await distance.fill(invalid);
        await inspect();
        assert.ok(await btn('Check distance').isDisabled(), invalid);
        assert.equal(await btn('Why?').count(), 0);
      }
      for (const [value, cue] of [['2 m', /first crossing/], ['60', /Multiply the horizontal speed/]]) {
        await reach(distance);
        await distance.fill(value);
        await tap('Check distance');
        await panel.getByRole('heading',{name:'Not quite',exact:true}).waitFor();
        await panel.getByText(cue).last().waitFor();
        if (value !== '2 m') assert.equal(await panel.getByText(/first crossing/).count(),0);
        await tap('Try again');
        await reach(distance);
        assert.ok(await btn('Check distance').isDisabled(), 'change your reading before retrying');
      }
      await reach(distance); await distance.fill('6');
      await tap('Check distance');
      await panel.getByRole('heading',{name:'Correct',exact:true}).waitFor();
      await inspect(); await shot('descending-distance');
      assert.deepEqual((await state()).outcomes,{base:'independent'});
      assert.deepEqual((await state()).marks ?? {},{});
      await tap('Continue');
      await page.waitForFunction(({key,index})=>JSON.parse(localStorage.getItem(key)).state.index===index+1,{key,index});
      assert.deepEqual((await state()).outcomes,{base:'independent'});
      assert.deepEqual(errors,[]);
      console.log('PASS',width,'original challenge, ascending miss, vertical Why, horizontal follow-through, unchanged grades');
    } catch(e) {console.error(width,(await page.locator('body').innerText()).slice(0,1000));throw e;}
    finally {await page.close();}
  }
} finally {await b.close();}
