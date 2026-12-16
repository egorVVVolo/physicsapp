// Sweep actual Expo web routes with isolated local progress. Do not use this on a learner's browser.
// Run: QA_REPORT=/tmp/phone.jsonl PLAYWRIGHT_MODULE=/path/to/playwright PLAYWRIGHT_CHROMIUM=/path/to/chromium \
//   node scripts/qa/phone-screen-audit.mjs http://127.0.0.1:8493
// QA_WIDTHS=320,390; QA_LESSONS=f-ma,average-speed; QA_SAMPLE=1 selects first, mid, and first exam card.
// QA_STEPS=lesson:screen (comma-separated) isolates specific canonical checkpoints.
// QA_CAPTURE=lesson:screen (comma-separated) keeps passing screenshots too when QA_SCREENSHOTS is set.
// QA_EXPLORE=1 selects all slider experiments, then checks the model, wrong prediction, correction and return.
// QA_LARGE_TYPE=1 simulates enlarged browser text, allowing only a proven keyboard/wheel-accessible overflow escape.
// QA_REDUCE=1 requests reduced motion on every width for a fast geometry pass.
// QA_VIEWPORTS=320x568,390x844 overrides widths. QA_WORKERS=2. Default exits nonzero on any failed page.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { course } from '../../src/content/course.ts';
import { lessons } from '../../src/content/lessons.ts';
import { learnerScreen } from '../../src/content/learner-screen.ts';
import { coverButtonLabel, itemsOf } from '../../src/session/logic.ts';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8493');
assert.ok(['127.0.0.1','localhost','[::1]'].includes(origin.hostname), 'use a local export only');
const report = process.env.QA_REPORT;
if (report) writeFileSync(report, '');
const shots = process.env.QA_SCREENSHOTS;
const selectedShots=new Set((process.env.QA_CAPTURE||'').split(',').filter(Boolean));
if (shots) mkdirSync(shots,{recursive:true});
const widths = (process.env.QA_WIDTHS || '320,390').split(',').map(Number);
const layouts = process.env.QA_VIEWPORTS ? process.env.QA_VIEWPORTS.split(',').map(s=>s.split('x').map(Number)) : widths.map(w=>[w,w===320?568:844]);
const ids = process.env.QA_LESSONS?.split(',');
const rows = course.levels.flatMap(l=>l.lessons).filter(r=>r.ready && (!ids || ids.includes(r.id)));
assert.ok(rows.length && (!ids || rows.length===ids.length),'missing ready lesson');
const selectedSteps = process.env.QA_STEPS?.split(',');
const tasks = rows.flatMap(r=>{
 const lesson=lessons[r.id]; const items=itemsOf(lesson);
 const sample=new Set([0,Math.floor(lesson.story.length/2),lesson.story.length+1,items.length-1]);
 return items.flatMap((it,index)=>((process.env.QA_SAMPLE && !sample.has(index)) || (process.env.QA_EXPLORE && !(it.kind==='screen'&&it.screen.kind==='explore')))?[]:[{
  id:r.id, index, edition:lesson.edition, revision:lesson.progressRevision, step:it.kind==='screen'?it.screen.id:'check-intro',
  kind:it.kind==='screen'?it.screen.kind:it.kind,
  paragraphs:it.kind==='screen'&&it.screen.kind==='text'?it.screen.body:[],
  worked:it.kind==='screen'&&it.screen.kind==='worked'?it.screen.steps.length:0,
  choices:it.kind==='screen'&&it.screen.kind==='explore'?learnerScreen(r.id,it.screen).question.options:undefined,
  cover:coverButtonLabel(lesson,index),
 }]);
}).filter(t=>!selectedSteps || selectedSteps.includes(t.id+':'+t.step));
assert.ok(tasks.length,'no checkpoints selected');
const selectedLessons=new Set(tasks.map(t=>t.id)).size;
const workers=Number(process.env.QA_WORKERS || 2);
assert.ok(workers>=1 && workers<=8);
let captured=0, failed=0, checked=0;
const emit = row => {
 captured++; if(row.issues.length) failed++;
 if(report) appendFileSync(report,JSON.stringify(row)+'\n');
 else console.log(JSON.stringify(row));
};
const browser=await chromium.launch({
 ...(process.env.PLAYWRIGHT_CHROMIUM ? {executablePath:process.env.PLAYWRIGHT_CHROMIUM}:{}),
 args:['--disable-dev-shm-usage'],
});
// Measure the *content pane*, not just body.scrollHeight: RN Web makes a nested scroll area
// that can hide an entire exercise while its fixed Check button still looks fine.
function inspect(){
 const shown = e => !e.closest('[inert],[hidden],[aria-hidden="true"]') &&
    e.checkVisibility({opacityProperty:true,visibilityProperty:true,contentVisibilityAuto:true}) &&
    e.getBoundingClientRect().width>0 && e.getBoundingClientRect().height>0;
 const name = e => (e.getAttribute('aria-label')||e.innerText||e.textContent||e.id||e.tagName).trim().replace(/\s+/g,' ').slice(0,75);
 const els = [...document.querySelectorAll('body *')].filter(e=>e instanceof HTMLElement && shown(e));
 const overflow=[];
 for(const e of els){
  if(e.clientHeight<30)continue;
  const s=getComputedStyle(e), delta=e.scrollHeight-e.clientHeight;
  if((e===document.scrollingElement || ['auto','scroll'].includes(s.overflowY)) && delta>3){
   overflow.push({by:delta,at:e.dataset.testid||name(e),h:e.clientHeight});
  }
 }
 const clip = (e,box)=>{
  let top=0,bottom=innerHeight,left=0,right=innerWidth;
  for(let n=e.parentElement;n&&n!==document.body;n=n.parentElement){
   const s=getComputedStyle(n), r=n.getBoundingClientRect();
   if(['hidden','clip','auto','scroll'].includes(s.overflowY)){top=Math.max(top,r.top);bottom=Math.min(bottom,r.bottom);}
   if(['hidden','clip','auto','scroll'].includes(s.overflowX)){left=Math.max(left,r.left);right=Math.min(right,r.right);}
  }
  return Math.round(Math.max(top-box.top,box.bottom-bottom,left-box.left,box.right-right,0));
 };
 const controls=[], clippedText=[], figures=[];let largeTextLeaves=0;
 for(const e of els){
  if(e.matches('[role="button"],[role="radio"],[role="slider"],button,input,textarea')){
   const b=e.getBoundingClientRect();const cut=clip(e,b);
   controls.push({label:name(e),cut,h:Math.round(b.height),y:Math.round(b.top)});
  }
  if(e.matches('button,input,textarea,script,style') || ![...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())) continue;
  for(const node of e.childNodes)if(node.nodeType===3 && node.textContent.trim()){
   if(parseFloat(getComputedStyle(e).fontSize)>=28)largeTextLeaves++;
   const range=document.createRange();range.selectNodeContents(node);
   const rects=[...range.getClientRects()].filter(r=>r.width>0&&r.height>0);
   const cut=Math.max(0,...rects.map(r=>clip(e,r)));
   // A few CSS pixels of font ink can extend past its line box by design.
   if(cut>4)clippedText.push({label:node.textContent.trim().slice(0,70),cut});
  }
 }
 for(const svg of document.querySelectorAll('svg')){
   // Authored SVGs with a labelled accessible parent deliberately use aria-hidden.
   if(!svg.checkVisibility({opacityProperty:true,visibilityProperty:true}) || svg.closest('[inert],[hidden]'))continue;
   const box=svg.getBoundingClientRect();
   if(box.width<110 || box.height<45) continue;
   figures.push({name:svg.closest('[role="img"]')?.getAttribute('aria-label')?.slice(0,65),w:Math.round(box.width),h:Math.round(box.height),cut:clip(svg,box)});
 }
 const testVisible = id=>[...document.querySelectorAll('[data-testid="'+id+'"]')].some(shown);
 return {width:innerWidth,height:innerHeight,doc:document.documentElement.scrollWidth,largeTextLeaves,
  fallback:testVisible('phone-page-fallback'),paged:testVisible('phone-lesson-frame'),
  overflow,clippedText:clippedText.slice(0,5), clippedControls:controls.filter(c=>c.cut>3).slice(0,7),
  figures,controls:controls.length,footer:controls.at(-1),pageLabel:document.querySelector('[data-testid="phone-page-indicator"]')?.textContent?.trim()||null};
}
async function settle(p,ms=120){
 await p.evaluate(()=>document.fonts.ready.then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))));
 if(ms) await p.waitForTimeout(ms);
}
async function testScrollEscape(p){
 const body=p.getByTestId('phone-page-body');
 const b=await body.boundingBox();
 if(!b || !await body.evaluate(e=>['auto','scroll'].includes(getComputedStyle(e).overflowY)))return false;
 const metrics=()=>body.evaluate(e=>({at:e.scrollTop,max:e.scrollHeight-e.clientHeight}));
 const before=await metrics();
 if(before.max<4)return false;
 await p.mouse.move(b.x+Math.min(16,b.width/2),b.y+b.height/2);
 await p.mouse.wheel(0,before.max+100);
 try{await p.waitForFunction(()=>{const n=document.querySelector('[data-testid="phone-page-body"]');return n&&n.scrollTop>=n.scrollHeight-n.clientHeight-2;},undefined,{timeout:1500});}
 catch{return false;}
 await p.mouse.wheel(0,-before.max-100);
 try{await p.waitForFunction(()=>{const n=document.querySelector('[data-testid="phone-page-body"]');return n&&n.scrollTop<=1;},undefined,{timeout:1500});}
 catch{return false;}
 return true;
}
async function inspectPages(p,t,at,errors,width,height){
 const key={lesson:t.id,at,kind:at.startsWith('cover')?'cover':t.kind,index:t.index,viewport:width+'x'+height,...(process.env.QA_LARGE_TYPE?{largeType:true}:{})};
 const seen=new Set();let page=0, firstLabel=null;
 for(;;){
   page++;
   const a=await p.evaluate(inspect);
   const issues=[];
   if(errors.length)issues.push('pageerror: '+errors.join('; ').slice(0,240));
   if(a.width!==a.doc)issues.push('horizontal overflow');
   if(process.env.QA_LARGE_TYPE && a.largeTextLeaves===0)issues.push('missing enlarged text');
   const escape=Boolean(process.env.QA_LARGE_TYPE && a.fallback && a.overflow.length && await testScrollEscape(p));
   if(escape)a.verifiedScrollEscape=true;
   if(a.overflow.length && !escape)issues.push('vertical scroll');
   if(!escape && a.clippedControls.length)issues.push('clipped control');
   if(!escape && a.clippedText.length)issues.push('clipped text');
   if(!escape && a.figures.some(f=>f.cut>3)) issues.push('clipped figure');
   if(!a.footer || a.controls<2)issues.push('missing lesson action');
   if(a.footer?.h<43 || a.footer?.cut>3)issues.push('terminal control below 44px or clipped');
   if(page===1)firstLabel=a.pageLabel;
   const k=a.pageLabel||'(single)';
   if(seen.has(k)) {issues.push('page navigation loop or stuck label');emit({...key,page,issues,...a});break;}
   seen.add(k);
   emit({...key,page,issues,...a});
   if(shots && (issues.length || selectedShots.has(t.id+':'+at)))await p.screenshot({path:resolve(shots,[t.id,at,width,page].join('-')+'.png')});
   const next=p.getByTestId('phone-page-next').getByRole('button').or(p.getByRole('button',{name:'View next part',exact:true}));
   if(!await next.count() || !await next.first().isVisible() || !await next.first().isEnabled())break;
   if(page>=40) throw Error('More than 40 presentation pages on one checkpoint');
   // A navigation control that only appears after Playwright auto-scrolls is not a pass.
   await next.first().click();await settle(p,60);
 }
 // Verify Back on 1 multi-page checkpoint per lesson, without ticking course progress.
 if(page>1 && t.index===0 && !at.startsWith('cover')){
   const back=p.getByTestId('phone-page-back');
   for(let i=1;i<page;i++){await back.click(); await settle(p,40);}
   assert.equal((await p.evaluate(inspect)).pageLabel,firstLabel,'Back did not restore the initial presentation page');
 }
}
async function rewind(p){
 const back=p.getByTestId('phone-page-back');
 for(let i=0;i<40 && await back.isVisible() && await back.isEnabled();i++){await back.click(); await settle(p,45);}
}
async function findPart(p,locator){
 if(await locator.isVisible())return true;
 await rewind(p);
 for(let i=0;i<40;i++){
  if(await locator.isVisible())return true;
  const next=p.getByTestId('phone-page-next').getByRole('button');
  if(!await next.isVisible())return false;
  await next.click();await settle(p,60);
 }
 return false;
}
async function explore(p,t,errors,w,h){
 const knob=p.getByRole('slider').first();
 assert.ok(await findPart(p,knob),'cannot reach model slider');
 const before=await knob.getAttribute('aria-valuenow');
 await knob.press('ArrowRight');
 if(await knob.getAttribute('aria-valuenow')===before)await knob.press('ArrowLeft');
 let modified=await knob.getAttribute('aria-valuenow');assert.notEqual(modified,before);
 const go=p.getByRole('button',{name:'Go to question',exact:true});assert.ok(await findPart(p,go),'cannot reach question from the model');
 const target=t.id==='conservation'&&t.step==='longer'?{value:6.4,step:0.1}:t.id==='power'&&t.step==='gate-pair'?{value:8,step:1}:null;
 if(target){
  assert.ok(await go.isDisabled(),'moving one tick did not reach the experimental target');
  assert.ok(await findPart(p,knob));
  const n=Math.round((target.value-Number(modified))/target.step);
  for(let i=0;i<Math.abs(n);i++)await knob.press(n<0?'ArrowLeft':'ArrowRight');
  modified=await knob.getAttribute('aria-valuenow');assert.equal(Number(modified),target.value);
  assert.ok(await findPart(p,go));
 }
 await go.click();
 const probe=async suffix=>{await settle(p,140);await rewind(p);await inspectPages(p,t,t.step+'~'+suffix,errors,w,h);};
 await probe('prediction');
 const locate=text=>p.getByRole('radio',{name:text,exact:true});
 const wrong=t.choices.find(x=>!x.correct),right=t.choices.find(x=>x.correct);
 assert.ok(wrong && right);
 const miss=locate(wrong.label);assert.ok(await findPart(p,miss),'cannot reach incorrect prediction');await miss.click();
 await probe('try-again');
 const hit=locate(right.label);assert.ok(await findPart(p,hit),'cannot reach correct prediction after a miss');await hit.click();
 await probe('explanation');
 const back=p.getByRole('button',{name:'Back to the model',exact:true});assert.ok(await findPart(p,back));await back.click();await settle(p,220);
 assert.ok(await findPart(p,knob));assert.equal(await knob.getAttribute('aria-valuenow'),modified,'model reset during the return');
 const st=await p.evaluate(id=>JSON.parse(localStorage.getItem('progress/v2/'+id)).state,t.id);
 assert.equal(st.index,t.index);assert.deepEqual(st.outcomes,{});
}
async function deeperReading(p,t,errors,w,h){
 // Follow local explanations without crossing the lesson index. Not a substitute for solving interactive labs.
 if(!await p.getByTestId('phone-lesson-frame').count()) return;
 if(t.kind !== 'text' && t.kind !== 'worked')return;
 const special=p.getByRole('button',{name:'Next view',exact:true});
 const label=await special.isVisible()?'Next view':t.kind==='worked'?'Next step':'Continue';
 const limit=label==='Next view'?2:t.kind==='worked'?t.worked+1:t.paragraphs.length;
 for(let n=1;n<Math.min(16,limit);n++){
   const action=p.getByRole('button',{name:label,exact:true});
   if(!await action.isVisible()||!await action.isEnabled())break;
   // Custom Motion lessons with the same nominal 'text' kind run their own sequence.
   // Never assume a standard paragraph if it isn't the one actually on screen.
   if(label==='Continue' && !await p.getByText(t.paragraphs[n-1],{exact:true}).first().isVisible())break;
   await action.click();await settle(p,130);
   const id=p.locator('[data-testid^="lesson-step-"]').first();
   if(await id.count())assert.equal(await id.getAttribute('data-testid'),'lesson-step-'+t.id+'-'+t.step,'reading navigation changed the assessed checkpoint');
   const back=p.getByTestId('phone-page-back');
   for(let b=0;b<40 && await back.isVisible() && await back.isEnabled();b++){await back.click();await settle(p,35);}
   await inspectPages(p,t,t.step+'~reading-'+(n+1),errors,w,h);
 }
}
async function runWorker(width,height,queue){
 const reduce=width===320 || Boolean(process.env.QA_REDUCE);
 const context=await browser.newContext({viewport:{width,height},colorScheme:width===320?'dark':'light',reducedMotion:reduce?'reduce':'no-preference',hasTouch:true});
 let page, loaded = 0, crashed = false, errors=[];
 const freshPage=async()=>{
   if(page) await page.close().catch(()=>{});
   page=await context.newPage(); page.setDefaultTimeout(7500); loaded=0; crashed=false;
   page.on('pageerror',e=>errors.push(e.message));page.on('crash',()=>{crashed=true;});
 };
 // Each new document seeds only its requested canonical checkpoint; no test-only app route.
 await context.addInitScript(()=>{
  const q = new URLSearchParams(location.search),id=location.pathname.split('/').pop();
  const index=Number(q.get('qa-index')); if(!Number.isInteger(index)||!q.has('qa-index'))return;
  localStorage.setItem('prefs/v1',JSON.stringify({mode:'system',sound:false,haptics:false}));
  const rev=q.get('qa-revision');
  localStorage.setItem('progress/v2/'+id,JSON.stringify({v:2,lessonId:id,revision:rev?Number(rev):undefined,updatedAt:Date.now(),state:{index,outcomes:{},picks:{},finished:false,wrong:{},activeMs:100,lastAt:null}}));
 });
 try{
   for(let t;(t=queue.shift());){
    // Recycle renderers rather than accumulate hundreds of routed animation trees in one tab.
    if(!page || crashed || ++loaded>=16) await freshPage();
    errors=[];
    try{
     const u=new URL('/lesson/'+t.id,origin);u.searchParams.set('qa-index',t.index);if(t.revision!=null)u.searchParams.set('qa-revision',t.revision);
     const res=await page.goto(u.href,{waitUntil:'domcontentloaded'});
     assert.equal(res?.status(),200);
     const close=page.getByRole('button',{name:'Close the lesson',exact:true});await close.waitFor();
     if(process.env.QA_LARGE_TYPE){
      // Native OS font scaling can't be driven from Chromium. This explicitly changes rendered
      // web glyphs (not just devicePixelRatio), forcing the layout to remeasure wrapping.
      await page.addStyleTag({content:'div[dir="auto"],input,textarea{font-size:29px!important;line-height:39px!important;}'});
      await settle(page,100);
     }
     if(t.edition!=='motion'){
      if(t.index===0){await settle(page,reduce?90:550);await inspectPages(page,t,'cover',errors,width,height);
       assert.equal(await page.getByTestId('lesson-cover-'+t.id).count(),1);
      }
      // Covers can also paginate when type is very large. Do not rely on an invisible primary action.
      for(let j=0;j<20 && await page.getByTestId('phone-page-next').getByRole('button').isVisible();j++){
        await page.getByTestId('phone-page-next').getByRole('button').click();await settle(page,40);
      }
      await page.getByRole('button',{name:t.cover,exact:true}).click();
     }
     await close.waitFor();
     await page.getByRole('button',{name:'Skip the opening animation'}).waitFor({state:'hidden',timeout:12000});
     await settle(page,reduce?95:540);
     const step=page.locator('[data-testid^="lesson-step-"]').first();
     if(await step.count())assert.equal(await step.getAttribute('data-testid'),'lesson-step-'+t.id+'-'+t.step);
     await inspectPages(page,t,t.step,errors,width,height);
     if(process.env.QA_EXPLORE)await explore(page,t,errors,width,height);
     if(!process.env.QA_INITIAL_ONLY)await deeperReading(page,t,errors,width,height);
     checked++;
    }catch(error){emit({lesson:t.id,at:t.step,kind:t.kind,index:t.index,viewport:width+'x'+height,issues:['navigation: '+error.message.slice(0,380)],errors});}
   }
 }finally{await context.close();}
}
try{
 for(const [w,h] of layouts){
  const q=[...tasks];await Promise.all(Array.from({length:Math.min(workers,q.length)},()=>runWorker(w,h,q)));
 }
}finally{await browser.close();}
console.log(JSON.stringify({readyLessons:selectedLessons,checkpoints:tasks.length,layouts:layouts.length,visited:checked,pages:captured,flagged:failed,report}));
if(failed)process.exitCode=1;
