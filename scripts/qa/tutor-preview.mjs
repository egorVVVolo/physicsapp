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
  for (const [width, height] of [[320,568],[390,844],[1280,800]]) {
    const page = await browser.newPage({ viewport: {width,height}, reducedMotion:'reduce', colorScheme:width===320?'dark':'light' });
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(({id, revision, index}) => {
      if (sessionStorage.seeded) return;
      sessionStorage.seeded = '1';
      localStorage.setItem('prefs/v1',JSON.stringify({mode:'system', sound:false,haptics:false}));
      localStorage.setItem('progress/v2/'+id,JSON.stringify({v:2,lessonId:id,revision,updatedAt:Date.now(),state:{index,outcomes:{},wrong:{},picks:{},finished:false,activeMs:1,lastAt:null}}));
    },{id:lesson.id,revision:lesson.progressRevision,index});
    const button = name => page.getByRole('button',{name,exact:true});
    const box = name => page.getByRole('textbox',{name,exact:true});
    const body = page.locator('body');
    const storage = () => page.evaluate(() => JSON.stringify([localStorage,sessionStorage,location.href]));
    const grade = () => page.evaluate(id=>{ const { index, outcomes, wrong, picks } = JSON.parse(localStorage.getItem('progress/v2/'+id)).state; return { index, outcomes, wrong, picks }; },lesson.id);
    const visit = async target => {
      const next = page.getByTestId('phone-page-next').getByRole('button').or(button('View next part'));
      const back = button('Previous part');
      await page.evaluate(async () => {
        await document.fonts.ready;
        // Let wrapped text and measured Frame parts settle before deciding
        // which controls are actually on the current page.
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      });
      const turn = async control => {
        if (!await control.isVisible() || !await control.isEnabled()) return false;
        // A newly measured Frame can remove its pager between these two calls.
        try { await control.click({ timeout: 350 }); }
        catch (error) { if (error.name !== 'TimeoutError') throw error; }
        return true;
      };
      for (let i=0;i<5 && !await target.isVisible();i++) if (!await turn(back)) break;
      for (let i=0;i<8 && !await target.isVisible();i++) {
        if (!await turn(next)) await page.waitForTimeout(100);
      }
      await target.waitFor();
    };
    const leaveTutor = async () => {
      const target = button('Back to lesson');
      // The measured Frame can replace its footer with Next part while SVG
      // and the cue settle. Use the actual pager, not an off-page click.
      for (let tries = 0; tries < 3; tries++) {
        await visit(target);
        try {
          await target.click({ timeout: 500 });
          return;
        } catch (error) {
          if (error.name !== 'TimeoutError' || tries === 2) throw error;
          if (!new URL(page.url()).pathname.includes('tutor-attempt')) return;
        }
      }
    };
    await page.goto(new URL('/learn',origin).href);
    await page.getByRole('tab',{name:'Practice', exact:true}).click();
    await page.getByRole('button',{name:/^Tutor\b/}).click();
    await page.getByTestId('tutor-afterimage').waitFor();
    assert.ok(await button('Self-check a question').isVisible(), 'Both entry choices fit without paging');
    assert.ok(await button('Braking example').isVisible(), 'Braking example fits without paging');
    assert.ok(await button('Try Step Clinic').isVisible(), 'Step Clinic fits without paging');
    await button('Self-check a question').click();
    const editor=box('Your question or working');
    await visit(editor);
    assert.equal(await button('Show prompts').isEnabled(),false);
    await editor.fill('TEST_PASTED_HOMEWORK: A runner moves west.');
    if (width < 400) {
      // Model the visual viewport resize of a soft keyboard. The layout
      // viewport itself stays put; the field and the action must stay usable.
      const keyboard = width === 320 ? 250 : 310;
      await page.evaluate(px=>{
        Object.defineProperty(visualViewport,'height',{value:innerHeight-px,configurable:true});
        visualViewport.dispatchEvent(new Event('resize'));
      },keyboard);
      await page.waitForFunction(()=> {
        const input=document.querySelector('textarea');
        const go=[...document.querySelectorAll('[role="button"]')].find(el=>el.textContent==='Show prompts');
        return input && go && [input,go].every(el=>{
          const rect=el.getBoundingClientRect();
          return rect.top>0 && rect.height>0 && rect.bottom<=visualViewport.height &&
            el.contains(document.elementFromPoint(rect.x+rect.width/2,rect.bottom-6));
        });
      });
      assert.equal(await page.getByTestId('phone-page-fallback').count(),0,'Editor requires scrolling above keyboard');
      await page.evaluate(()=>{delete visualViewport.height;visualViewport.dispatchEvent(new Event('resize'));});
    }
    await visit(button('Show prompts'));await button('Show prompts').click();
    // Discard can also start on the prompts page. Keeping the draft must return
    // to the actual editor instead of leaving the student on a truncated preview.
    await visit(button('Discard draft'));await button('Discard draft').click();
    await button('Keep editing').click();
    await visit(editor);
    assert.equal(await editor.inputValue(), 'TEST_PASTED_HOMEWORK: A runner moves west.');
    await visit(button('Show prompts'));await button('Show prompts').click();
    await visit(button('What am I trying to find?'));await button('What am I trying to find?').click();
    await page.getByTestId('tutor-cue').waitFor();
    await visit(button('Choose another prompt'));await button('Choose another prompt').click();
    await visit(button('Why does this step work?'));await button('Why does this step work?').click();
    await page.getByTestId('tutor-cue').waitFor();
    assert.ok(!(await storage()).includes('TEST_PASTED_HOMEWORK'));
    assert.ok(!(await body.innerText()).includes('6.9 m/s'));
    await visit(button('Edit draft'));await button('Edit draft').click();
    assert.match(await editor.inputValue(),/TEST_PASTED_HOMEWORK/);
    await page.keyboard.press('Escape');
    await button('Keep editing').click();
    assert.match(await editor.inputValue(),/TEST_PASTED_HOMEWORK/);
    await visit(button('Discard draft'));await button('Discard draft').click();
    await page.getByRole('heading',{name:'Discard your draft?',exact:true}).waitFor();
    await button('Discard draft').click();
    await button('Self-check a question').click();
    assert.equal(await editor.inputValue(),'');
    await editor.fill('TEST_PASTED_HOMEWORK: This stays on this screen');
    await page.goBack({waitUntil:'commit'});
    await button('Keep editing').click();
    assert.match(await editor.inputValue(),/TEST_PASTED_HOMEWORK/);
    await page.goBack({waitUntil:'commit'});
    await page.getByRole('heading',{name:'Discard your draft?',exact:true}).waitFor();
    await button('Discard draft').click();
    assert.ok(!(await storage()).includes('TEST_PASTED_HOMEWORK'));
    await page.waitForURL(/\/revise\/?$/);
    await page.goto(new URL('/lesson/'+lesson.id,origin).href);
    const answer=box('Value and unit');
    await visit(button('Build a formula'));
    await button('Build a formula').click();
    const radical=page.getByRole('radio',{name:/equals square root/});
    await visit(radical);await radical.click();
    await visit(box('Displacement in m'));
    await box('Initial velocity in m/s').fill('8');
    await box('Acceleration in m/s²').fill('2');
    await box('Displacement in m').fill('4');
    await visit(button('Calculate'));await button('Calculate').click();
    await visit(answer);assert.equal(await answer.inputValue(),'8.9 m/s');
    assert.equal(await button('Review with Tutor').count(),0);
    await button('Check answer').click();
    await page.getByRole('heading',{name:'Not correct · 0/1',exact:true}).waitFor();
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const before = await grade();
    await visit(button('Review with Tutor'));await button('Review with Tutor').click();
    await page.getByTestId('tutor-formula').waitFor();
    assert.match(await page.getByTestId('tutor-formula').innerText(),/8\.9 m\/s/);
    assert.ok(!(await body.innerText()).includes('6.9 m/s'));
    await visit(button('Check the signs'));await button('Check the signs').click();
    await page.getByTestId('tutor-cue').waitFor();
    assert.ok(!(await body.innerText()).includes('6.9 m/s'));
    await leaveTutor();
    await page.waitForURL(new URL('/lesson/'+lesson.id,origin).href);
    await page.getByRole('heading',{name:'Not correct · 0/1', exact:true}).waitFor();
    // The checked verdict can place the answer on another measured part.
    // Verify the exact mounted input state without changing the learner's page.
    const returnedAnswer = page.getByRole('textbox',{name:'Value and unit',exact:true,includeHidden:true});
    assert.equal(await returnedAnswer.inputValue(),'8.9 m/s');
    assert.deepEqual(await grade(),before);
    await button('Why?').click();
    const explanation = page.getByTestId(width<=600 ? 'answer-explanation' : 'answer-feedback-panel');
    await explanation.getByText(/6\.9\s+m\/s/).waitFor();
    await page.goto(new URL('/tutor-attempt',origin).href);
    await page.waitForURL(/\/tutor$/);
    await button('Self-check a question').waitFor();
    await page.goto(new URL('/lesson/'+lesson.id,origin).href);
    await page.evaluate(({ id,revision,index }) => { localStorage.setItem('progress/v2/'+id,JSON.stringify({v:2,lessonId:id,revision,updatedAt:Date.now(),state:{index,outcomes:{},wrong:{},picks:{},finished:false,activeMs:1,lastAt:null}})); }, {id:lesson.id,revision:lesson.progressRevision,index});
    await page.reload();
    await visit(answer);await answer.fill('6.9 m/s');
    await button('Check answer').click();
    await page.getByRole('heading',{name:'Correct · 1/1',exact:true}).waitFor();
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await visit(button('Review with Tutor'));await button('Review with Tutor').click();
    await visit(button('Flip the axis'));await button('Flip the axis').click();
    await page.getByRole('heading',{name:'Flip the axis',exact:true}).waitFor();
    await page.getByText('Positive: right',{exact:true}).waitFor();
    await button('Flip the axis').click();
    await page.getByText('Positive: left',{exact:true}).waitFor();
    assert.ok(!(await page.locator('[data-testid="tutor-motion-print"]').innerText()).includes('6.9'));
    await button('Flip the axis').click();
    await page.getByText('Positive: right',{exact:true}).waitFor();
    await leaveTutor();
    await page.waitForURL(new URL('/lesson/'+lesson.id,origin).href);
    await page.getByRole('heading',{name:'Correct · 1/1',exact:true}).waitFor();
    assert.equal((await grade()).outcomes.gate,'independent');
    assert.deepEqual(errors,[]);
    console.log(`PASS ${width}×${height}: Practice → Tutor, private draft, context, no spoiler, return, original Why`);
    await page.close();
  }
} finally { await browser.close(); }
