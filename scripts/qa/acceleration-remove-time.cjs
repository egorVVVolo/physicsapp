const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { lessons } = require('../../src/content/lessons.ts');
const { itemsOf, startState } = require('../../src/session/logic.ts');
const base = new URL(process.argv[2] || 'http://127.0.0.1:8130');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(base.hostname));
const lesson = lessons['constant-acceleration'];
const stepIndex = id => itemsOf(lesson).findIndex(item => item.kind === 'screen' && item.screen.id === id);
const index = stepIndex('area-rule');
const key = 'progress/v2/' + lesson.id;
const saved = { v: 2, lessonId: lesson.id, revision: lesson.progressRevision,
  state: { ...startState, index: stepIndex('strip') }, updatedAt: 1 };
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
        const noScroll = async () => {
          await p.waitForFunction(() => {
            const node = document.querySelector('[data-testid=phone-page-body]');
            return node?.clientHeight > 0 && node.scrollHeight <= node.clientHeight+1
              && !document.querySelector('[data-testid=phone-page-fallback]') && document.documentElement.scrollWidth <= innerWidth;
          });
          assert.equal(await p.getByTestId('phone-page-next').isVisible(), false);
        };
        const advance = async label => {
          const target = button(label);
          for (let i=0; i<5; i++) {
            await p.evaluate(() => document.fonts.ready.then(() => new Promise(resolve =>
              requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve))))));
            assert.equal(await p.getByTestId('phone-page-fallback').count(),0, label+' clipped');
            if (await target.isVisible()) return target.tap();
            if (await button('Next part').isVisible()) await button('Next part').tap();
          }
          assert.fail(label+' not reachable');
        };
        await p.getByRole('img',{name:/tug starts at zero metres/i}).waitFor();
        await noScroll();
        if (width===320) {
          await advance('Yes, it passes'); await advance('Check prediction');
          await p.getByText(/18 m/).waitFor();
        }
        await advance('No, it falls short');
        const lane = p.getByRole('img', {name:/tug starts at zero metres/i});
        const start = await lane.boundingBox();
        await advance('Check prediction');
        const arrival = p.getByRole('img',{name:/15 metres after 3 seconds/i});
        await arrival.waitFor();
        await noScroll();
        const end = await arrival.boundingBox();
        assert.ok(start && end && Math.abs(start.y - end.y) < 2, 'The track must stay still as the tug moves');
        await advance('Build the area under the trace.');
        await advance('Remove the extra area'); await advance('Write the rule');
        await advance('Continue');
        await p.getByRole('img',{name:/stripe above the trace.*15 metres/i}).waitFor();
        await noScroll();
        if (process.env.QA_SHOTS) await p.screenshot({path:process.env.QA_SHOTS+'/'+width+'-split-initial.png'});
        await button('Try the other split').tap();
        await p.getByRole('img',{name:/rectangle.*6 metres.*triangle.*9 metres/i}).waitFor();
        await noScroll();
        if (process.env.QA_SHOTS) await p.screenshot({path:process.env.QA_SHOTS+'/'+width+'-split-final.png'});
        await button('Remove time').tap();
        const verify = button('Check change');
        await verify.waitFor();
        const arrows = p.getByRole('img',{name:/start.*8.*end.*2.*forwards/i});
        assert.ok(await arrows.isVisible());
        assert.equal(await p.getByRole('img',{name:/change.*−6 m\/s/i}).count(),0);
        if (process.env.QA_SHOTS) await p.screenshot({path:process.env.QA_SHOTS+'/'+width+'-signed-prompt.png'});
        assert.equal(await verify.isEnabled(), false);
        assert.equal(await p.getByRole('math',{name:/Final velocity squared equals initial/}).count(),0);
        await noScroll();
        for (const label of ['+6 m/s', '−6 m/s', '+10 m/s']) {
          const box = await button(label).boundingBox();
          assert.ok(box && box.height>=44 && box.y + box.height <= height, label);
        }
        if (width === 320) {
          await button('+6 m/s').tap(); await verify.tap();
          await p.getByText(/slowing.*sign/i).waitFor(); await noScroll();
          await button('+10 m/s').tap(); await verify.tap();
          await p.getByText(/sum.*change/i).waitFor(); await noScroll();
          assert.equal(await button('Try it yourself').count(),0);
        }
        await button('−6 m/s').tap(); await verify.tap();
        await p.getByText(/2 − 8 = −6\s+m\/s/).waitFor(); await noScroll();
        assert.ok(await p.getByRole('img',{name:/change.*−6 m\/s/i}).isVisible());
        if (process.env.QA_SHOTS) await p.screenshot({path:process.env.QA_SHOTS+'/'+width+'-signed-change.png'});
        await button('Use the change').tap();
        const title = p.getByRole('heading',{name:'Without time'});
        await title.waitFor();
        const derivation = p.getByRole('math',{name:/twice acceleration times displacement equals/i});
        const finish = p.getByRole('math',{name:/Final velocity squared equals initial/});
        const example = p.getByRole('math',{name:/eight metres forwards/});
        await derivation.waitFor(); await finish.waitFor(); await example.waitFor();
        assert.ok(await p.getByText(/trapezium.*2a.*at = v − u/i).isVisible());
        assert.match(await p.getByText(/^Scooter:/).textContent(), /−2\u00a0m\/s²/);
        if (process.env.QA_SHOTS) await p.screenshot({path:process.env.QA_SHOTS+'/'+width+'-signed-eliminate.png'});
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
        await p.evaluate(({key,index}) => {
          const progress = JSON.parse(localStorage.getItem(key));
          progress.state.index = index; localStorage.setItem(key,JSON.stringify(progress));
        }, {key,index:stepIndex('measure')});
        await p.reload();
        await p.getByTestId('lesson-step-constant-acceleration-measure').waitFor();
        await advance('4× as far'); await advance('Check prediction');
        await advance('Try a new stop.');
        await p.getByTestId('lesson-step-constant-acceleration-challenge').waitFor();
        assert.deepEqual((await state()).outcomes,{});
        assert.deepEqual(errors,[]);
        console.log('PASS',width,'tug, signed change, all three formulas, braking comparison, no overflow or spurious attempts');
      } finally { await p.close(); }
    }
  } finally { await b.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
