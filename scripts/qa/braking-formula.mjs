import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { lessons } from '../../src/content/lessons.ts';
import { itemsOf } from '../../src/session/logic.ts';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8493');
assert.ok(['localhost','127.0.0.1'].includes(origin.hostname));
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const lesson = lessons['constant-acceleration'];
const index = itemsOf(lesson).findIndex(i => i.kind === 'screen' && i.screen.id === 'gate');
assert.ok(index >= 0);
try {
  for (const [width, height] of [[320,568],[390,844]]) {
    for (const correct of [false,true]) {
      const page = await browser.newPage({ viewport: { width,height }, reducedMotion: 'reduce', colorScheme: width===320?'dark':'light' });
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      page.setDefaultTimeout(7500);
      await page.addInitScript(({ id,revision,index }) => {
        if (sessionStorage.seeded) return;
        sessionStorage.seeded = '1';
        localStorage.setItem('prefs/v1',JSON.stringify({ mode:'system', sound:false,haptics:false }));
        localStorage.setItem('progress/v2/'+id,JSON.stringify({v:2,lessonId:id,revision,updatedAt:Date.now(),state:{index,outcomes:{},wrong:{},picks:{},finished:false,activeMs:1,lastAt:null}}));
      }, {id:lesson.id,revision:lesson.progressRevision,index});
      await page.goto(new URL('/lesson/'+lesson.id,origin).href);
      const button = name => page.getByRole('button',{name,exact:true});
      const box = name => page.getByRole('textbox',{name,exact:true});
      const answer = box('Value and unit');
      const check = button('Check answer');
      const build = button('Build a formula');
      const visit = async target => {
        const next = page.getByTestId('phone-page-next').getByRole('button');
        const back = page.getByTestId('phone-page-back');
        await page.evaluate(() => document.fonts.ready);
        for (let i=0;i<5 && !await target.isVisible() && await back.isVisible() && await back.isEnabled();i++) await back.click();
        for (let i=0;i<5 && !await target.isVisible();i++) {
          if (await next.isVisible()) await next.click();
          else await page.waitForTimeout(100);
        }
        await target.waitFor();
        const viewport = page.getByTestId('phone-page-body');
        assert.equal(await viewport.evaluate(el => el.scrollHeight > el.clientHeight + 3), false, 'no vertical overflow at default text size');
        const b = await target.boundingBox();
        assert.ok(b && b.x >= -1 && b.x+b.width<=width+1 && b.y+b.height<=height+1, 'target fits without scrolling');
      };
      const progress = () => page.evaluate(id=>JSON.parse(localStorage.getItem('progress/v2/'+id)).state,lesson.id);
      await visit(build);
      assert.equal(await check.isEnabled(),false);
      await build.click();
      const linear = page.getByRole('radio',{name:'v equals u plus a times t'});
      const radical = page.getByRole('radio',{name:/equals square root/});
      await visit(radical);
      assert.equal(await page.getByRole('radio').count(),3);
      assert.equal(await page.locator('[aria-checked=true]').count(),0);
      await page.getByTestId('math-fraction').waitFor();
      await page.getByTestId('math-radical').waitFor();
      assert.equal(await page.getByText(/6\.9\s+m\/s/).count(),0);
      await linear.click();
      await visit(box('Time in s'));
      await box('Initial velocity in m/s').fill('8');
      await box('Acceleration in m/s²').fill('-2');
      await box('Time in s').fill('3');
      await visit(button('Calculate'));await button('Calculate').click();
      await visit(answer);assert.equal(await answer.inputValue(),'2.0 m/s');
      assert.equal((await progress()).outcomes.gate,undefined);
      assert.equal((await progress()).wrong.gate,undefined);
      await build.click();
      await visit(button('Change equation'));await button('Change equation').click();
      await visit(radical);await radical.click();
      await visit(box('Displacement in m'));
      assert.equal(await box('Initial velocity in m/s').inputValue(),'8');
      if(!correct) await button('Toggle sign for acceleration').click();
      await box('Displacement in m').fill('4');
      await visit(button('Calculate'));await button('Calculate').click();
      await visit(answer);assert.equal(await answer.inputValue(),correct?'6.9 m/s':'8.9 m/s');
      assert.equal((await progress()).outcomes.gate,undefined);
      await check.click();
      await page.getByRole('heading',{name:correct?'Correct · 1/1':'Not correct · 0/1', exact:true}).waitFor();
      assert.equal((await progress()).outcomes.gate,correct?'independent':'revealed');
      if(!correct){
        await page.getByText('The cart slows down. Look at the positive direction of travel: should the acceleration point with it or against it?', { exact: true }).waitFor();
        assert.ok(!/6\.9\s+m\/s/.test(await page.locator('body').innerText()),'no correct number before Why');
        await button('Why?').click();
        await page.getByTestId('answer-explanation').getByText(/6\.9\s+m\/s/).waitFor();
        await page.getByTestId('answer-explanation').getByRole('button',{name:'Hide explanation', exact:true}).click();
      }
      await page.reload();
      await page.getByRole('heading',{name:correct?'Correct · 1/1':'Not correct · 0/1',exact:true}).waitFor();
      assert.equal(await build.count(),0);
      await button('Continue').click();
      await page.getByText(/A motion sensor records a curved/).waitFor();
      assert.deepEqual(errors,[]);
      console.log(`PASS ${width}×${height} ${correct?'right':'wrong sign'}: neutral choice, own arithmetic, separate check, preserved verdict, continue`);
      await page.close();
    }
  }
} finally { await browser.close(); }
