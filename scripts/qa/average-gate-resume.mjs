// Disposable browser context; fixture supplies only the previously reached formula.
// All subsequent checkpoints are created by real UI actions and reopened from Home.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { lessons } from '../../src/content/lessons.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8431');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(origin.hostname));
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM});
const lesson = lessons['average-speed'], key = 'progress/v2/average-speed';
const index = itemsOf(lesson).findIndex(i => i.kind === 'screen' && i.screen.id === 'average-rule');
const prior = { ...startState, index, outcomes: { turn:'assisted' }, marks:{turn:[0,1]}, wrong:{turn:['mean']} };
try {
  for (const [width,height,reducedMotion] of [[1200,820,'reduce'],[390,844,'no-preference']]) {
    const c = await browser.newContext({viewport:{width,height},reducedMotion});
    const p = await c.newPage(); p.setDefaultTimeout(7500);
    const errors = []; p.on('pageerror', e => errors.push(e.message));
    const b = name => p.getByRole('button',{name,exact:true});
    const click = async label => { try { await b(label).click(); } catch(e) { console.error(label, await p.locator('body').innerText()); throw e; } };
    const scene = p.getByTestId('gate-wait-scene');
    // Simulate legacy profile/data only once so reload really tests persisted writes.
    await p.addInitScript(({key,revision,state}) => {
      if (sessionStorage.getItem('seeded-gate-test')) return;
      sessionStorage.setItem('seeded-gate-test','1');
      localStorage.setItem('app-tour/v2','done');
      localStorage.setItem('app-guide/v1','done');
      localStorage.setItem('profile/v1',JSON.stringify({onboarded:true,exam:null}));
      localStorage.setItem(key,JSON.stringify({v:2,lessonId:'average-speed',revision,state,updatedAt:Date.now()}));
      localStorage.setItem('runs/v1/average-speed','[{"at":12,"ms":2710,"marks":{"photo-speed-si":[0,1]}}]');
      localStorage.setItem('progress/v2/another-seat',JSON.stringify({v:2,lessonId:'another-seat',state:{...state,index:1,outcomes:{},wrong:{},marks:{}},updatedAt:1}));
    }, {key,revision:lesson.progressRevision,state:prior});
    const otherSeed = () => p.evaluate(()=>localStorage.getItem('progress/v2/another-seat'));
    const leave = async () => {
      await click('Close the lesson'); await click('Leave');
      // After a full reload the native router may return to Learn instead of
      // the old Home history entry. Reach Home from the real tab bar.
      await p.getByRole('tab',{name:'Home',exact:true}).click();
      await b('Continue').waitFor();
    };
    const again = async () => { await leave(); await click('Continue'); };
    await p.goto(origin.href);
    const untouched = await otherSeed();
    await click('Continue'); await click('Use the race data'); await click('Test a delayed run'); await scene.waitFor();
    await again();
    await scene.or(b('Use the race data')).waitFor();
    if (await b('Use the race data').isVisible()) throw new Error('REPRO: Home Continue returned to formula instead of Cart A at the gate.');
    await scene.waitFor(); assert.ok(await b('Run with the wait').isDisabled());
    await click('Higher'); await p.reload(); await scene.waitFor();
    assert.equal(await b('Higher').getAttribute('aria-pressed'),'true');
    assert.ok(await b('Run with the wait').isEnabled());
    await click('Run with the wait');
    if (reducedMotion !== 'reduce') {
      await click('Pause');
      const clock = await scene.getAttribute('aria-label');
      await again(); assert.equal(await scene.getAttribute('aria-label'),clock);
      await click('Resume');
      // Opening the leave dialog during real playback must bookmark its clock;
      // returning must not silently finish the prediction while away.
      await b('Pause').waitFor();
      await again();
      await b('Resume').waitFor(); assert.match(await scene.getAttribute('aria-label'),/^Clock at /);
      await click('Resume'); await click('Show result');
    }
    await b('Show original').waitFor(); await click('Show original');
    await leave(); await p.reload(); await click('Continue');
    await b('Show change').waitFor();
    assert.equal(await scene.getAttribute('aria-label'),'Original run. 8 s');
    await p.getByText('You chose: Higher',{exact:true}).waitFor(); await click('Show change');
    assert.equal(await scene.getAttribute('aria-label'),'4 s at the gate. 12 s');
    await click('Try the steps');
    await p.waitForFunction(([k,i])=>JSON.parse(localStorage.getItem(k)).state.index===i+1,[key,index]);
    const snapshot = await p.evaluate(k=>({state:JSON.parse(localStorage.getItem(k)).state,
      runs:localStorage.getItem('runs/v1/average-speed'),other:localStorage.getItem('progress/v2/another-seat')}),key);
    assert.deepEqual(snapshot.state.marks,prior.marks); assert.deepEqual(snapshot.state.outcomes,prior.outcomes);
    assert.deepEqual(snapshot.state.wrong,prior.wrong); assert.deepEqual(snapshot.state.picks,prior.picks);
    assert.equal(snapshot.state.averageRule,undefined);
    assert.equal(snapshot.other,untouched);
    assert.equal(snapshot.runs,'[{"at":12,"ms":2710,"marks":{"photo-speed-si":[0,1]}}]');
    assert.deepEqual(errors,[]); console.log('PASS',width,'Home gate, reload choice, completed result, grades and unrelated drafts');
    await c.close();
  }
} finally { await browser.close(); }
