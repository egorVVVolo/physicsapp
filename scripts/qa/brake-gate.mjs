import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { acceleration as lesson } from '../../src/content/motion/modelling.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';

const origin = new URL(process.argv[2] || 'http://127.0.0.1:8688');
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
    const seed = {...startState,index,outcomes:{base:'assisted'},picks:{base:'32 m'},wrong:{base:['24 m']}};
    const btn = name => page.getByRole('button',{name,exact:true});
    const field = page.getByRole('textbox',{name:'Braking distance as a multiple of d'});
    const fit = async () => {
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
    async function geometry(gate, speed, text) {
      const meter = page.getByTestId('brake-gate-marker');
      await reach(page.getByRole('img',{name:/Your gate is at/}));
      assert.ok(Math.abs(Number(await meter.getAttribute('x1')) - (25+26.6*Math.min(10,gate)))<0.05);
      const cart = page.getByTestId('brake-gate-cart');
      await page.waitForFunction(x=>{
        const attr=document.querySelector('[data-testid="brake-gate-cart"]')?.getAttribute('transform');
        const match=attr?.match(/translate\(([\d.]+)/);
        return match&&Math.abs(Number(match[1])-x)<.05;
      },25+26.6*Math.min(9,gate));
      assert.equal(await page.getByTestId('brake-gate-speed').textContent(),speed);
      assert(await btn('Why?').isVisible());
      await page.getByTestId('answer-feedback-panel').getByText(text).last().waitFor();
      await fit();
    }
    try {
      await page.addInitScript(({key,lessonId,revision,seed})=>{
        if(sessionStorage.seeded)return;
        sessionStorage.seeded='1';
        localStorage.setItem('prefs/v1',JSON.stringify({mode:'system',sound:false,haptics:false}));
        localStorage.setItem('finished/v1',JSON.stringify(['average-speed','distance-direction','position-graph','velocity-graph','another-seat']));
        localStorage.setItem('course/v1','mechanics-materials');
        localStorage.setItem(key,JSON.stringify({v:2,lessonId,revision,state:seed,updatedAt:Date.now()}));
      },{key,lessonId:lesson.id,revision:lesson.progressRevision,seed});
      await page.goto(origin.href);
      const learn=page.getByRole('tab',{name:'Learn',exact:true});
      await learn.waitFor(); await btn('Skip the opening animation').waitFor({state:'hidden',timeout:11000}); await learn.click();
      if(await btn('Open course map').isVisible()) await btn('Open course map').click();
      await page.waitForURL(/\/learn(?:\?|$)/);
      await page.getByRole('button',{name:/^Constant acceleration, /,pressed:true}).waitFor();
      const resume = await page.waitForFunction(() => Array.from(document.querySelectorAll('button,[role=button]')).find(el=>{
        if(el.textContent.trim()!=='Continue' || el.closest('[inert]')) return false;
        const r=el.getBoundingClientRect();return r.width>0&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      }));
      await resume.asElement().click(); await btn('Close the lesson').waitFor(); await page.evaluate(()=>document.fonts.ready);
      await reach(field); await shot('question');
      assert.equal(await page.getByTestId('brake-gate-marker').count(),0);
      assert.equal(await btn('Why?').count(),0);
      await click('One hint');
      await check('2 m'); await page.getByText(/Enter a multiple of d/).waitFor();
      assert(await field.isVisible()); assert.equal(await page.getByTestId('brake-gate-marker').count(),0);
      await check('−2 d'); await page.getByText(/Enter a non-negative distance/).waitFor();
      assert(await field.isVisible());
      await check('2'); await geometry(2,'≈ 2.65u',/The cart is still too fast/); await shot('short');
      await click('Why?'); await page.getByText(/the first run loses u²/i).last().waitFor();
      await click('Back to lesson'); await click('Try again'); await reach(field);
      assert.equal(await field.inputValue(),'2'); assert.equal(await page.getByTestId('brake-gate-marker').count(),0);
      await check('4'); await geometry(4,'≈ 2.24u',/Square each speed before subtracting/); await click('Try again');
      await check('9'); await geometry(9,'0',/9d brings the cart to rest/); await click('Try again');
      await check('12'); await geometry(12,'0',/The cart stops before your gate/); await shot('beyond'); await click('Try again');
      await check('8 d'); await geometry(8,'u',/passes your gate at the target speed/); await shot('correct');
      await page.getByRole('heading',{name:'Correct',exact:true}).waitFor(); await click('Continue');
      await page.getByRole('heading',{name:'Skill check',exact:true}).waitFor();
      const state = await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).state,key);
      for(const prop of ['outcomes','picks','wrong','marks']) assert.deepEqual(state[prop],seed[prop]);
      assert.equal(state.index,index+1);
      await page.evaluate(({key,index})=>{
        const saved=JSON.parse(localStorage.getItem(key)); saved.state.index=index; localStorage.setItem(key,JSON.stringify(saved));
      },{key,index});
      await page.reload(); await click('Skip challenge'); await page.getByRole('heading',{name:'Skill check',exact:true}).waitFor();
      assert.deepEqual(errors,[]);
      console.log('PASS '+width+'×'+height+': real Learn entry, valid and invalid predictions, actual gate heights and SVG geometry, rest before off-scale gate, Why, retry, skip, unchanged progress.');
    } catch (e) { console.error((await page.locator('body').innerText()).slice(0,2000));await shot('failed');throw e; }
    finally { await page.close(); }
  }
} finally { await browser.close(); }
