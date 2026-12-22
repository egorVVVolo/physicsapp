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
// Infer elapsed time from the moving hand, not React state. The two cars
// share the 36 m axis; only the delayed one stops between 4 and 8 s.
async function positions(page, film = false) {
  return page.getByTestId('gate-wait-scene').evaluate(async (scene, film) => {
    const get = suffix => scene.querySelector('[data-testid="gate-wait-' + suffix + '"]');
    const cartX = id => get(id + '-cart').transform.baseVal.getItem(0).matrix.e;
    const gate = +get('gate').getAttribute('x1'), end = +get('finish').getAttribute('x1');
    const start = gate - (end - gate) / 2;
    const metres = id => (cartX(id) - start) * 36 / (end - start);
    const until = performance.now() + 7000, frames = [];
    do {
      await new Promise(requestAnimationFrame);
      const t = (+get('clock-hand').getAttribute('x1') - 101) / 14;
      const wait = (+get('elapsed').getAttribute('x2') - +get('elapsed').getAttribute('x1')) / 14;
      frames.push([t, metres('original'), metres('delayed'), wait, document.querySelector('[data-testid="gate-wait-cue"]')?.textContent]);
      if (t >= 12 - 0.0001) break;
    } while (film && performance.now() < until);
    return frames;
  }, film);
}

function verifyPositions(frames, expected) {
  let previous = 0;
  const seen = [0, 0, 0];
  for (const [t, a, b, wait, cue] of frames) {
    assert.ok(t >= previous - 0.0001 && t <= 12.0001, 'Shared clock must be monotone');
    const leg = t < 4 ? 0 : t < 8 ? 1 : 2;
    if (t > previous) seen[leg]++;
    const cart = t < 4 ? 3 * t : Math.min(36, 12 + 6 * (t - 4));
    const delayed = t < 4 ? 3 * t : t <= 8 ? 12 : 12 + 6 * (t - 8);
    assert.ok(Math.abs(a - cart) < 0.02 && Math.abs(b - delayed) < 0.02,
      'Both positions follow the clock, including the wait: ' + [t,a,b]);
    assert.ok(Math.abs(wait - Math.max(0, Math.min(4, t - 4))) < 0.02, 'Only stopped seconds enter the stripe');
    if (cue && t < 11.95 && (frames.length === 1 || (t % 4) > 0.4)) {
      assert.match(cue, [/Watch/, /stops at 12/, /moving again/][leg], 'Caption follows the observed stage');
    }
    previous = t;
  }
  assert.ok(Math.abs(previous - expected) < 0.01, 'Observed time ' + previous + ' vs ' + expected);
  if (frames.length > 1) assert.ok(seen.every(n => n > 8), 'Three moving phases, not a still');
}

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
      await page.goto(new URL(origin.pathname.replace(/\/$/,'')+'/lesson/'+id+'?from=learn',origin).href);
      await page.getByRole('button',{name:'Close the lesson',exact:true}).waitFor();
      const checkpoint=await read();
      for (const action of actions) await tap(action);
      await reach(role('img',pre));
      assert.equal(await role('img',result).count(),0,'Result cannot be read before the prediction');
      if (shots) await page.screenshot({path:shots+'/'+width+'-'+id+'-predict.png'});
      if(await button(run).isVisible()) assert.equal(await button(run).isDisabled(),true);
      await tap(width===320?wrong:right);
      await tap(run);
      if (id === 'average-speed' && !reduced) {
        await tap('Pause');
        await reach(button('Resume'));
        const held = await positions(page);
        await page.waitForTimeout(180);
        assert.deepEqual(await positions(page), held, 'Pausing holds both carts and the clock');
        await tap('Resume');
        const film = await positions(page, true);
        assert.ok(film.length > 24, 'The comparison runs in time');
        verifyPositions(film, 12);
      }
      await reach(role('img',result));
      const response = page.getByText(width===320?'You chose: '+wrong:'Your prediction fits',{exact:true}).filter({visible:true});
      await reach(response);
      if (shots) {
        if (!reduced) await page.waitForTimeout(330);
        await page.screenshot({path:shots+'/'+width+'-'+id+'.png'});
      }
      assert.equal(await page.getByTestId('phone-page-indicator').count(),0,'The new result must fit with its evidence');
      const original=button('Show original'), change=button('Show change');
      if (id === 'average-speed') {
        verifyPositions(await positions(page),12);
        if (reduced) {
          await tap('Replay');
          verifyPositions(await positions(page),4);
          await tap('Next snapshot');
          verifyPositions(await positions(page),8);
          await tap('Next snapshot');
          verifyPositions(await positions(page),12);
        }
      }
      await tap('Show original');
      assert.ok(await role('img',pre).isVisible());
      assert.equal(await role('img',result).count(),0);
      assert.ok(await response.isVisible(),'The learner’s prediction and verdict must not reset');
      assert.ok(await change.isVisible());
      if (id === 'average-speed') verifyPositions(await positions(page),8);
      await tap('Show change');
      assert.ok(await role('img',result).isVisible());
      assert.ok(await original.isVisible());
      assert.equal(await page.getByTestId('phone-page-fallback').count(),0);
      const latest = await read();
      if (id === 'average-speed') {
        // Only this step promises to resume its nested scene. The bookmark
        // and save/open timestamps may change, never any assessed state.
        assert.deepEqual(latest.state.averageRule, { phase: 'result', picked: width === 320 ? 'higher' : 'lower', original: false });
        assert.ok(latest.updatedAt >= checkpoint.updatedAt && Number.isFinite(latest.state.lastAt));
        assert.deepEqual(latest, { ...checkpoint, updatedAt: latest.updatedAt,
          state: { ...checkpoint.state, lastAt: latest.state.lastAt, averageRule: latest.state.averageRule } });
      } else {
        const [kind,picked] = {
          'distance-direction': ['route', width===320 ? 'both':'distance'],
          'position-graph': ['slope', width===320 ? 'double':'half'],
          'velocity-graph': ['areas', width===320 ? 'past':'start'],
        }[id];
        assert.deepEqual(latest.state.stillTrial, {kind, phase:'observed', picked, original:false});
        assert.ok(latest.updatedAt >= checkpoint.updatedAt && Number.isFinite(latest.state.lastAt));
        assert.deepEqual(latest, { ...checkpoint, updatedAt: latest.updatedAt,
          state: { ...checkpoint.state, lastAt: latest.state.lastAt, stillTrial: latest.state.stillTrial } });
      }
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
