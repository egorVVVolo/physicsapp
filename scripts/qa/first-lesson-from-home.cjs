// Browser smoke from Home with completely disposable lesson progress.
const assert=require('node:assert/strict');
const {join}=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const origin=new URL(process.argv[2]||'http://127.0.0.1:8240');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(origin.hostname));
const home = origin.pathname.replace(/\/$/, '') + '/';
const executablePath=process.env.PLAYWRIGHT_CHROMIUM || process.env.CHROMIUM_PATH;
const steps=['Find the time for each part of the drive.','Add the driving times and the wait.','Divide the total distance by that total time.'];
(async()=>{const browser=await chromium.launch({executablePath});try{
 for(const [width,height,colorScheme,reducedMotion] of [[320,568,'dark','reduce'],[390,844,'light','no-preference']]){
  const c=await browser.newContext({viewport:{width,height},colorScheme,reducedMotion,isMobile:true,hasTouch:true});
  const p=await c.newPage();p.setDefaultTimeout(7500);
  await p.addInitScript(()=>localStorage.setItem('prefs/v1',JSON.stringify({mode:'system',sound:false,haptics:false})));
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  // The tab navigator intentionally retains Home under an inert ancestor. Some
  // Playwright versions still match it by role, even though no learner can tap it.
  const active=p.locator(':not([inert], [inert] *)');
  const btn=n=>p.getByRole('button',{name:n,exact:typeof n==='string'}).and(active);
  const settle=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  // Mobile content is split, not scrolled. Use the same part controls as a learner.
  // Search forward first, then from the beginning when an earlier figure is needed.
  async function reach(node){
    await settle();
    const back=btn('Previous part');
    const forward=p.getByTestId('phone-page-next').getByRole('button').or(btn('View next part'));
    for(let pass=0;pass<2;pass++){
      for(let i=0;i<12 && !await node.isVisible() && await forward.isVisible();i++){
        await forward.tap();await settle();
      }
      if(await node.isVisible())return node;
      if(pass===0){
        for(let i=0;i<12 && await back.isVisible() && await back.isEnabled();i++){await back.tap();await settle();}
      }
    }
    await node.waitFor();return node;
  }
  const press=async n=>(await reach(btn(n))).tap();
  const next=()=>press('Continue');
  const current=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('progress/v2/average-speed')||'{}').state);
  await p.goto(new URL(home,origin).href,{waitUntil:'domcontentloaded'});
  await btn('Skip the opening animation').waitFor({state:'hidden',timeout:12000});
  const opening = btn('Skip to Home');
  const firstLesson = p.getByRole('heading',{name:'Average speed',exact:true});
  await opening.or(firstLesson).first().waitFor();
  if (await opening.isVisible()) await opening.tap();
  await firstLesson.waitFor();
  await btn('Start').waitFor();
  assert.equal(await btn('Start').count(),1,'only the one active Start control on Home');
  assert.equal(await p.getByRole('button',{name:/Review (questions|first)|Practise first/i}).count(),0);
  await press('Start');
  await p.waitForURL(/\/lesson\/average-speed/);
  await press('Cart B');
  if(reducedMotion!=='reduce') await press('Show result');
  await p.getByText('Cart A arrives first',{exact:true}).waitFor();await p.getByText(/You picked B/).waitFor();
  await p.getByRole('img',{name:'Cart A finishes in 8 seconds. Cart B finishes in 9 seconds.'}).waitFor();
  await next();
  await press('Show the speed changes');await press('Compare the times');
  const clock=p.getByRole('textbox',{name:'Time for cart B in seconds'});
  const checkClock=btn('Check time');
  await clock.waitFor();
  const clockStart=await current();
  async function atMetres(position){
    const graphic=p.getByRole('img',{name:/Cart B is at/});
    await p.waitForFunction(([node,metres])=>{
      const lane=node.querySelector('line');
      const x=node.querySelector('g[transform]')?.transform.baseVal.getItem(0).matrix.e;
      const from=Number(lane.getAttribute('x1')), to=Number(lane.getAttribute('x2'));
      return Math.abs(x-(from+(to-from)*metres/36))<.01;
    },[await graphic.elementHandle(),position]);
  }
  // Read the cart transform, accessible description and printed value on
  // the same browser frame. The final observation may not lead the drawing.
  async function checkTrial(position) {
    await p.evaluate(() => {
      const frames = [];
      window.checkDiamond = () => { const result = frames.slice(); frames.length = 0; cancelAnimationFrame(request); return result; };
      let request = requestAnimationFrame(function tick() {
        const graphic = document.querySelector('[aria-label^="Cart B is"]');
        const lane = graphic?.querySelector('line');
        const x = graphic?.querySelector('g[transform]')?.transform.baseVal.getItem(0).matrix.e;
        if (lane && x !== undefined) {
          const from = Number(lane.getAttribute('x1')), to = Number(lane.getAttribute('x2'));
          frames.push({
            drawn: (x - from) * 36 / (to - from),
            named: graphic.getAttribute('aria-label'),
            printed: graphic.querySelector('[data-testid="diamond-position"]')?.textContent,
          });
        }
        request = requestAnimationFrame(tick);
      });
    });
    await checkClock.tap();
    await atMetres(position);
    await p.getByTestId('diamond-position').getByText('Cart B · ' + position + ' m', { exact: true }).waitFor();
    await settle();
    const frames = await p.evaluate(() => window.checkDiamond());
    assert.ok(frames.length > 0);
    for (const { drawn, named, printed } of frames) {
      if (named.startsWith('Cart B is running')) assert.equal(printed, 'Running trial…');
      else {
        const sample = Number(named.match(/^Cart B is at ([0-9.]+) m/)[1]);
        assert.equal(printed, 'Cart B · ' + sample + ' m');
        assert.ok(Math.abs(sample - drawn) < .001, `Position readout ${sample} m must agree with the drawn cart ${drawn} m`);
      }
    }
  }
  async function checkFit(name){
    await settle();
    const fit=await p.getByTestId('phone-page-body').evaluate(n=>n.scrollHeight-n.clientHeight<=2
      && !n.querySelector('[data-testid=phone-page-fallback]') && document.documentElement.scrollWidth<=window.innerWidth);
    assert.ok(fit,name+': no fallback, vertical or horizontal scrolling');
    assert.equal(await p.getByTestId('phone-page-next').isVisible(),false,name+': keep controls and clock together');
    if(process.env.QA_SHOTS) await p.screenshot({path:join(process.env.QA_SHOTS,'average-clock-'+name+'-'+width+'.png')});
  }
  assert.equal(await p.getByText(/^6\s*s$/).count(),0);
  assert.equal(await btn('Add the faster legs').count(),0);
  assert.ok(await checkClock.isDisabled());
  await checkFit('question');
  const larger=await p.addStyleTag({content:'input[aria-label="Time for cart B in seconds"], input[aria-label="Time for cart B in seconds"] + * {font-size:22px!important}'});
  await settle();
  const inset=await clock.evaluate(el=>el.parentElement.getBoundingClientRect().right-el.nextElementSibling.getBoundingClientRect().right);
  assert.ok(inset>=10,'Keep the printed seconds inside the field with larger text');
  await larger.evaluate(el=>el.remove());
  await clock.fill('6 m/s');await checkClock.tap();
  await p.getByText(/Use seconds/).waitFor();
  assert.equal(await btn('Show calculation').count(),0,'a format error does not unlock the calculation');
  await clock.fill('3');
  assert.equal(await p.getByText(/Use seconds/).count(),0);
  assert.equal(await btn('Show calculation').count(),0,'editing the invalid entry is not an attempt');
  await checkTrial(9);
  await p.getByRole('img',{name:/Cart B is at 9 m.*diamond at 18 m/}).waitFor();
  await p.getByText(/short of the diamond/i).waitFor();
  await atMetres(9);await checkFit('short');
  assert.ok(await checkClock.isDisabled(),'change the trial before checking again');
  await clock.fill('3.0 s'); assert.ok(await checkClock.isDisabled());
  await clock.fill('7 s');
  assert.equal(await btn('Show calculation').isVisible(),true,'worked route stays available while editing');
  await atMetres(0);await checkTrial(24);
  await p.getByRole('img',{name:/Cart B is at 24 m.*diamond at 18 m/}).waitFor();
  await p.getByText(/past the diamond/i).waitFor();
  await atMetres(24);await checkFit('past');
  await clock.fill('54');await checkTrial(36);
  await p.getByText(/finish/).first().waitFor();
  await atMetres(36);await checkFit('finished');
  if(width===320) {
    await clock.fill('6,0');await checkClock.tap();
    await p.getByTestId('button-verdict').filter({hasText:/^Correct$/,visible:true}).waitFor();
  } else {
    await press('Show calculation');
    assert.equal(await p.getByText(/Correct/).count(),0);
  }
  await p.getByText(/18\s*m ÷ \(3\s*m\/s\) = 6\s*s/).waitFor();
  await checkFit('solution');
  for(const key of ['outcomes','wrong','marks','picks'])assert.deepEqual((await current())[key],clockStart[key]);
  await press('Add the faster legs');
  await checkFit('split-times');
  await press('Compare metres');
  await p.getByText(/B covers 18 m twice/).waitFor();
  await checkFit('split-distance');
  await press('Compare seconds');
  await p.getByText(/Cart B spends/).waitFor();
  for(const key of ['outcomes','wrong','marks','picks'])assert.deepEqual((await current())[key],clockStart[key]);
  await press('Compare average speeds');
  await p.getByText(/Include stops/).waitFor();
  await press('Use the race data');
  const compared = [
    p.getByText('36 m ÷ 8 s = 4.5 m/s',{exact:true}),
    p.getByText('36 m ÷ 9 s = 4 m/s',{exact:true}),
    p.getByText(/Only A spends equal time at both speeds/),
  ];
  for (const reading of compared) await reading.waitFor();
  assert.equal(await btn('Next part').count(),0,'The data and why belong beside each other');
  if (process.env.QA_SHOTS) await p.screenshot({path:join(process.env.QA_SHOTS,`average-weighting-${width}.png`)});
  await press('Test a delayed run');
  await press('Lower');
  await press('Run with the wait');
  if(reducedMotion!=='reduce') await press('Show result');
  await p.getByRole('img',{name:'4 s at the gate. 12 s',exact:true}).waitFor();
  await press('Try the steps');
  for(const i of [1,0,2]) await press(steps[i]);
  await press('Check');await press('Try again');
  for(const step of steps) await press(step);
  await press('Check');await next();
  await p.getByRole('radio',{name:/Line 3: Average speed/}).tap();await press('Check');await next();
  await p.getByText(/^A drone averages/).waitFor(); await settle();
  assert.equal(await btn('Next part').count(),0,'The drone prompt and answers fit together');
  assert.equal(await p.getByRole('radio').filter({visible:true}).count(),4);
  await p.getByRole('radio',{name:/^2\s*m\/s\b/}).tap();await press('Check');await next();
  await p.getByRole('heading',{name:'Skill check',exact:true}).waitFor();await press('Start');
  const ruler=await reach(p.getByRole('img',{name:/Frame P at 0\.2 metres.*Frame R at 0\.8 metres/}));
  await p.getByRole('heading',{name:'Find the average speed from P to R',exact:true}).waitFor();
  assert.ok((await ruler.boundingBox()).height > 82, 'Do not shrink the exam figure to fit its prompt');
  await (await reach(p.getByRole('textbox',{name:'Value and unit',exact:true}))).fill('0.6 m/s');
  await press('Check answer');
  const panel=p.getByTestId('answer-feedback-panel');
  await panel.getByRole('heading',{name:'Not correct · 0/1',exact:true}).waitFor();
  await panel.getByText(/^That number matches the distance in metres/).waitFor();
  assert.doesNotMatch(await panel.innerText(),/1\.2/);
  await panel.getByRole('button',{name:'Why?',exact:true}).tap();
  const why=p.getByRole('dialog',{name:'Why?',exact:true});
  await why.getByText(/Two intervals/).waitFor();
  await why.getByRole('button',{name:'Back to lesson',exact:true}).tap();
  await why.waitFor({state:'hidden'});
  await panel.getByRole('heading',{name:'Not correct · 0/1',exact:true}).waitFor();
  await next();
  const figure=p.getByRole('img',{name:/Inspection clock\. Moving from/});
  await reach(figure);assert.match(await figure.getAttribute('aria-label'), /Stopped from/);
  const field=p.getByRole('textbox',{name:'Your explanation'});
  await (await reach(field)).fill('The distance is the same. The moving-only clock does not count the stopped time.');
  await p.reload({waitUntil:'domcontentloaded'});
  await p.getByRole('button',{name:'Close the lesson'}).waitFor();
  assert.match(await (await reach(field)).inputValue(),/distance is the same/i);
  assert.equal((await current()).outcomes['inspection-window'],undefined);
  await press('Compare with mark point');await press('My explanation covers this');
  await p.getByText('Self-assessed · 1/1',{exact:true}).waitFor();await next();
  await p.getByRole('heading',{name:'Hit the finish time',exact:true}).waitFor();
  await press('One hint');await reach(p.getByText(/How much time can the cart spend/));
  const speed=p.getByRole('textbox',{name:'Speed for the second leg'});
  const beforeChallenge=await current();
  assert.equal(await btn('Why?').count(),0);
  assert.equal(await p.getByTestId('finish-clock-cart-1').count(),0);
  await (await reach(speed)).fill('4');await press('Check answer');
  await panel.getByRole('heading',{name:'Not quite',exact:true}).waitFor();
  await reach(p.getByText('13.5 s finish · 12 s target',{exact:true}));
  await reach(p.getByRole('img',{name:/At the 12 s deadline it is at 30 m/}));
  await press('Try again');assert.equal(await (await reach(speed)).inputValue(),'4');
  await speed.fill('6');await press('Check answer');
  await panel.getByRole('heading',{name:'Correct',exact:true}).waitFor();
  await reach(p.getByText('12 s finish · 12 s target',{exact:true}));await next();
  await p.getByRole('heading',{name:'Lesson complete',exact:true}).waitFor();
  await press('View results');
  await p.getByRole('heading',{name:'Your breakdown',exact:true}).waitFor();
  assert.equal(await p.getByTestId('lesson-breakdown-score').getAttribute('aria-label'),'1/2 marks in the final check');
  await p.waitForFunction(()=>JSON.parse(localStorage.getItem('runs/v1/average-speed')||'[]').length===1);
  const run=await p.evaluate(()=>JSON.parse(localStorage.getItem('runs/v1/average-speed')).at(-1));
  assert.deepEqual(run.marks,beforeChallenge.marks,'optional challenge must not change the skill-check marks');
  assert.deepEqual(run.marks['inspection-window'],[1,1]);
  assert.deepEqual(run.marks['photo-speed-si'],[0,1]);
  assert.equal(run.outcomes['compare-times'],undefined);
  assert.equal(run.outcomes['build-the-method'],'assisted');
  assert.equal(run.outcomes['inspection-window'],'independent');
  await press('Full breakdown');
  await press('Back to the map');
  await p.waitForURL(/\/learn/);
  await p.getByTestId('learn-drum-scroll').getByRole('button',{name:/^Distance, displacement and direction, /,pressed:true}).waitFor({timeout:12000});
  assert.deepEqual(errors,[]);
  console.log(`PASS ${width} ${colorScheme}: Average speed complete; clock targets, retry and ungraded reveal, wrong order + retry, Why dialog, saved written draft, late/on-time finish-clock evidence; 1/2 in one saved run; returned to next lesson on map`);
  await c.close();
 }
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
