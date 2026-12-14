import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { anotherSeat as lesson } from '../../src/content/motion/modelling.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';

const origin = new URL(process.argv[2] || 'http://127.0.0.1:8584');
assert.ok(['localhost','127.0.0.1'].includes(origin.hostname), 'use a disposable local browser');
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const snap = (page, name) => process.env.QA_SHOTS ? page.screenshot({path: process.env.QA_SHOTS + '/' + name + '.png'}) : undefined;
const index = itemsOf(lesson).findIndex(i => i.kind === 'screen' && i.screen.kind === 'challenge');
assert.ok(index >= 0);
try {
  for (const [width, height, colorScheme] of [[320,568,'dark'], [390,844,'light']]) {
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
      const entry = page.getByRole('textbox',{name:'Signed velocity relative to the platform'});
      const panel = page.getByTestId('answer-feedback-panel');
      const film = camera => page.getByRole('img',{name:new RegExp('^'+camera+' camera:')});
      const solution = page.getByText('Add the camera’s ground velocity', {exact:false});
      await reach(button('Check answer'));
      assert.equal(await button('Check answer').isEnabled(),false);
      async function submit(value) {
        await reach(entry); await entry.fill(value);
        await click('Check answer');
      }
      await click('One hint');
      await submit('−3 s');
      // Concrete compact regression: Check may be on a different part from the field.
      // An invalid unit must bring the error and editable prediction into view without navigation.
      await page.getByText('Use m/s. You can also enter just the signed number.',{exact:true}).waitFor();
      assert.equal(await entry.isVisible(),true); assert.equal(await entry.inputValue(),'−3 s');
      await submit('west');
      await page.getByText('Enter a signed number, for example +1 or −1.',{exact:true}).waitFor();
      assert.equal(await entry.isVisible(),true);
      assert.equal(await panel.count(),0); assert.equal(await film('Cart').count(),0);
      assert.equal(await solution.count(),0);
      await entry.fill('+2 m/s');
      assert.equal(await page.getByText(/Enter a signed number/).count(),0);
      assert.equal(await entry.evaluate(n=>n.nextElementSibling?.innerText),undefined,'no repeated unit');
      await click('Check answer');
      await panel.getByRole('heading',{name:'Not quite'}).waitFor();
      await panel.getByText(/That is the cart camera’s reading/, {exact:false}).last().waitFor();
      assert.equal(await solution.count(),0);
      await reach(film('Cart'));
      assert.ok(await button('Platform camera').isVisible(), 'Switch camera without leaving the film');
      await snap(page,width+'-cart');
      await click('Platform camera'); await reach(film('Platform'));
      assert.match(await film('Platform').getAttribute('aria-label'), /cart has gone farther west/i);
      await snap(page,width+'-platform');
      await click('Cart camera'); await reach(film('Cart'));
      await click('Why?'); await solution.waitFor(); await button('Back to lesson').click();
      await click('Try again'); await reach(entry); assert.equal(await entry.inputValue(),'+2 m/s');
      await reach(button('Check answer'));
      assert.ok(await button('Check answer').isDisabled());
      await submit('−3'); await panel.getByRole('heading',{name:'Correct'}).waitFor(); await click('Continue');
      await page.waitForFunction(({key,index}) => JSON.parse(localStorage.getItem(key)).state.index===index+1,{key,index});
      let saved=await read(); assert.deepEqual(saved.outcomes,{}); assert.deepEqual(saved.wrong,{}); assert.deepEqual(saved.picks,{});
      await page.evaluate(k=>{sessionStorage.removeItem('seeded');localStorage.removeItem(k);},key);
      await go(); await click('One hint');
      await reach(page.getByText('You have the relative velocity. What signed observer velocity must you add to get back to the platform?',{exact:true}));
      assert.equal(await film('Cart').count(),0); await click('Skip challenge');
      await page.waitForFunction(({key,index})=>JSON.parse(localStorage.getItem(key)).state.index===index+1,{key,index});
      saved=await read(); assert.deepEqual(saved.outcomes,{}); assert.deepEqual(saved.wrong,{}); assert.deepEqual(saved.picks,{});
      assert.deepEqual(errors,[]);
      console.log(`PASS ${width}×${height}: input validation, independent prediction, two cameras, Why?, retry, Continue and optional Skip; no grade or persisted choice.`);
    } finally { await page.close(); }
  }
} finally { await browser.close(); }
