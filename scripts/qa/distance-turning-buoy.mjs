import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { direction as lesson } from '../../src/content/motion/direction.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';

const origin = new URL(process.argv[2] || 'http://127.0.0.1:8795');
assert.ok(['localhost','127.0.0.1'].includes(origin.hostname));
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM});
const index = itemsOf(lesson).findIndex(i => i.kind==='screen' && i.screen.kind==='challenge');
assert.ok(index>=0);
try {
  for (const [width,height] of [[320,568],[390,844]]) {
    const page = await browser.newPage({viewport:{width,height},colorScheme:width===320?'dark':'light',isMobile:true,hasTouch:true,
      reducedMotion:width===320?'reduce':'no-preference'});
    page.setDefaultTimeout(7500);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const key = 'progress/v2/'+lesson.id;
    const seed = {...startState,index,outcomes:{'turn':'assisted'},picks:{},wrong:{'turn':['alt0']}};
    const btn = name => page.getByRole('button',{name,exact:true});
    const field = page.getByRole('textbox',{name:'Distance from the dock at the turn'});
    const fit = async () => {
      // Wait out navigation transforms before measuring: the incoming route can briefly
      // extend the document while its actual pager already has the correct height.
      await page.waitForFunction(()=>document.documentElement.scrollHeight<=innerHeight+1,null,{timeout:3500});
      const box = await page.getByTestId('phone-page-body').evaluate(n=>[n.scrollHeight,n.clientHeight,document.documentElement.scrollHeight,innerHeight]);
      assert.ok(box[0]<=box[1]+3 && box[2]<=box[3]+1, 'unexpected scrolling '+box.join(','));
      assert.equal(await page.getByTestId('phone-page-fallback').count(),0);
    };
    const settle = () => page.evaluate(() => new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    async function reach(node) {
      await settle();
      const previous = btn('Previous part');
      if(!await node.isVisible()) {
        for(let i=0;i<8 && await previous.isVisible() && await previous.isEnabled();i++) { await previous.click(); await settle(); }
      }
      for(let i=0;i<12 && !await node.isVisible();i++) {
        const next = page.getByTestId('phone-page-next').getByRole('button').or(btn('View next part'));
        if(await next.isVisible()) { await next.click(); await settle(); } else await page.waitForTimeout(100);
      }
      await node.waitFor(); await fit();
      return node;
    }
    const click = async name => (await reach(btn(name))).click();
    const shot = async tag => {
      if(process.env.QA_SHOTS) await page.screenshot({path:process.env.QA_SHOTS+'/'+width+'-'+tag+'.png'});
    };
    const check = async raw => {
      await (await reach(field)).fill(raw); await click('Check answer');
    };
    async function evidence(expectedEnd, readout) {
      const rail=page.getByRole('img',{name:/From the dock:/});
      await reach(rail);
      const transform=await page.getByTestId('buoy-log-boat').getAttribute('transform');
      const westEdge=Math.min(-2,expectedEnd-1);
      const expectedX=30+266*(expectedEnd-westEdge)/(14-westEdge);
      assert.ok(Math.abs(Number(transform.match(/translate\(([\d.]+)/)[1])-expectedX)<.001);
      await reach(page.getByText('After 14 m: '+readout,{exact:true}));
      await fit();
    }
    try {
      await page.addInitScript(({key,lessonId,revision,seed})=>{
        if(sessionStorage.seeded)return;
        sessionStorage.seeded='1';
        localStorage.setItem('prefs/v1',JSON.stringify({mode:'system',sound:false,haptics:false}));
        localStorage.setItem('finished/v1',JSON.stringify(['average-speed']));
        localStorage.setItem('course/v1','mechanics-materials');
        localStorage.setItem(key,JSON.stringify({v:2,lessonId,revision,state:seed,updatedAt:Date.now()}));
      },{key,lessonId:lesson.id,revision:lesson.progressRevision,seed});
      await page.goto(origin.href);
      const learn=page.getByRole('tab',{name:'Learn',exact:true});
      await learn.waitFor(); await btn('Skip the opening animation').waitFor({state:'hidden',timeout:11000}); await learn.click();
      if(await btn('Open course map').isVisible()) await btn('Open course map').click();
      await page.waitForURL(/\/learn(?:\?|$)/);
      await page.getByTestId('learn-drum-scroll').getByRole('button',{name:/^Distance, displacement and direction, /,pressed:true}).waitFor();
      const resume = await page.waitForFunction(() => Array.from(document.querySelectorAll('button,[role=button]')).find(el=>{
        if(el.textContent.trim()!=='Continue' || el.closest('[inert]')) return false;
        const r=el.getBoundingClientRect();return r.width>0&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      }));
      await resume.asElement().click(); await btn('Close the lesson').waitFor(); await page.evaluate(()=>document.fonts.ready);
      await reach(field); await shot('question');
      assert.equal(await page.getByTestId('buoy-log-boat').count(),0);
      assert.equal(await btn('Why?').count(),0);
      await click('One hint');
      await check('10 s'); await page.getByText(/Use metres/).waitFor();
      assert(await field.isVisible()); assert.equal(await page.getByTestId('buoy-log-boat').count(),0);
      await check('−3'); await page.getByText(/Place the buoy east/).waitFor();
      for (const [value,end,readout] of [['8',2,'2 m east'],['7',0,'at the dock'],['4',-6,'6 m west'],['14',14,'14 m east'],['20',14,'14 m east']]) {
        await check(value); await evidence(end,readout);
        await page.getByRole('heading',{name:'Not quite',exact:true}).waitFor();
        if(value==='8') {
          await shot('return-short'); await click('Why?');
          await page.getByText(/turn is 10\s+m east of the dock/).last().waitFor(); await click('Back to lesson');
        }
        await click('Try again'); await reach(field); assert.equal(await field.inputValue(),value);
      }
      await check('0.123456789');
      await reach(page.getByRole('img',{name:/0\.123456789 m east/}));
      const caption = await page.getByTestId('buoy-distance-caption').evaluate(node=>{
        const svg=node.ownerSVGElement, box=node.getBBox();
        return [box.x,box.x+box.width,svg.viewBox.baseVal.width,node.textContent];
      });
      assert.ok(caption[0]>=4 && caption[1]<=caption[2]-4,'leg caption clips: '+caption.join(','));
      assert.match(caption[3],/≈0\.12346 m east.*≈13\.877 m west/);
      await click('Try again');
      await check('10 m'); await evidence(6,'6 m east'); await shot('logged-finish');
      await page.getByRole('heading',{name:'Correct',exact:true}).waitFor(); await click('Continue');
      await page.waitForFunction(({key,index})=>JSON.parse(localStorage.getItem(key)).state.index===index+1,{key,index});
      const state = await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).state,key);
      for(const prop of ['outcomes','picks','wrong','marks']) assert.deepEqual(state[prop],seed[prop]);
      assert.equal(state.index,index+1);
      await page.evaluate(({key,index})=>{
        const saved=JSON.parse(localStorage.getItem(key)); saved.state.index=index; saved.state.finished=false; localStorage.setItem(key,JSON.stringify(saved));
      },{key,index});
      await page.reload(); await click('Skip challenge'); await page.waitForFunction(({key,index})=>JSON.parse(localStorage.getItem(key)).state.index===index+1,{key,index});
      assert.deepEqual(errors,[]);
      console.log('PASS '+width+'×'+height+': real Learn entry, invalid units, sign, measured eastern/western/dock and unreachable-turn predictions, physically plotted endpoints, Why, retry, skip, unchanged progress.');
    } catch (e) { console.error((await page.locator('body').innerText()).slice(0,2000));await shot('failed');throw e; }
    finally { await page.close(); }
  }
} finally { await browser.close(); }
