const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { lessons } = require('../../src/content/lessons.ts');
const { itemsOf, startState } = require('../../src/session/logic.ts');
const base = new URL(process.argv[2] || 'http://127.0.0.1:8130');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(base.hostname));
const lesson = lessons['constant-acceleration'];
const index = itemsOf(lesson).findIndex(item => item.kind === 'screen' && item.screen.id === 'area-rule');
const key = 'progress/v2/' + lesson.id;
const saved = { v: 2, lessonId: lesson.id, revision: lesson.progressRevision,
  state: { ...startState, index }, updatedAt: 1 };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || process.env.CHROMIUM_PATH });
  try {
    for (const [width, height, colorScheme] of [[320,568,'dark'], [390,844,'light']]) {
      const p = await b.newPage({ viewport: {width,height},colorScheme,reducedMotion:'reduce',isMobile:true,hasTouch:true });
      const errors = []; p.on('pageerror', e => errors.push(e.message));
      p.setDefaultTimeout(7500);
      try {
        await p.addInitScript(({key,saved}) => {
          if (sessionStorage.getItem('area-bridge')) return;
          sessionStorage.setItem('area-bridge','1');
          localStorage.setItem(key,JSON.stringify(saved));
        },{key,saved});
        await p.goto(new URL('/lesson/'+lesson.id,base).href);
        const button = name => p.getByRole('button',{name,exact:true});
        await button('Try the other split').tap();
        await button('Remove time').tap();
        const title = p.getByRole('heading',{name:'Without time'});
        await title.waitFor();
        const derivation = p.getByRole('math',{name:/twice acceleration times displacement equals/i});
        const finish = p.getByRole('math',{name:/Final velocity squared equals initial/});
        const example = p.getByRole('math',{name:/eight metres forwards/});
        await derivation.waitFor(); await finish.waitFor(); await example.waitFor();
        await p.getByText('Multiply by 2a. Substitute v − u for at.',{exact:true}).waitFor();
        await p.getByTestId('phone-page-next').waitFor({state:'hidden',timeout:3000});
        const forward = button('Try it yourself'), back = button('Previous step'), fb=await forward.boundingBox();
        assert.ok(fb && fb.height>=44 && fb.y+fb.height<=height);
        assert.equal(await p.getByTestId('phone-page-next').isVisible(),false,'The derivation does not force an otherwise empty second page');
        await forward.tap({trial:true});
        for (const el of [derivation,finish,example]) {
          const r = await el.boundingBox();
          assert.ok(r && r.y+r.height <= fb.y, 'Formula stays readable above the action');
        }
        await back.tap();
        await p.getByRole('heading',{name:'Use the trapezium'}).waitFor();
        await button('Remove time').tap();
        await title.waitFor();
        const state = () => p.evaluate(key => JSON.parse(localStorage.getItem(key)).state,key);
        assert.equal((await state()).index,index);
        await forward.tap();
        await p.waitForFunction(({key,index}) => JSON.parse(localStorage.getItem(key)).state.index === index+1,{key,index});
        assert.deepEqual((await state()).outcomes,{});
        assert.deepEqual(errors,[]);
        console.log('PASS',width,'all three formulas, previous step, no overflow, no saved attempt changed by the explanation');
      } finally { await p.close(); }
    }
  } finally { await b.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
