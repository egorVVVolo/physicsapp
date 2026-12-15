// Sweep actual later lesson screens; grading and physics are checked by the case-specific QA too.
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
const require=createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const executablePath = process.env.PLAYWRIGHT_CHROMIUM;
const origin=new URL(process.argv[2]||'http://127.0.0.1:8340');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(origin.hostname),'local preview only');
const fixturePath = process.argv[3] || new URL('./late-lesson-fixtures.json', import.meta.url);
const targets = JSON.parse(await readFile(fixturePath, 'utf8'));
const shotDir = process.env.SCREENSHOT_DIR;
if (shotDir) await mkdir(shotDir, { recursive: true });
const importRepo = path => import(new URL('../../' + path, import.meta.url).href);
const [{course},{lessons},{itemsOf}]=await Promise.all([importRepo('src/content/course.ts'),importRepo('src/content/lessons.ts'),importRepo('src/session/logic.ts')]);
const ready=course.levels.flatMap(l=>l.lessons).filter(r=>r.ready);
if (!process.argv[3] || process.env.ALL==='1') assert.deepEqual(new Set(Object.keys(targets)),new Set(ready.map(r=>r.id)),'select a tested late screen in every ready lesson');
// Stress layouts cover split figures at 280px and the sticky footer in a short landscape window.
assert.ok(!process.env.QA_LAYOUTS || process.env.QA_LAYOUTS === 'stress','QA_LAYOUTS must be stress or unset');
const layouts=process.env.QA_LAYOUTS==='stress'
 ? [[280,550,'light','reduce'],[360,640,'dark','no-preference'],[768,440,'light','reduce']]
 : [[320,568,'dark','reduce'],[390,844,'light','no-preference']];
function figureAudit(visibilityOnly=false){
 const usable=[...document.querySelectorAll('svg')].flatMap(e=>{
  if (!e.checkVisibility({opacityProperty:true, visibilityProperty:true})) return [];
  const r=e.getBoundingClientRect();
  const group=e.closest('[role="img"]')?.getBoundingClientRect();
  // Before/after panels can each be narrower than 120px while together they form one labelled figure.
  if(r.height<36 || (r.width<120 && !(r.width>=84 && group && group.width>=120))) return [];
  if(visibilityOnly)return [true];
  const labels=[...e.querySelectorAll('text')].filter(t=>t.textContent?.trim()).map(t=>{
   const box=t.getBoundingClientRect();
   return {text:t.textContent.trim(),x0:box.left,x1:box.right,y0:box.top,y1:box.bottom};
  }).filter(x=>x.x0<x.x1&&x.y0<x.y1);
  const clipped=labels.filter(l=>l.x0<r.left-1.5||l.x1>r.right+1.5||l.y0<r.top-1.5||l.y1>r.bottom+1.5).map(l=>l.text);
  const overlap=[];
  for(let i=0;i<labels.length;i++)for(let j=i+1;j<labels.length;j++){
    const [a,b]=[labels[i],labels[j]];
    const x=Math.min(a.x1,b.x1)-Math.max(a.x0,b.x0), y=Math.min(a.y1,b.y1)-Math.max(a.y0,b.y0);
    if(x>=3&&y>=3) overlap.push([a.text,b.text,Math.round(x),Math.round(y)]);
  }
  return [{x:r.x,y:r.y,w:r.width,h:r.height,labels:labels.map(x=>x.text),clipped,overlap}];
 });
 return visibilityOnly?usable.length>0:{width:innerWidth,doc:document.documentElement.scrollWidth,usable};
}
// The authored figure and answer can deliberately occupy different parts on a
// short display. Follow the controls a learner sees rather than hidden DOM.
async function reach(page, visible, description) {
  const backward = page.getByRole('button', {name:'Previous part', exact:true});
  const forward = page.getByRole('button', {name:/^(?:Next part|View next part|Choose values|Compare with mark point)$/});
  async function advance(control) {
    for (let i=0;i<8;i++) {
      if (await visible()) return true;
      const button = control.filter({visible:true}).first();
      if (!await button.isVisible() || !await button.isEnabled()) return false;
      await button.click();
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    }
    return await visible();
  }
  if (await advance(backward) || await advance(forward)) return;
  assert.ok(await visible(), 'Could not reach ' + description);
}
const browser = await chromium.launch(executablePath ? { executablePath } : {});
let ok=0, failed=0, labelWarnings=0;
try {
  for(const [width,height,colorScheme,reducedMotion] of layouts){
   for(const [id, config] of Object.entries(targets)){
    const lesson=lessons[id];assert.ok(lesson&&ready.some(x=>x.id===id),id);
    const basename= typeof config==='string'?config:config.id;
    const index=itemsOf(lesson).findIndex(x=>x.kind==='screen'&&x.screen.id===basename);
    assert.ok(index>0,`${id}:${basename} must be a late screen, not an opening`);
    const c=await browser.newContext({viewport:{width,height},colorScheme,reducedMotion});
    const p=await c.newPage();p.setDefaultTimeout(7500);
    try {
      await p.addInitScript(({id,index,revision})=>{
        if(sessionStorage.seeded)return;
        sessionStorage.seeded='1';
        localStorage.setItem('prefs/v1',JSON.stringify({mode:'system',sound:false,haptics:false}));
        localStorage.setItem('progress/v2/'+id,JSON.stringify({v:2,lessonId:id,revision,updatedAt:1,state:{index,outcomes:{},picks:{},finished:false,wrong:{},activeMs:100,lastAt:null}}));
      },{id,index,revision:lesson.progressRevision});
      const errors = [], bootRecoveries = [];
      p.on('pageerror',e=>(/Minified React error #418/.test(e.message) ? bootRecoveries : errors).push(e.message));
      const nav=await p.goto(new URL('/lesson/'+id,origin).href,{waitUntil:'domcontentloaded'});
      assert.equal(nav.status(),200);
      await p.getByRole('button',{name:'Close the lesson',exact:true}).waitFor();
      await p.getByRole('button',{name:'Skip the opening animation'}).waitFor({state:'hidden',timeout:12000});
      if(lesson.edition!=='motion') await p.getByRole('button',{name:/^Continue ·/}).click();
      await p.getByTestId('lesson-step-' + id + '-' + basename).waitFor();
      await p.evaluate(()=>document.fonts.ready.then(()=>true));
      await p.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      for(const click of config.actions??[]) {
        const name = click.regex ? new RegExp(click.name) : click.name;
        const target = p.getByRole(click.role,{name,exact:click.exact??true}).filter({visible:true}).first();
        if (click.optional && !await target.isVisible()) continue;
        await reach(p, () => target.isVisible(), click.name);
        await target.click();
      }
      if(config.expected) {
        const target = (config.expectedRole
          ? p.getByRole(config.expectedRole, {name:new RegExp(config.expected,'i')})
          : p.getByText(config.expected,{exact:config.exact??false})).filter({visible:true}).first();
        await reach(p, () => target.isVisible(), config.expected);
      }
      await reach(p, () => p.evaluate(figureAudit,true), 'the figure');
      await p.waitForTimeout(reducedMotion==='reduce'?70:950);
      const audit=await p.evaluate(figureAudit);
      if(process.env.STRICT_OVERFLOW!=='0') assert.equal(audit.width,audit.doc,'sideways page spill');
      assert.ok(audit.usable.length,'no mounted figure');
      const action=p.getByRole('button',{name:/^(?:Check.*|Continue|Next part|Next step|Compare with mark point|Choose values|Back to lesson|Test.*|Try again|Try .*|View .*|Make a prediction|Keep going)$/})
        .filter({visible:true}).last();
      const bounds=await action.boundingBox();
      assert.ok(bounds && bounds.height>=44 && bounds.y+bounds.height<=height+1,'primary action outside viewport or below 44 px');
      assert.deepEqual(errors,[]);
      const notes=audit.usable.flatMap(f=>[
        ...f.clipped.map(text=>({kind:'clipped',text})),
        ...f.overlap.map(pair=>({kind:'overlap',pair})),
      ]);
      if(audit.width!==audit.doc) notes.push({kind:'baseline-sideways-overflow', expected:audit.width, actual:audit.doc});
      labelWarnings+=notes.length;
      if (shotDir) await p.screenshot({path:resolve(shotDir,`physicsapp-kent-visual-${id}-${width}.png`)});
      console.log(JSON.stringify({ok:true,id,at:basename,width,action:bounds.height,figures:audit.usable.map(({w,h,y,labels})=>({w:Math.round(w),h:Math.round(h),y:Math.round(y),labels})),notes,bootRecoveries:bootRecoveries.length}));
      ok++;
    }catch(error){failed++;console.log(JSON.stringify({ok:false,id,at:basename,width,error:error.message.slice(0,400)}));}
    finally{await c.close();}
   }
  }
}finally{await browser.close();}
console.log(`${ok}/${ok+failed} late-view checks passed; ${labelWarnings} label warnings to inspect visually`);
if(failed)process.exitCode=1;
