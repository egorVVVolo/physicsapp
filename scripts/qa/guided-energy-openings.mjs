// Neither cue nor actual tap target may require a separate part or auto-scroll.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
import { lessons } from '../../src/content/lessons.ts';
import { itemsOf } from '../../src/session/logic.ts';

const url = new URL(process.argv[2] ?? 'http://127.0.0.1:8632/physicsapp');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname), 'Use a local web export.');
const base = url.href.replace(/\/$/, '');
const out = process.env.QA_SHOTS;
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM,args:['--no-sandbox']});
if (out) mkdirSync(out, {recursive:true});
try {
  for (const [width,height,big,motion,colorScheme] of [[320,568,true,'reduce','dark'],[320,568,true,'no-preference','light'],[390,844,false,'no-preference','dark'],[1366,800,false,'no-preference','light']]) {
    const phone=width<600;
    for (const [id,step] of [['work','turn-pull'],['power','gate-pair']]) {
      const index=itemsOf(lessons[id]).findIndex(it=>it.screen?.id===step);
      const ctx=await browser.newContext({viewport:{width,height},isMobile:phone,hasTouch:phone,reducedMotion:motion,colorScheme});
      const p=await ctx.newPage(); p.setDefaultTimeout(9000);
      const errors=[]; p.on('pageerror', e=>errors.push(String(e))); p.on('response', r=>{if(r.status()>=400)errors.push(String(r.status())+' '+r.url());});
      await p.addInitScript(({id,index,revision,big})=>{
        localStorage.setItem('prefs/v1',JSON.stringify({mode:'system',sound:false,haptics:false}));
        localStorage.setItem('progress/v2/'+id,JSON.stringify({v:2,lessonId:id,revision,updatedAt:2,state:{index,outcomes:{},wrong:{},picks:{},finished:false,activeMs:100,lastAt:null}}));
        if(!big)return;
        const apply=()=>{if(!document.documentElement)return; const s=document.createElement('style');s.textContent='*{-webkit-text-size-adjust:150%!important;text-size-adjust:150%!important}';document.documentElement.append(s); return true;};
        if(!apply()){const obs=new MutationObserver(()=>{if(apply())obs.disconnect()});obs.observe(document,{subtree:true,childList:true});}
      },{id,index,revision:lessons[id].progressRevision,big});
      await p.goto(base+'/lesson/'+id+'?from=home');
      const screen=p.getByTestId('lesson-step-'+id+'-'+step);
      const cover=p.getByTestId('lesson-cover-'+id);
      await screen.or(cover).first().waitFor();
      if(await cover.isVisible()){
        const c=cover.getByRole('button',{name:/^(Start|Continue)/}).first();
        if(phone)await c.tap(); else await c.click();
      }
      await screen.waitFor();
      await p.evaluate(async()=>{await document.fonts.ready; for(let i=0;i<15;i++)await new Promise(requestAnimationFrame);});
      const get = () => p.evaluate(([width,height])=>{
        const pick=(selector)=>[...document.querySelectorAll(selector)].find(e=>!e.closest('[aria-hidden=true]')&&e.getBoundingClientRect().width>0);
        const sl=pick('[aria-valuemax][aria-valuenow]');
        const cue=[...document.querySelectorAll('[role=heading]')].find(e=>!e.closest('[aria-hidden=true]') && /case slides|floor arrow|Reach/.test(e.textContent));
        const bound=(e)=>{if(!e)return;let r=e.getBoundingClientRect();return [Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height),r.y>=0&&r.bottom<=height&&r.right<=width+1];};
        const field=sl, svg=[...(sl?.parentElement?.parentElement?.parentElement?.querySelectorAll('svg')??[])].find(el=>el.getBoundingClientRect().height>90);
        const b=field?.getBoundingClientRect(), hit=b?document.elementFromPoint(b.x+b.width/2,b.y+b.height/2):null;
        const inside=!!(hit&&sl?.contains(hit));
        return {cue:cue?.textContent,cueBox:bound(cue),svg:bound(svg),slider:bound(field),inside,pager:!!pick('[data-testid=phone-page-indicator]'),fallback:!!pick('[data-testid=phone-page-fallback]')};
      },[width,height]);
      const first=await get();
      if(out) await p.screenshot({path:resolve(out,`${width}-${motion}-${id}-start.png`)});
      {
        assert.ok(first.cueBox?.[4] && first.slider?.[4] && first.svg?.[4] && first.inside,`${width} ${id}: cue, evidence and usable slider must appear together`);
        assert.equal(first.fallback,false);
        const sl=p.locator('[aria-valuemax][aria-valuenow]').first();
        const before=await sl.getAttribute('aria-valuenow');
        if(phone){
          const [x,y,w,h]=first.slider;
          await p.touchscreen.tap(x+w*0.52,y+h/2);
        } else {
          await sl.focus();
          await p.keyboard.press('ArrowRight');
        }
        await p.waitForTimeout(180);
        assert.notEqual(await sl.getAttribute('aria-valuenow'),before,`${width} ${id}: hit did not update`);
        assert.deepEqual(errors,[]);
        console.log('PASS', width, big ? '150%' : 'normal text', motion, id, first.slider);
      }
      await ctx.close();
    }
  }
} finally { await browser.close(); }
