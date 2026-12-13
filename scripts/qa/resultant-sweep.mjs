import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { vectors as lesson } from '../../src/content/motion/flight.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';
import { sweepResultant } from '../../src/physics/resultant-sweep.ts';

const origin = new URL(process.argv[2] || 'http://127.0.0.1:8684');
assert.ok(['localhost','127.0.0.1'].includes(origin.hostname));
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM});
const index = itemsOf(lesson).findIndex(i => i.kind==='screen' && i.screen.kind==='challenge');
assert.ok(index>=0);
try {
  for (const [width,height] of [[320,568],[390,844]]) {
    const page = await browser.newPage({viewport:{width,height},colorScheme:width===320?'dark':'light',isMobile:true,hasTouch:true,
      reducedMotion:width===320?'reduce':'no-preference'});
    page.setDefaultTimeout(25000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    // Expo development reports a raw <View> child via console.error, not pageerror.
    // Its error overlay can mask the footer before Check answer can be tapped.
    page.on('console', e => { if (e.type()==='error') errors.push(e.text()); });
    const key = 'progress/v2/'+lesson.id;
    const seed = {...startState,index,outcomes:{base:'assisted'},picks:{base:'10 km'},wrong:{base:['14 km']}};
    const btn = name => page.getByRole('button',{name,exact:true});
    const field = page.getByRole('textbox',{name:'Minimum resultant length in metres'});
    const fit = async () => {
      assert.deepEqual(errors,[]);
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
    async function geometry(angle) {
      const expected = sweepResultant(angle);
      const x = 25+33*expected.east, y = 112-33*expected.north;
      await page.waitForFunction(({x,y})=>['sweep-second-arrow','sweep-resultant'].every(id=>{
        const el=document.querySelector('[data-testid="'+id+'"]');
        const match=el?.getAttribute('d')?.match(/^M[\d.]+ [\d.]+L([\d.]+) ([\d.]+)/);
        return match&&Math.abs(Number(match[1])-x)<.1&&Math.abs(Number(match[2])-y)<.1;
      }),{x,y});
      const length = (await page.getByText(/^Resultant:/).textContent()).match(/([\d.]+) m/)[1];
      assert.equal(Number(length),Number(expected.length.toFixed(2)));
      for(const action of ['Same way','At 90°','Opposite','Why?']) assert(await btn(action).isVisible(),action+' is stranded on another page');
      assert.equal(await btn(angle===0?'Same way':angle===90?'At 90°':'Opposite').getAttribute('aria-pressed'),'true');
      await fit();
    }
    try {
      await page.addInitScript(({key,lessonId,revision,seed})=>{
        if(sessionStorage.seeded)return;
        sessionStorage.seeded='1';
        localStorage.setItem('prefs/v1',JSON.stringify({mode:'system',sound:false,haptics:false}));
        localStorage.setItem('finished/v1',JSON.stringify(['average-speed','distance-direction','position-graph','velocity-graph','another-seat','constant-acceleration','measuring-g']));
        localStorage.setItem('course/v1','mechanics-materials');
        localStorage.setItem(key,JSON.stringify({v:2,lessonId,revision,state:seed,updatedAt:Date.now()}));
      },{key,lessonId:lesson.id,revision:lesson.progressRevision,seed});
      await page.goto(origin.href);
      const learn=page.getByRole('tab',{name:'Learn',exact:true});
      await learn.waitFor(); await btn('Skip the opening animation').waitFor({state:'hidden',timeout:11000}); await learn.click();
      if(await btn('Open course map').isVisible()) await btn('Open course map').click();
      await page.waitForURL(/\/learn(?:\?|$)/);
      await page.getByRole('button',{name:/^Adding and resolving vectors,/,pressed:true}).waitFor();
      const resume = await page.waitForFunction(() => Array.from(document.querySelectorAll('button,[role=button]')).find(el=>{
        if(el.textContent.trim()!=='Continue' || el.closest('[inert]')) return false;
        const r=el.getBoundingClientRect();return r.width>0&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      }));
      await resume.asElement().click(); await page.waitForURL(/\/lesson\/adding-vectors(?:\?|$)/);
      await btn('Close the lesson').waitFor(); await page.evaluate(()=>document.fonts.ready);
      await reach(page.getByRole('img',{name:/First arrow 5 metres right from Start/})); await shot('question');
      assert.equal(await page.getByTestId('sweep-resultant').count(),0);
      assert.equal(await btn('Why?').count(),0);
      await check('2 km'); await page.getByText(/Use metres/).waitFor();
      assert(await field.isVisible()); assert.equal(await page.getByTestId('sweep-resultant').count(),0);
      await check('-2'); await page.getByText(/A magnitude cannot be negative/).waitFor();
      assert(await field.isVisible());
      await check('8'); await page.getByRole('heading',{name:'Not quite'}).waitFor();
      await geometry(0); await shot('same');
      await click('At 90°'); await geometry(90); await shot('right-angle');
      await click('Opposite'); await geometry(180); await shot('opposite');
      await click('Why?'); await page.getByText(/Draw from Start to the final tip/).last().waitFor();
      await click('Back to lesson'); await click('Try again'); await reach(field);
      assert.equal(await field.inputValue(),'8'); assert.equal(await page.getByTestId('sweep-resultant').count(),0);
      await check('5,8'); await geometry(90); await page.getByText(/the length at 90°/).last().waitFor();
      await click('Try again'); await check('2 m'); await geometry(180);
      await page.getByRole('heading',{name:'Correct',exact:true}).waitFor(); await click('Continue');
      await page.getByRole('heading',{name:'Skill check',exact:true}).waitFor();
      const state = await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).state,key);
      for(const prop of ['outcomes','picks','wrong','marks']) assert.deepEqual(state[prop],seed[prop]);
      assert.deepEqual(errors,[]);
      console.log('PASS '+width+'×'+height+': real Learn entry, valid and invalid predictions, angle changes and SVG endpoints, same-screen controls, Why, retry, unchanged progress.');
    } catch (e) { console.error((await page.locator('body').innerText()).slice(0,2000));await shot('failed');throw e; }
    finally { await page.close(); }
  }
} finally { await browser.close(); }
