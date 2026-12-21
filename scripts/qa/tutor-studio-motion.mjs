// Run against a static Expo export (loopback only); no real student data.
import assert from 'node:assert/strict';
import { mkdir, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8498');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(origin.hostname), 'Use a local export');
const captures = process.env.TUTOR_STUDIO_SCREENSHOTS || await mkdtemp(path.join(tmpdir(), 'tutor-studio-'));
await mkdir(captures,{recursive:true});
const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM});
const range = a => Math.max(...a)-Math.min(...a);

// Sample actual screen-space movement. A CSS/SVG transform need not change React state.
async function watchReplay(cursor, replay) {
  await cursor.evaluate(el => {
    const samples = [];
    const start = performance.now();
    const record = now => {
      // Exclude any motion of the page entrance itself.
      samples.push([now-start, el.getBoundingClientRect().x-el.ownerSVGElement.getBoundingClientRect().x]);
      if (now - start < 2050) requestAnimationFrame(record);
      else window.__recordedStudioReplay = samples;
    };
    window.__recordedStudioReplay = null;
    requestAnimationFrame(record);
  });
  await replay.click();
  const page = cursor.page();
  await page.waitForFunction(() => window.__recordedStudioReplay !== null, undefined, {timeout:6000});
  return page.evaluate(() => window.__recordedStudioReplay);
}

async function checkFit(page, stage) {
  const size = page.viewportSize();
  const geometry = await page.evaluate(() => {
    const el = document.documentElement;
    const visible = node => node.offsetWidth && node.offsetHeight && !node.closest('[aria-hidden=true]') && getComputedStyle(node).visibility!=='hidden';
    return {
      document:[el.scrollWidth-innerWidth,el.scrollHeight-innerHeight],
      regions:Array.from(document.querySelectorAll('[data-testid="phone-page-body"]')).filter(visible)
        .map(n=>[n.scrollWidth-n.clientWidth,n.scrollHeight-n.clientHeight]),
      controls:Array.from(document.querySelectorAll('[role="button"],button,[role="tab"]')).filter(visible).map(n=>{
        const {x,y,width,height}=n.getBoundingClientRect();
        return [n.getAttribute('aria-label') || n.textContent, x,y,width,height];
      }),
    };
  });
  for (const [x,y] of [geometry.document,...geometry.regions]) {
    assert.ok(x <= 2 && y <= 2, stage+' overflow: '+[x,y].join(' × '));
  }
  for(const [name,x,y,w,h] of geometry.controls) {
    assert.ok(w>=43.5 && h>=43.5, stage+' undersized control '+[name,w,h]);
    assert.ok(x>=-1&&y>=-1&&x+w<=size.width+1&&y+h<=size.height+1,stage+' control outside viewport: '+name);
  }
}

async function scenario(width,height,theme,reducedMotion) {
  const page=await browser.newPage({viewport:{width,height},colorScheme:theme,reducedMotion});
  try {
    page.setDefaultTimeout(7500);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>localStorage.setItem('prefs/v1',JSON.stringify({mode:'system', sound:false,haptics:false})));
    const btn=name=>page.getByRole('button',{name,exact:true});
    const see=async node => {
      const next = btn('Next part').or(btn('View next part'));
      for(let i=0;i<5 && !await node.isVisible() && await next.isVisible();i++) await next.click();
      await node.waitFor();
    };
    await page.goto(new URL('/tutor',origin).href);
    const cursor=page.getByTestId('tutor-print-cursor');
    const replay=btn('Replay motion');
    await page.getByTestId('tutor-afterimage').waitFor();
    await btn('Skip the opening animation').waitFor({state:'hidden',timeout:12000});
    await page.evaluate(()=>document.fonts.ready);
    for(const name of ['Try Step Clinic','Self-check a question','Braking example']) await btn(name).waitFor();
    assert.equal(await btn('Next part').or(btn('View next part')).isVisible(),false,'Landing requires paging');
    await checkFit(page,'landing');
    const stem=width+'-'+theme+'-'+reducedMotion;
    await page.screenshot({path:path.join(captures,stem+'-landing.png')});
    await btn('Braking example').click();
    assert.equal(await btn('Check').isEnabled(),false);
    assert.equal(await page.getByTestId('tutor-arrow-pair').count(),0);
    assert.equal(await page.getByTestId('tutor-axis-signs').count(),0);
    const gaps = await page.getByTestId('tutor-exposure-position').evaluateAll(nodes=>{
      const xs=nodes.map(n=>n.transform.baseVal.getItem(0).matrix.e);
      return xs.slice(1).map((x,i)=>x-xs[i]);
    });
    assert.ok(gaps.length===3 && gaps[0]>gaps[1] && gaps[1]>gaps[2] && gaps[2]>0, 'Equal-time positions must approach one another');
    assert.ok(Math.abs((gaps[0]-gaps[1])-(gaps[1]-gaps[2]))<.01,'Inconsistent braking rate');
    await see(replay); await cursor.waitFor();
    const samples=await watchReplay(cursor,replay);
    const moving=samples.filter(([t])=>t<1450).map(([,x])=>x);
    const idle=samples.filter(([t])=>t>1550).map(([,x])=>x);
    assert.ok(idle.length>1 && range(idle)<1,'Replay should settle and not loop.');
    if(reducedMotion==='reduce'){
      await page.getByText('Four still frames',{exact:true}).waitFor();
      const intermediate=new Set(moving.map(x=>Math.round(x)));
      assert.ok(intermediate.size<=2,'Reduced motion animated through intermediate points.');
    } else {
      assert.ok(range(moving)>25 && new Set(moving.map(x=>Math.round(x))).size>=3,'Replay did not move the cursor.');
      const travel=moving.slice(moving.indexOf(Math.min(...moving)));
      assert.ok(travel.slice(1).every((x,i)=>x>=travel[i]-1),'Cart went backwards in its own world frame.');
    }

    await checkFit(page,'prediction');
    await page.screenshot({path:path.join(captures,stem+'-prediction.png')});
    const right=width===390;
    const pick=page.getByRole('radio',{name:right?'At exit':'At entry',exact:true});
    await see(pick); await pick.click(); await btn('Check').click();
    await page.getByText(right?'Correct':'Not quite',{exact:true}).waitFor();
    await see(page.getByTestId('tutor-arrow-pair'));
    const [entry,exit]=await page.getByTestId('tutor-comparison-arrow').evaluateAll(nodes=>nodes.map(el=>({
      start:el.getPointAtLength(0).x,
      end:el.getPointAtLength(el.getTotalLength()).x,
    })));
    assert.ok(entry.start === exit.start && entry.end>exit.end && exit.end>exit.start,'The entry arrow must be longer, from the same origin');
    await checkFit(page,'prediction feedback');
    await page.screenshot({path:path.join(captures,stem+'-checked.png')});
    await see(btn('Explore the signs')); await btn('Explore the signs').click();
    const flip=btn('Flip the axis'); await see(flip);
    await page.getByText('Positive: right',{exact:true}).waitFor();
    const world=page.getByTestId('tutor-velocity-direction');
    const coordinate=page.getByTestId('tutor-coordinate-direction');
    // A panel entrance translates the entire page, and responsive SVG width can
    // settle on first layout. Compare the vector itself in screen coordinates.
    const arrow = node=>node.evaluate(el=>{
      const ctm=el.getScreenCTM(), start=el.getPointAtLength(0).matrixTransform(ctm), head=el.getPointAtLength(3).matrixTransform(ctm);
      return [el.getAttribute('d'), Math.sign(head.x-start.x), Math.sign(Math.round(head.y-start.y))];
    });
    const axisStart = () => coordinate.evaluate(el=>el.getPointAtLength(0).x);
    const waitAxis = right => page.waitForFunction(right=>{
      const p=document.querySelector('[data-testid="tutor-coordinate-direction"]');
      if(!p) return false;
      const x=p.getPointAtLength(0).x, w=p.ownerSVGElement.viewBox.baseVal.width;
      return right ? x < w*0.15 : x > w*0.85;
    },right);
    await waitAxis(true);
    const originalWorld=await arrow(world), originalCoordinate=await axisStart();
    await flip.click(); await page.getByText('Positive: left',{exact:true}).waitFor();
    await waitAxis(false);
    assert.equal(originalWorld[1],1,'Physical velocity must point right.');
    assert.match(await page.getByTestId('tutor-axis-signs').textContent(),/Velocity: −.*Acceleration: \+/);
    assert.deepEqual(await arrow(world),originalWorld,'Flipping coordinates changed physical velocity.');
    assert.ok(await axisStart()>originalCoordinate+30,'Only the label changed; coordinate arrow did not turn.');
    await checkFit(page,'axis cue');
    await page.screenshot({path:path.join(captures,stem+'-axis-left.png')});
    await flip.click(); await page.getByText('Positive: right',{exact:true}).waitFor();
    await waitAxis(true);
    assert.match(await page.getByTestId('tutor-axis-signs').textContent(),/Velocity: \+.*Acceleration: −/);
    assert.deepEqual(await arrow(world),originalWorld);
    await page.getByText('Both signs change. The cart still slows down.',{exact:true}).waitFor();
    assert.equal(await page.evaluate(()=>localStorage.getItem('progress/pilot/braking-lift/v1')),null);
    assert.equal(await page.evaluate(()=>localStorage.getItem('streak/v1')),null);
    await see(btn('Done')); await btn('Done').click(); await page.waitForURL(/\/revise\/?$/);
    assert.deepEqual(errors,[]);
    console.log('PASS',width+'×'+height,theme,reducedMotion,'landing, replay, axis; screenshots:',captures);
  } finally {await page.close();}
}
try {
  for (const args of [[320,568,'dark','reduce'],[390,844,'light','no-preference'],
                      [320,568,'light','no-preference'],[390,844,'dark','reduce']]) await scenario(...args);
} finally {await browser.close();}
