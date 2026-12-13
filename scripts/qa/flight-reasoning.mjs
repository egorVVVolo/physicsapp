// Run against a local Expo web export. Exercises the actual two labs and saved paired answers.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { vectors, projectiles } from '../../src/content/motion/flight.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';

const origin = new URL(process.argv[2] || 'http://127.0.0.1:8643');
assert.ok(['localhost','127.0.0.1'].includes(origin.hostname));
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM});
try {
  for (const [width, height] of [[320,568],[390,844]]) {
    const page = await browser.newPage({viewport:{width,height}, hasTouch:true,
      colorScheme:width===320 ? 'dark' : 'light', reducedMotion:width===320 ? 'reduce' : 'no-preference'});
    page.setDefaultTimeout(4500);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const btn = name => page.getByRole('button', {name,exact:true});
    const diagram = page.getByRole('img', {name:/Equal-scale force diagram/});
    const state = lesson => page.evaluate(id=>JSON.parse(localStorage.getItem('progress/v2/'+id)).state, lesson.id);
    await page.addInitScript(seed=>{
      const q = new URLSearchParams(location.search);
      if (!q.has('seed') || sessionStorage.getItem(q.get('seed'))) return;
      sessionStorage.setItem(q.get('seed'),'1');
      const lessonId = location.pathname.split('/').pop();
      localStorage.setItem('prefs/v1',JSON.stringify({mode:'system', sound:false, haptics:false}));
      localStorage.setItem('progress/v2/'+lessonId,JSON.stringify({v:2,lessonId,
        revision:q.has('revision') ? Number(q.get('revision')) : undefined,updatedAt:Date.now(),
        state:{...seed,index:Number(q.get('index'))}}));
    },startState);
    const settle = async () => {
      await page.evaluate(()=>document.fonts.ready.then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))));
      await page.waitForTimeout(100);
      assert.equal(await page.getByTestId('phone-page-fallback').count(),0);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight+1));
    };
    async function open(lesson, step, seed = step) {
      const index = itemsOf(lesson).findIndex(i=>i.kind==='screen' && i.screen.id===step);
      assert.ok(index>=0);
      const u = new URL('/lesson/'+lesson.id,origin);
      u.searchParams.set('seed',seed); u.searchParams.set('index',String(index));
      if (lesson.progressRevision!==undefined) u.searchParams.set('revision',String(lesson.progressRevision));
      await page.goto(u.href,{waitUntil:'domcontentloaded'});
      await btn('Close the lesson').waitFor();
      await btn('Skip the opening animation').waitFor({state:'hidden',timeout:12000});
      await settle();
    }
    const shoot = async (label) => {
      if (process.env.QA_SHOTS) await page.screenshot({path:process.env.QA_SHOTS+'/'+width+'-'+label+'.png'});
    };
    async function reach(node) {
      for (let i=0;i<6 && !await node.isVisible();i++) {
        const part = page.getByTestId('phone-page-next');
        if(!await part.isVisible()) break;
        await part.click(); await settle();
      }
      await node.waitFor();
      const b = await node.boundingBox();
      assert.ok(b && b.x>=0 && b.y>=0 && b.x+b.width<=width+1 && b.y+b.height<=height+1, String(node));
    }
    async function click(name) {
      const button = btn(name); await reach(button); await button.click(); await settle();
    }
    const readout = async (angle, east, north, ref = 'east') => {
      await reach(diagram);
      assert.equal(await page.getByTestId('phone-page-indicator').isVisible(),false,'control and both formulas stay together');
      assert.ok(await btn('Continue').isVisible());
      const label = await diagram.getAttribute('aria-label');
      assert.ok(label.includes(angle+' degrees '+(ref==='east'?'north of east':'east of north')));
      assert.ok(label.includes(east+' newtons east and '+north+' newtons north'));
      const control = btn(ref==='north' ? 'From north' : angle+'°');
      if(await control.isVisible()) {
        assert.equal(await control.getAttribute('aria-pressed'),'true');
        assert.ok((await control.boundingBox()).height >= 44);
      }
      assert.ok(await diagram.locator('svg').evaluate(svg=>{
        const area=svg.getBoundingClientRect();
        return [...svg.querySelectorAll('text')].every(el=>{
          const b=el.getBoundingClientRect();
          return b.left >= area.left-1 && b.right <= area.right+1 && b.top>=area.top-1 && b.bottom<=area.bottom+1;
        });
      }), 'all vector labels fit');
    };
    // A tall verdict can make the *previous* part scroll even when the answer field fits.
    async function revisit(label) {
      for (const name of ['Previous part','View next part']) {
        const part = btn(name);
        for (let i=0; i<6 && await part.isVisible() && await part.isEnabled(); i++) {
          await part.click();
          await settle();
          const [view,content] = await page.getByTestId('phone-page-body').evaluate(el=>[el.clientHeight, el.scrollHeight]);
          assert.ok(content <= view+3,label+' overflow: '+content+'/'+view);
        }
      }
    }
    const why = page.getByTestId('answer-explanation');
    const noScroll = async () => assert.ok(await why.evaluate(root=>[...root.querySelectorAll('div')].every(el=>
      !['scroll','auto'].includes(getComputedStyle(el).overflowY) || el.scrollHeight <= el.clientHeight+3)), 'no hidden answer text');
    async function probe() {
      await why.waitFor(); await noScroll(); await click('Next part'); await noScroll();
    }
    try {
      await open(vectors, 'path');
      const instructions = (await page.getByTestId('lesson-step-adding-vectors-path').innerText()).replace(/\s+/g,' ');
      assert.match(instructions, /Go 4 m east, then 3 m at 60° north of east/);
      assert.equal(await btn('Check point').isEnabled(), false);
      await click('Point A, at the tip of arrow 2 before it moves'); await click('Check point');
      assert.ok(await page.getByText(/skipped arrow 1/).isVisible());
      await click('Point B, farther east and level with point A'); await click('Check point');
      await click('Move arrow 2 to the tip'); await click('Draw the resultant');
      await reach(page.getByText(/≈\s+6\.08\s+m/));
      await click('Read the angle'); await reach(page.getByText(/6\.08\s+m at 25\.3° north of east/));
      await click('Draw it on paper');
      assert.deepEqual((await state(vectors)).outcomes, {});
      for (const prediction of ['Dropped','Together']) {
        await open(projectiles,'pair','opening-'+prediction);
        assert.equal(await btn('Check prediction').isEnabled(),false);
        assert.equal(await page.getByText(/0.60 s/).count(),0);
        await click(prediction); await click('Check prediction');
        await btn('Run to the floor').waitFor(); await settle();
        await reach(page.getByRole('img',{name:/At 0.30 seconds, both balls are at the same height/}));
        await click('Run to the floor');
        await btn('Use the shared time.').waitFor(); await settle();
        assert.equal(await page.getByTestId('phone-page-indicator').isVisible(),false);
        const floor=page.getByRole('img',{name:/Both balls touch the floor at 0.60 seconds/});
        await reach(floor);
        const levels=await floor.locator('svg circle').evaluateAll(nodes=>nodes.map(el=>Number(el.getAttribute('cy'))));
        assert.deepEqual(levels,[149.5,149.5]);
        await reach(page.getByText(prediction==='Dropped' ? /^Not quite/ : /^Correct/));
        await reach(page.getByText(/zero vertical speed/));
        await shoot('shared-clock-'+prediction);
        assert.deepEqual((await state(projectiles)).outcomes,{});
      }
      await open(vectors,'project');
      await click('North'); await click('Check prediction');
      assert.doesNotMatch(await diagram.getAttribute('aria-label'), /newtons east/);
      assert.equal(await btn('45°').count(),0);
      await click('East'); await click('Check prediction');
      assert.ok(await btn('45°').isVisible(),'turn the force itself after predicting');
      await readout(30,'10.39','6'); await shoot('force-start');
      await click('45°'); await readout(45,'8.49','8.49'); await shoot('force-equal');
      await click('60°'); await readout(60,'6','10.39'); await shoot('force-turn');
      await click('30°'); await readout(30,'10.39','6');
      assert.deepEqual((await state(vectors)).outcomes,{});
      await open(vectors,'relabel');
      await click('Change'); await click('Check prediction');
      assert.doesNotMatch(await diagram.getAttribute('aria-label'), /newtons east/);
      await click('Stay the same'); await click('Check prediction'); await click('Mark angle from north');
      await readout(60,'10.39','6','north'); await shoot('force-relabel');
      await click('From east'); await readout(30,'10.39','6');
      await click('From north'); await readout(60,'10.39','6','north');
      await reach(page.getByText(/East\s+12 sin 60° ≈ 10.39 N/));
      await reach(page.getByText(/North\s+12 cos 60° = 6 N/));
      assert.deepEqual((await state(vectors)).outcomes,{});
      await open(vectors,'scaled-route');
      for (const [name,value] of [['Resultant length','4.58'],['Angle anticlockwise from east','41']]) {
        const input = page.getByRole('textbox',{name,exact:true});
        await reach(input); await input.fill(value);
      }
      assert.equal(await btn('Why?').count(),0);
      await click('Check both readings');
      await reach(page.getByText(/measure from west/).last());
      await revisit('scaled route');
      const initial = await state(vectors);
      assert.deepEqual(initial.marks['scaled-route'],[1,2]);
      await click('Why?'); await probe();
      assert.equal(await why.getByText(/2.29 cm/).count(),0);
      await shoot('scale-predict');
      await click(width===320 ? 'Both' : 'Length');
      await reach(why.getByText(width===320 ? /Not quite/ : /Correct/));
      const lengths=[];
      for (const [scale,length] of [[2,'2.29'],[1,'4.58']]) {
        await click('1 cm for '+scale+' m'); await noScroll();
        const figure=why.getByRole('img',{name:new RegExp('Scaled route.*'+length+' cm.*139°')});
        await reach(figure);
        lengths.push(await figure.locator('svg g > line').evaluateAll(lines=>lines.map(l=>l.getTotalLength())));
        await shoot('scale-'+scale);
      }
      assert.equal(lengths[0].length,3);
      lengths[0].forEach((len,i)=>assert.ok(Math.abs(len*2-lengths[1][i])<0.01,'both legs and the resultant scale'));
      await click('Back to lesson');
      const after = await state(vectors);
      for (const k of ['index','picks','wrong','outcomes','marks']) assert.deepEqual(after[k],initial[k]);
      await open(projectiles,'turn');
      const rule = name => page.getByRole('radio',{name,exact:true});
      const pick = async name => { await reach(rule(name)); await rule(name).click(); await click('Check'); };
      await shoot('landing-condition');
      await pick('Vertical acceleration aᵧ = −g');
      await reach(page.getByText(/Gravity still points down/).last());
      assert.equal(await page.getByText(/Δy = −h/).count(),0);
      await click('Try again');
      await pick('Vertical displacement Δy = 0');
      await reach(btn('Continue'));
      assert.equal((await state(projectiles)).outcomes.turn,'assisted');
      for (const [lesson,id,entry,expect,correct] of [
        [vectors,'base','14 km',/distance sailed/,'10 km'],
        [projectiles,'base','5 m',/dividing m\/s by s/,'1.8 m'],
        [vectors,'north-ref','15.59 km',/north component/],
        [vectors,'result','17 m',/two sides of the triangle/],
        [projectiles,'time','0.25 s',/time squared/],
        [projectiles,'range','7 m',/velocity reading/],
      ]) {
        await open(lesson,id,lesson.id+'-'+id);
        const field = page.getByRole('textbox',{name:'Value and unit'});
        await reach(field); await field.fill(entry);
        assert.equal(await page.getByText(expect).count(),0);
        await click('Check answer');
        await reach(page.getByText(expect).last());
        await shoot(lesson.id+'-'+id+'-cue');
        await revisit(id+' checked');
        if (correct) {
          await page.reload(); await btn('Close the lesson').waitFor(); await settle();
          await revisit(id+' retry');
          await reach(field); await field.fill(correct); await click('Check again');
          await reach(btn('Continue'));
          await revisit(id+' correct');
        }
        assert.equal((await state(lesson)).outcomes[id],correct?'assisted':'revealed');
      }
      for (const [seed, time, x, expect, marks] of [
        ['floor', '0.404', '0.969', /would reach the floor/, 0],
        ['height', '0.226', '0.542', /tray’s height above the floor/, 0],
        ['unrelated','0.35','0.9',/Subtract the two heights/,0],
        ['precision', '0.334', '0.8', /within tolerance/, 2],
        ['correct', '0.335', '0.804', /between the tray edges/, 2],
      ]) {
        await open(projectiles,'tray-transfer',seed);
        for (const [name,value] of [['Time to reach tray height',time],['Horizontal distance at tray height',x]]) {
          const field = page.getByRole('textbox',{name,exact:true});
          await reach(field); await field.fill(value);
        }
        assert.equal(await page.getByText(expect).count(),0);
        await click('Check both readings');
        await reach(page.getByText(expect).last());
        await shoot('tray-'+seed);
        await revisit('tray '+seed);
        const saved = await state(projectiles);
        assert.deepEqual(saved.marks['tray-transfer'],[marks,2]);
        assert.equal(await page.getByText(/0.550/).count(),0);
        if (seed === 'floor' || seed === 'correct') {
          await click('Why?');
          await probe();
          assert.equal(await why.getByText(/0.904/).count(),0);
          assert.equal(await why.getByRole('img',{name:/Beyond/}).count(),0);
          await shoot('tray-speed-predict');
          await click(seed==='floor' ? 'Inside' : 'Beyond');
          await reach(why.getByText(seed==='floor' ? /Not quite/ : /Correct/));
          const markers=[];
          for (const [speed,value,place] of [['2.70','0.904','Beyond'],['2.40','0.804','Inside'],['2.10','0.703','Short']]) {
            await click(speed+' m/s');
            await noScroll();
            const figure=why.getByRole('img',{name:new RegExp('0.335.*'+value+'.*'+place)});
            await reach(figure);
            const marker = figure.locator('svg circle');
            markers.push(Number(await marker.getAttribute('cx')));
            await shoot('tray-speed-'+speed);
          }
          assert.ok(markers[0]>markers[1] && markers[1]>markers[2]);
          assert.ok(Math.abs((markers[0]-markers[1])-(markers[1]-markers[2]))<0.01,'constant distance scale');
          await click('Back to lesson');
          const replayed = await state(projectiles);
          for (const k of ['index','picks','wrong','outcomes','marks']) assert.deepEqual(replayed[k],saved[k]);
        }
        await page.reload(); await btn('Close the lesson').waitFor();
        await reach(page.getByText(expect).last());
        assert.deepEqual((await state(projectiles)).marks,saved.marks);
      }
      assert.deepEqual(errors,[]);
      console.log('PASS '+width+'px: rotate a pull, relabel the original, landing condition, scale and tray probes, six numeric misses, five tray submissions and restored marks');
    } finally { await page.close(); }
  }
} finally { await browser.close(); }
