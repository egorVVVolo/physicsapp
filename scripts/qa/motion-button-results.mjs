// Run against a local Expo web export (use the /physicsapp/ base, including trailing slash).
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { lessons } from '../../src/content/lessons.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8290/physicsapp/');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(origin.hostname));
const browser = await chromium.launch({executablePath: process.env.PLAYWRIGHT_CHROMIUM});
const cases = [
  ['adding-vectors', 'scaled-route', ['Resultant length', 'Angle anticlockwise from east'], ['4.6', '139'], ['4.1', '221']],
  ['one-clock', 'tray-transfer', ['Time to reach tray height', 'Horizontal distance at tray height'], ['0.335', '0.804'], ['0.33', '0.792']],
  ['motion-workout', 'same-speed-or-place', ['Time at the same speed', 'Time at the same place again'], ['3', '6'], ['6', '3']],
  ['position-graph', 'sled-tangent', ['Velocity at 4 seconds in metres per second'], ['4'], ['2']],
];
const grades = ['Not quite', 'Partly correct', 'Correct'];
let done = 0;
try {
  for (const [width, height] of [[320,568], [1024,600]]) {
    for (const [id, skill, fields, right, wrong] of cases) {
      for (const score of [0,1,2]) {
        const lesson = lessons[id];
        const page = await browser.newPage({viewport: {width,height}, hasTouch: width < 600,
          isMobile: width < 600, colorScheme: width < 600 ? 'dark' : 'light', reducedMotion: 'reduce'});
        page.setDefaultTimeout(9000);
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));
        const seed = {v:2, lessonId:id, revision:lesson.progressRevision, updatedAt:Date.now(),
          state:{...startState,index:itemsOf(lesson).findIndex(i => i.kind === 'screen' && i.screen.id === skill)}};
        const key = 'progress/v2/' + id;
        await page.addInitScript(({key,seed,finished}) => {
          if (sessionStorage.seeded) return;
          sessionStorage.seeded = '1';
          localStorage.setItem('prefs/v1', JSON.stringify({mode:'system', sound:false,haptics:false}));
          localStorage.setItem('course/v1', 'mechanics-materials');
          localStorage.setItem('finished/v1', JSON.stringify(finished));
          localStorage.setItem(key, JSON.stringify(seed));
        }, {key,seed,finished:Object.keys(lessons).filter(x=>x!==id)});
        const button = name => page.getByRole('button', {name,exact:true});
        async function reach(loc) {
          for (let i=0;i<12&&!await loc.isVisible();i++) {
            const next = page.getByTestId('phone-page-next').getByRole('button');
            if (await next.isVisible()) await next.click(); else await page.waitForTimeout(140);
          }
          await loc.waitFor();
        }
        try {
          await page.goto(new URL('lesson/'+id, origin).href);
          await button('Close the lesson').waitFor();
          await button('Skip the opening animation').waitFor({state:'hidden',timeout:12000});
          if (id === 'position-graph' && score === 2) {
            const handle = page.locator('[aria-label="Turn the line"]');
            await reach(handle); await handle.focus();
            for (let i=0;i<10;i++) await page.keyboard.press('ArrowUp');
            assert.match(await handle.getAttribute('aria-valuetext'), /16 metres/);
          }
          for (const [i,field] of fields.entries()) {
            const input = page.getByRole('textbox',{name:field,exact:true});
            await reach(input); await input.fill(i < score ? right[i] : wrong[i]);
          }
          const check = button(fields.length===2?'Check both readings':'Check answer');
          await reach(check);
          assert.equal(await check.getByTestId('button-verdict').count(),0);
          await check.click();
          const action = button('Continue');
          const badge = action.getByTestId('button-verdict');
          await badge.waitFor();
          assert.equal((await badge.textContent()).trim(), grades[score]);
          const label = await action.getAttribute('aria-describedby');
          assert.ok(label);
          assert.equal(await page.evaluate(label=>document.getElementById(label)?.textContent,label),grades[score]);
          assert.equal(await button('Why?').count(),1);
          const save = () => page.evaluate(key=>JSON.parse(localStorage.getItem(key)).state,key);
          const original = await save();
          assert.deepEqual(original.marks[skill], [score,2]);
          assert.equal(original.outcomes[skill], ['revealed','assisted','independent'][score]);
          await page.reload();
          await button('Close the lesson').waitFor();
          await badge.waitFor();
          assert.equal((await badge.textContent()).trim(), grades[score]);
          const restored = await save();
          for (const kind of ['marks','outcomes','picks','wrong']) assert.deepEqual(restored[kind],original[kind]);
          assert.deepEqual(errors,[]);
          done++;
          console.log(width,id,score,'pass');
        } finally { await page.close(); }
      }
    }
  }
} finally { await browser.close(); }
console.log(done,'motion measurement verdicts inside bottom actions, with preserved receipts after reload');
