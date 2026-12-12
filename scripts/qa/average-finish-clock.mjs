import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { average as lesson } from '../../src/content/motion/average.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';

const origin = new URL(process.argv[2] || 'http://127.0.0.1:8694');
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
    const seed = {...startState,index,outcomes:{'photo-speed-si':'assisted'},picks:{'photo-speed-si':'1.2 m/s'},wrong:{'photo-speed-si':['0.6 m/s']},marks:{'photo-speed-si':[1,1]}};
    const btn = name => page.getByRole('button',{name,exact:true});
    const field = page.getByRole('textbox',{name:'Speed for the second leg'});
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
    async function evidence(metres, clock) {
      const rail=page.getByRole('img',{name:/At 9 s the cart is at 18 m/});
      await reach(rail);
      const x=async n=>Number((await page.getByTestId('finish-clock-cart-'+n).getAttribute('transform')).match(/translate\(([\d.]+)/)[1]);
      assert.ok(Math.abs(await x(0)-161.5)<.05);
      assert.ok(Math.abs(await x(1)-(46+231*metres/36))<.05);
      await page.getByText(clock,{exact:true}).waitFor(); await fit();
      assert(await btn('Why?').isVisible());
    }
    try {
      await page.addInitScript(({key,lessonId,revision,seed})=>{
        if(sessionStorage.seeded)return;
        sessionStorage.seeded='1';
        localStorage.setItem('prefs/v1',JSON.stringify({mode:'system',sound:false,haptics:false}));
        localStorage.setItem('finished/v1',JSON.stringify([]));
        localStorage.setItem('course/v1','mechanics-materials');
        localStorage.setItem(key,JSON.stringify({v:2,lessonId,revision,state:seed,updatedAt:Date.now()}));
      },{key,lessonId:lesson.id,revision:lesson.progressRevision,seed});
      await page.goto(origin.href);
      const learn=page.getByRole('tab',{name:'Learn',exact:true});
      await learn.waitFor(); await btn('Skip the opening animation').waitFor({state:'hidden',timeout:11000}); await learn.click();
      if(await btn('Open course map').isVisible()) await btn('Open course map').click();
      await page.waitForURL(/\/learn(?:\?|$)/);
      await page.getByTestId('learn-drum-scroll').getByRole('button',{name:/^Average speed, /,pressed:true}).waitFor();
      const resume = await page.waitForFunction(() => Array.from(document.querySelectorAll('button,[role=button]')).find(el=>{
        if(el.textContent.trim()!=='Continue' || el.closest('[inert]')) return false;
        const r=el.getBoundingClientRect();return r.width>0&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      }));
      await resume.asElement().click(); await btn('Close the lesson').waitFor(); await page.evaluate(()=>document.fonts.ready);
      await reach(field); await shot('question');
      assert.equal(await page.getByTestId('finish-clock-cart-1').count(),0);
      assert.equal(await btn('Why?').count(),0);
      await click('One hint');
      await check('2 m'); await page.getByText(/Use m\/s/).waitFor();
      assert(await field.isVisible()); assert.equal(await page.getByTestId('finish-clock-cart-1').count(),0);
      await check('−2'); await page.getByText(/Speed cannot be negative/).waitFor();
      for (const [speed,metres,clock] of [['4',30,'13.5 s finish'],['3',27,'15 s finish'],['9',36,'11 s finish'],['0',18,'No finish'],['6.002',36,'≈ 11.999 s finish'],['5.998',35.994,'≈ 12.001 s finish']]) {
        await check(speed); await evidence(metres,clock+' · 12 s target');
        await page.getByRole('heading',{name:'Not quite',exact:true}).waitFor();
        if(speed==='4') { await shot('late'); await click('Why?'); await page.getByText(/remaining 3\s+s requires 6\s+m\/s/).last().waitFor(); await click('Back to lesson'); }
        await click('Try again'); await reach(field); assert.equal(await field.inputValue(),speed);
      }
      for (const boundary of ['5.999', '6.001']) {
        await check(boundary); await page.getByRole('heading',{name:'Correct',exact:true}).waitFor(); await fit();
        await page.reload(); await reach(field);
      }
      await check('6 m/s'); await evidence(36,'12 s finish · 12 s target'); await shot('on-time');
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
      console.log('PASS '+width+'×'+height+': real Learn entry, valid and invalid predictions, finish-clock evidence, physically plotted halfway/late/early/stationary positions, Why, retry, skip, unchanged progress.');
    } catch (e) { console.error((await page.locator('body').innerText()).slice(0,2000));await shot('failed');throw e; }
    finally { await page.close(); }
  }
} finally { await browser.close(); }
