// Restore real, optional challenge drafts. No student profile or remote URL is used.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { lessons } from '../../src/content/lessons.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';
import { applyEnergy, parseEnergyDraft } from '../../src/lesson/energy/energy-draft.ts';
import { applyWire, parseWireDraft } from '../../src/lesson/materials/wire-draft.ts';
import { changeGate, parseGate } from '../../src/lesson/momentum/gate-draft.ts';
import { applyContact, parseContactDraft } from '../../src/lesson/forces/contact-draft.ts';
import { changeTrace, parseTrace } from '../../src/lesson/fluids/fall-trace.ts';
import { model } from '../../src/physics/panel-forces.ts';
import { parseDirectionDraft } from '../../src/physics/force-direction.ts';

const origin = new URL(process.argv[2] || 'http://127.0.0.1:8493/');
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(origin.hostname));
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const bad = 'Not quite', ok = 'Correct', shown = 'Answer shown', invalid = 'Check the format';
const panel = { drawing: { G: model.G }, checked: true, model: false };
const cart = { ...parseDirectionDraft(), stage: 'check', prediction: 'east', entries: {a:'1.5', v:'-0.75', turn:'2.5'} };
const wrong = { ...cart, entries: { ...cart.entries, a: '-1.5' } };
const fixtures = [
  ['free-body', 'panel-diagram', [[bad,panel],[ok,{...panel,drawing:model}],[shown,{...panel,model:true}]]],
  ['f-ma', 'force-direction', [
    ['Net force correct',{...parseDirectionDraft(),stage:'predict'}],
    [null,{...parseDirectionDraft(),stage:'predict',prediction:'east'}],
    [bad,wrong],[ok,cart],[shown,{...wrong,stage:'solution'}]]],
  ['normal-reaction', 'contact-pair', ['hand','rear'].map(choice =>
    [choice === 'hand' ? bad : ok, [{choice}, 'check'].reduce(applyContact, parseContactDraft())])],
  ['collisions', 'missing-gate', [[bad,'0.60'],[ok,'1.2'],[shown,'0.60','reveal']].map(([label,raw,...rest]) =>
    [label,['start',{raw},'check',...rest].reduce(changeGate,parseGate())])],
  ['power', 'energy-ledger', [[bad,'34'],[ok,'75'],[invalid,'2.5 J'],[shown,'34','show']].map(([label,a,...rest]) =>
    [label,[{a},'check',...rest].reduce(applyEnergy,parseEnergyDraft())])],
  ['viscosity', 'viscosity-trace', [[bad,'both'],[ok,'S'],[shown,'both','reveal']].map(([label,raw,...rest]) =>
    [label,['start',{raw},'check',...rest].reduce(changeTrace,parseTrace())])],
  ['strain-energy', 'wire-test', [
    [bad,[{raw:'2'},'check']], [ok,[{raw:'3'},'check']],
    [invalid,[{raw:'3'},'check','next',{raw:'xyz'},'check']],
    [shown,[{raw:'2'},'check','show','close']],
  ].map(([label,steps]) => [label,steps.reduce(applyWire,parseWireDraft())])],
];
const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM});
const errors = [];
let count = 0;
try {
  for (const [width,height] of [[320,568],[1366,768]]) {
    const mobile = width === 320;
    const page = await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,
      reducedMotion:mobile?'reduce':'no-preference',colorScheme:mobile?'dark':'light'});
    page.on('pageerror', e => errors.push(e.message));
    page.setDefaultTimeout(7500);
    if (mobile) await page.route(/lesson\//, async route => {
      const response = await route.fetch();
      const body = (await response.text()).replace('</head>', '<style>*{-webkit-text-size-adjust:150%!important;text-size-adjust:150%!important}</style></head>');
      await route.fulfill({response,body});
    });
    await page.goto(origin.href);
    for (const [id,step,entries] of fixtures) for (const [label,draft] of entries) {
      const key = 'progress/v2/'+id;
      const lesson = lessons[id];
      const index = itemsOf(lesson).findIndex(i=>i.screen?.id===step);
      assert.ok(index>0);
      const state = {...startState,index,picks:{[step]:JSON.stringify({v:1,...draft})}};
      await page.evaluate(({key,value})=>localStorage.setItem(key,JSON.stringify(value)),
        {key,value:{v:2,lessonId:id,revision:lesson.progressRevision,state,updatedAt:1704200000000}});
      await page.goto(new URL('lesson/'+id+'?from=home',origin).href);
      await page.getByTestId('lesson-step-'+id+'-'+step).waitFor({state:'attached'});
      await page.evaluate(()=>document.fonts.ready);
      await page.waitForTimeout(mobile?230:430);
      const badge=page.getByTestId('button-verdict').filter({visible:true});
      const actual=await badge.allTextContents();
      const tag=width+' '+step+' '+label;
      if (process.env.QA_SHOTS) await page.screenshot({path:process.env.QA_SHOTS+'/'+tag+'.png'});
      if (label === null) {
        assert.deepEqual(actual, [], 'An unsubmitted prediction is not a verdict');
      } else if (actual.length!==1 || actual[0]!==label) {
        errors.push(tag+' found '+JSON.stringify(actual)+' '+(await page.locator('body').innerText()).slice(-102));
        continue;
      }
      const hit=label===null || await badge.evaluate(b=>{
        const button=b.closest('[role=button],button');
        const r=b.getBoundingClientRect();
        const c=button.getBoundingClientRect();
        return r.height>0 && r.width>0 && r.y>=c.y-1 && r.bottom<=c.bottom+1 && r.x>=c.x-1 &&
          r.right<=c.right+1 && c.y>=0 && c.bottom<=innerHeight+1 && c.height>=44 &&
          button.getAttribute('aria-describedby')!==null &&
          (button.getAttribute('aria-disabled')==='true' ||
            [0.2,0.5,0.8].every(y=>button.contains(document.elementFromPoint(c.x+c.width/2,c.y+c.height*y))));
      });
      if (!hit) errors.push(tag+' badge out of bounds');
      const saved=await page.evaluate(k=>JSON.parse(localStorage[k]).state,key);
      for (const field of ['index','outcomes','marks','wrong','picks']) assert.deepEqual(saved[field],state[field],tag+' '+field);
      count++;
    }
    await page.close();
  }
} finally { await browser.close(); }
assert.deepEqual(errors,[]);
console.log('PASS custom challenge actions and unmodified saved work:',count);
