// Local Expo export; isolated storage for each branch of the free-fall lesson.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { lessons } from '../../src/content/lessons.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';
import { measureDrop } from '../../src/physics/free-fall-practical.ts';

const origin = new URL(process.argv[2] || 'http://127.0.0.1:8297');
assert.ok(['localhost','127.0.0.1'].includes(origin.hostname));
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const lesson = lessons['measuring-g'];
const key = 'progress/v2/' + lesson.id;
const indexOf = id => itemsOf(lesson).findIndex(i => i.kind === 'screen' && i.screen.id === id);
const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM});

async function test(width, height, id) {
  const page = await browser.newPage({viewport:{width,height}, hasTouch:true,isMobile:true,
    colorScheme:width===320?'dark':'light',reducedMotion:width===320?'reduce':'no-preference'});
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const button = name => page.getByRole('button',{name,exact:true});
  const fit = () => page.waitForFunction(() => {
    const body = document.querySelector('[data-testid=phone-page-body]');
    return body?.clientHeight > 0 && body.scrollHeight <= body.clientHeight + 1 &&
      !document.querySelector('[data-testid=phone-page-fallback]') && document.documentElement.scrollWidth <= innerWidth;
  });
  const settle = () => page.evaluate(() => document.fonts.ready.then(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(resolve)))));
  const tap = async label => {
    const target = button(label);
    const box = await target.boundingBox();
    assert.ok(box && box.height>=44 && box.y+box.height<=height+1, label + ' must be present on the active page');
    await target.tap(); await settle(); await fit();
  };
  const state = () => page.evaluate(key=>JSON.parse(localStorage.getItem(key)).state,key);
  const onPage = async (...nodes) => {
    await settle(); await fit();
    for (const target of nodes) {
      assert.ok(await target.isVisible(), 'Expected on the current page: ' + target);
      const box = await target.boundingBox();
      assert.ok(box && box.height > 0 && box.y + box.height <= height+1);
    }
  };
  const shot = async name => {
    if (!process.env.QA_G_SHOTS) return;
    await page.waitForFunction(() => document.querySelector('[data-testid=phone-page-body]')?.checkVisibility({opacityProperty:true}));
    await page.waitForTimeout(300);
    await page.screenshot({path:process.env.QA_G_SHOTS+'/'+width+'-'+name+'.png'});
  };
  const index = indexOf(id);
  assert.ok(index>=0);
  try {
    await page.addInitScript(({key,index,revision,state}) => {
      if(sessionStorage.cp1Fixture)return; sessionStorage.cp1Fixture='1';
      localStorage.setItem('prefs/v1',JSON.stringify({mode:'system', sound:false,haptics:false}));
      localStorage.setItem(key,JSON.stringify({v:2,lessonId:'measuring-g',revision,updatedAt:Date.now(),state:{...state,index}}));
    },{key,index,revision:lesson.progressRevision,state:startState});
    await page.goto(new URL('/lesson/measuring-g',origin).href);
    await button('Close the lesson').waitFor();
    await settle();
    const skip = button('Skip the opening animation');
    if(await skip.isVisible())await skip.tap();
    await skip.waitFor({state:'hidden',timeout:12000});
    if (id === 'apex') {
      const figure = page.getByRole('img',{name:/highest point/i});
      await onPage(figure,button('Zero'),button('Down'));
      const noGiveaway = async () => {
        assert.doesNotMatch(await page.locator('body').innerText(), /(?:0\.75|1\.25|\b1)\s+s\b/);
        assert.equal(await page.getByRole('img',{name:/(?:0\.75|1\.25|\b1) seconds?/}).count(),0);
      };
      await noGiveaway();
      await tap('Zero'); await tap('Check prediction');
      await onPage(page.getByText(/Which force is still acting/));
      await tap('Down'); await tap('Check prediction');
      await onPage(button('Before'), button('Top'), button('After'), figure);
      await noGiveaway(); await shot('apex');
      await tap('Before'); await onPage(page.getByRole('img',{name:/0.25 seconds before.*velocity points up.*acceleration points down/i}));
      await noGiveaway(); await shot('before-top');
      await tap('After'); await onPage(page.getByRole('img',{name:/0.25 seconds after.*velocity points down.*acceleration points down/i}));
      await noGiveaway(); await shot('after-top');
      assert.deepEqual((await state()).outcomes,{});
      if(!await button('Continue').isVisible()) await tap('Next part');
      await tap('Continue'); await page.waitForFunction(({key,index})=>JSON.parse(localStorage.getItem(key)).state.index===index+1,{key,index});
      assert.deepEqual((await state()).picks,{});
    } else if (id === 'axis') {
      const plot = page.getByTestId('cp1-practice-plot');
      const bad = page.getByTestId('cp1-origin-guide');
      const good = page.getByTestId('cp1-pair-guide');
      const arrow = page.getByRole('img',{name:/highest point.*acceleration points down/i});
      await onPage(arrow, button('Up positive'), button('Down positive'),button('Read the graph'));
      const initialArrow = await arrow.locator('svg path').last().getAttribute('d');
      await tap('Down positive');
      await onPage(arrow, arrow.getByText('a = +g'),button('Read the graph'));
      assert.equal(await arrow.locator('svg path').last().getAttribute('d'),initialArrow,'reversing the axis cannot reverse gravity');
      await shot('axis-down');
      await tap('Up positive');
      await onPage(arrow, arrow.getByText('a = −g'));
      await shot('axis-up');
      assert.deepEqual((await state()).picks,{});
      await tap('Read the graph');
      await onPage(plot, button('Origin and A'), button('A and B'), page.getByText(/0\.10\s+m.*release|release.*0\.10\s+m/i).last());
      assert.equal(await button('Check method').isEnabled(),false);
      await shot('method');
      await tap('Origin and A'); await tap('Check method');
      await onPage(plot, bad, button('A and B'), page.getByText(/dotted line.*(fit|origin)/i));
      assert.equal(await button('Origin and A').isEnabled(),false);
      assert.equal(await good.count(),0);
      assert.deepEqual((await state()).outcomes,{});
      await shot('wrong-origin');
      await tap('A and B'); await tap('Check method');
      await onPage(plot, good, button('Find g'), page.getByLabel(/Gradient equals 1\.00 metres divided by 0\.20 seconds squared/));
      assert.equal(await bad.count(),0);
      assert.deepEqual((await state()).outcomes,{});
      await shot('rise-over-run');
      await tap('Find g');
      await onPage(page.getByLabel(/g equals two times 5\.0.*10 metres per second squared/),button('Continue'));
      await shot('double-the-gradient');
      await tap('Continue'); await page.waitForFunction(({key,index})=>JSON.parse(localStorage.getItem(key)).state.index===index+1,{key,index});
      assert.deepEqual((await state()).outcomes,{});
      assert.deepEqual((await state()).wrong,{});
    } else if (id === 'experiment') {
      const apparatus = page.getByRole('img',{name:/clamp 0\.8 metres above the light gate/i});
      await onPage(apparatus,button('Release the ball'),page.getByText(/starts at release.*first beam break/));
      assert.equal(await page.getByText(/nearest 0\.001 s|rounds.*0\.001 s/).count(),0);
      await shot('ready-to-drop');
      await tap('Release the ball');
      const observed = measureDrop(.8).time.toFixed(3);
      await page.getByRole('img',{name:new RegExp('timer stopped at '+observed.replace('.','\\.')+' seconds')}).waitFor();
      await button('Reading recorded').waitFor();
      await fit(); await shot('recorded');
      const resolution = page.getByText(/rounds to the nearest 0\.001 s/);
      if (!await resolution.isVisible()) await tap('Next part');
      await onPage(resolution);
      await shot('reading-table');
      await page.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).state.picks.experiment,key);
      const recorded = (await state()).picks.experiment;
      await page.reload(); await button('Close the lesson').waitFor(); await button('Reading recorded').waitFor();
      assert.equal((await state()).picks.experiment,recorded);
      assert.deepEqual((await state()).outcomes,{});
    } else if (id === 'fit') {
      await onPage(page.getByRole('heading',{name:/calculate g.*fit points A and B/i}),button('Fitted line'));
      assert.equal(await button('Why?').count(),0);
      const entry = page.getByRole('textbox',{name:'Value and unit'});
      await entry.fill('9.8 m/s²'); await tap('Check answer');
      const panel = page.getByTestId('answer-feedback-panel');
      await panel.getByRole('heading',{name:'Correct · 1/1',exact:true}).waitFor();
      const answered = await state();
      await page.reload(); await panel.getByRole('heading',{name:'Correct · 1/1',exact:true}).waitFor();
      const restored = await state();
      for (const field of ['index','picks','outcomes','marks','wrong']) assert.deepEqual(restored[field],answered[field]);
      assert.equal(restored.outcomes.fit,'independent');
      // A checked plot may have a separate input page, but the full plot,
      // both tabs and the explanation must remain accessible together.
      await onPage(page.getByRole('img',{name:/Crosses are individual drops/}),button('Fitted line'),button('Recorded drops'));
      const why = panel.getByRole('button',{name:'Why?',exact:true});
      const box = await why.boundingBox();
      assert.ok(box && box.height>=44 && box.y+box.height<=height);
      await why.tap();
      const explanation = page.getByTestId('answer-explanation');
      await explanation.getByText(/Gradient = rise.*g = 2.*9\.8\s*m\/s²/s).waitFor();
      await explanation.getByRole('button',{name:'Hide explanation',exact:true}).tap();
      assert.equal((await state()).outcomes.fit,'independent');
      assert.deepEqual((await state()).marks,answered.marks);
    }
    assert.deepEqual(errors,[]);
    console.log('PASS',width,id);
  } catch(e) {console.error(width,id,await page.locator('body').innerText());throw e;}
  finally {await page.close();}
}
try {
  const filter = process.argv[3];
  for (const [width,height] of [[320,568],[390,844]])
    for (const id of ['apex','axis','experiment','fit'].filter(id=>filter===undefined||id===filter)) await test(width,height,id);
} finally {await browser.close();}
