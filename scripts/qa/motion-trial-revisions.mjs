// The four local counterexamples must not turn a prediction into a grade.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { lessons } from '../../src/content/lessons.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8599');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(origin.hostname));
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const specs = [
  ['average-speed','average-rule',['Use the race data','Test a delayed run'],'Higher','Lower','Run with the wait', 'Original run. 8 s','4 s at the gate. 12 s','Try the steps'],
  ['distance-direction','endpoint-vector',['Draw the displacement','Predict a shortcut'],'Both','Distance only','Try the shortcut','Original detour. 20 m','Shorter detour. 16 m','Choose a direction'],
  ['position-graph','read-slope',['4 m','Check','Try a slower run'],'Twice as steep','Half as steep','Plot the second run','4-second run. 2 m/s','8-second run. 1 m/s','Look for a stop'],
  ['velocity-graph','turn',['Right of start','Check prediction','Find the return area','Compare the totals','Try a stronger return'],'West of start','At the start','Overlay the new return','Smaller return area. +4 m','Matching areas. 0 m','Check the reasoning'],
];
const shots = process.env.QA_SHOTS;
if (shots) mkdirSync(shots,{recursive:true});
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
try {
  for (const [width, height] of [[320,568],[390,844]]) for (const [id, step, actions, wrong, right, run, pre, result, onward] of specs) {
    if (process.env.QA_TRIAL_ID && id !== process.env.QA_TRIAL_ID) continue;
    const reduced = id === 'velocity-graph' || width === 320;
    const context = await browser.newContext({ viewport: { width,height }, hasTouch:true,isMobile:true,
      colorScheme:width===320?'dark':'light',reducedMotion:reduced?'reduce':'no-preference' });
    const page = await context.newPage();
    page.setDefaultTimeout(7500);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const lesson = lessons[id];
    const index = itemsOf(lesson).findIndex(i => i.kind==='screen' && i.screen.id===step);
    const key = 'progress/v2/'+id;
    const marks = {[id+'-historical']: [1,2]};
    await page.addInitScript(({key,lessonId,revision,index,marks,state}) => localStorage.setItem(key,
      JSON.stringify({v:2,lessonId,revision,updatedAt:12345,state:{...state,index,marks}})),
      {key,lessonId:id,revision:lesson.progressRevision,index,marks,state:startState});
    const role = (role, name) => page.getByRole(role,{name,exact:true}).filter({visible:true}).last();
    const button = name => role('button',name);
    const read = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)),key);
    const part = page.getByTestId('phone-page-next').getByRole('button');
    const reach = async (target) => {
      for (let i=0;i<4;i++) {
        if (await target.isVisible()) return;
        if (await part.isVisible()) await part.tap();
        else await target.waitFor();
      }
      await target.waitFor();
    };
    const tap = async label => {
      const b = button(label);
      // The physical page can settle after a state change. If the intended
      // action has moved behind Next part, turn the page a learner can see.
      for (let i=0;i<4;i++) {
        await reach(b);
        try { await b.tap({timeout:1500}); return; }
        catch (error) {
          if (!await part.isVisible() || label==='Next part') throw error;
          await part.tap();
        }
      }
      await b.tap();
    };
    try {
      await page.goto(new URL('/lesson/'+id+'?from=learn',origin).href);
      await page.getByRole('button',{name:'Close the lesson',exact:true}).waitFor();
      const checkpoint=await read();
      for (const action of actions) await tap(action);
      await reach(role('img',pre));
      assert.equal(await role('img',result).count(),0,'Result cannot be read before the prediction');
      if (shots) await page.screenshot({path:shots+'/'+width+'-'+id+'-predict.png'});
      if(await button(run).isVisible()) assert.equal(await button(run).isDisabled(),true);
      await tap(width===320?wrong:right);
      await tap(run);
      await reach(role('img',result));
      const response = page.getByText(width===320?'You chose: '+wrong:'Your prediction fits',{exact:true}).filter({visible:true});
      await reach(response);
      if (shots) {
        if (!reduced) await page.waitForTimeout(330);
        await page.screenshot({path:shots+'/'+width+'-'+id+'.png'});
      }
      assert.equal(await page.getByTestId('phone-page-indicator').count(),0,'The new result must fit with its evidence');
      const original=button('Show original'), change=button('Show change');
      const blocks = label => role('img',label).locator('svg rect').evaluateAll(nodes =>
        nodes.map(node => [Number(node.getAttribute('x')),Number(node.getAttribute('width'))]));
      const delayed = id === 'average-speed' ? await blocks(result) : [];
      await tap('Show original');
      assert.ok(await role('img',pre).isVisible());
      assert.equal(await role('img',result).count(),0);
      assert.ok(await response.isVisible(),'The learner’s prediction and verdict must not reset');
      assert.ok(await change.isVisible());
      if (id === 'average-speed') {
        const moving = await blocks(pre);
        assert.equal(delayed.length,3);
        assert.equal(moving.length,2);
        assert.deepEqual(moving,delayed.slice(0,2),'A stop adds time on the same scale');
        assert.equal(delayed[2][1],moving[1][1],'The second leg still takes 4 s');
      }
      await tap('Show change');
      assert.ok(await role('img',result).isVisible());
      assert.ok(await original.isVisible());
      assert.equal(await page.getByTestId('phone-page-fallback').count(),0);
      assert.deepEqual(await read(),checkpoint,'Ungraded comparison cannot write a mark or a draft');
      await tap(onward);
      await page.waitForFunction(({key,index})=>JSON.parse(localStorage.getItem(key))?.state?.index===index+1,{key,index});
      assert.deepEqual((await read()).state.marks,checkpoint.state.marks);
      assert.deepEqual(errors,[]);
      console.log('PASS',width,id,step,width===320?'disproved':'confirmed');
    } catch (error) {
      console.error(JSON.stringify({id,width,text:(await page.locator('body').innerText()).slice(-800),errors}));
      if (shots) await page.screenshot({path:shots+'/'+width+'-'+id+'-failed.png'});
      throw error;
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
