// Run from the source checkout matching a served web export. Requires Node 24 and Playwright.
// APP_URL=http://127.0.0.1:8240 CHROMIUM_PATH=/path/to/chromium node scripts/audit-lesson-transitions.mjs
// Each case gets private, disposable browser storage. Nothing is written to a real learner's profile.
// Samples resume → Skill check → first assessed card in *every* ready lesson, not every frame of every task.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readyRefs } from '../src/session/progress.ts';
import { lessons } from '../src/content/lessons.ts';
import { PEDAL_WITH_SKETCH } from '../src/content/turning-forces.ts';
import { itemsOf, chapterOf, figOf, startState } from '../src/session/logic.ts';

const source = readyRefs.map(({r}) => {
  const lesson = lessons[r.id], items = itemsOf(lesson), intro = items.findIndex(x => x.kind === 'checkIntro');
  assert(intro > 0 && items[intro+1]?.phase === 'check', r.id);
  return { id:r.id, hasCover:lesson.edition !== 'motion', revision:lesson.progressRevision, intro, first:items[intro+1].screen, edges:items.length-1,
    chapterEdges:items.filter((_, i) => i>0 && chapterOf(lesson, i)!==null && chapterOf(lesson,i-1)!==null &&
      chapterOf(lesson,i)>chapterOf(lesson,i-1)).length,
    sameFigureEdges:items.filter((x,i) => i>0 && figOf(x)?.kind && figOf(x).kind===figOf(items[i-1])?.kind).length };
});
console.error('Source inventory:', source.length,'ready lessons,',source.reduce((n,x)=>n+x.edges,0),'adjacent screen pairs,',
  source.reduce((n,x)=>n+x.chapterEdges,0),'chapter boundaries,',source.reduce((n,x)=>n+x.sameFigureEdges,0),'consecutive matching figure kinds.');
if (process.argv.includes('--inventory')) {
  console.log(JSON.stringify(source.map(({first,...row})=>({...row, firstCheck:first.id})),null,2));
  process.exit(0);
}
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = new URL(process.env.APP_URL ?? 'http://127.0.0.1:8240/');
if (!['localhost','127.0.0.1','[::1]'].includes(base.hostname)) throw Error('Use a loopback-only preview.');
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined, headless:true});
const rows=[];
async function run(lesson, reduced, width, mode) {
  const context = await browser.newContext({ viewport:{width,height:760}, reducedMotion:reduced?'reduce':'no-preference',colorScheme:mode});
  const metrics={id:lesson.id, reduced, width, mode}, errors=[];
  try {
    await context.addInitScript(({key,save,mode})=>{
      // The legacy lessons resume via a cover; Motion resumes straight into the splash.
      // Anchor to the splash actually mounting, not navigation/network or the launch overlay.
      const observer=new MutationObserver(()=>{
        if(!document.body?.querySelector('[role=heading],h1,h2'))return;
        const el=[...document.querySelectorAll('button,[role=button]')].find(x=>x.textContent.trim()==='Start');
        const title=[...document.querySelectorAll('[role=heading],h1,h2')].find(x=>x.textContent.trim()==='Skill check');
        if(!el || !title)return;
        observer.disconnect();const t=performance.now();
        const sample=()=>{let a=1;for(let n=el;n;n=n.parentElement)a*=+getComputedStyle(n).opacity;
          if(a>=.8){window.__auditReadable=performance.now()-t;}else if(el.isConnected)requestAnimationFrame(sample);};
        requestAnimationFrame(sample);
      });observer.observe(document,{subtree:true,childList:true});
      localStorage.setItem(key,JSON.stringify(save));
      localStorage.setItem('prefs/v1',JSON.stringify({mode,sound:false,haptics:false}));
    }, {key:'progress/v2/'+lesson.id,save:{v:2,lessonId:lesson.id,revision:lesson.revision,state:{...startState,index:lesson.intro},updatedAt:Date.now()},mode});
    const p = await context.newPage();
    p.setDefaultTimeout(7500);
    p.on('pageerror',e=>errors.push(String(e)));
    const route = new URL('lesson/'+lesson.id,base.href.replace(/\/?$/,'/'));
    await p.goto(route.href,{waitUntil:'domcontentloaded'});
    const start=p.getByRole('button',{name:'Start',exact:true});
    const cover=p.getByRole('button',{name:/Continue.*Skill check/i});
    await (lesson.hasCover?cover:start).waitFor();
    const skip=p.getByRole('button',{name:/Skip the opening animation/i});
    if (await skip.isVisible()) await skip.click();
    if(lesson.hasCover)await cover.click();
    await start.waitFor();
    await p.waitForFunction(()=>Number.isFinite(window.__auditReadable));
    metrics.readableStartMs=Math.round(await p.evaluate(()=>window.__auditReadable));
    metrics.closeButtons=await p.getByRole('button',{name:'Close the lesson',exact:true}).count();
    const startBox=await start.boundingBox();
    assert(startBox?.height>=44 && startBox.x>=-1 && startBox.x+startBox.width<=width+1,'Start clipped or too small');
    await start.evaluate(el=>el.addEventListener('click',()=>{
      let peak=0;const t=performance.now();const tick=()=>{peak=Math.max(peak,document.documentElement.scrollWidth-innerWidth);
      if(performance.now()-t<500)requestAnimationFrame(tick);else window.__auditPeak=peak;};requestAnimationFrame(tick);},{once:true,capture:true}));
    await start.click();
    await start.waitFor({state:'detached'});
    await p.waitForFunction(({id,i})=>JSON.parse(localStorage.getItem('progress/v2/'+id))?.state?.index===i,{id:lesson.id,i:lesson.intro+1});
    // A committed index alone is not enough: verify the arriving card actually renders and has actions.
    // Motion's timed photo task has a custom prompt; never use the cover or a hidden DOM element as proof.
    const normalize=s=>s.replace(/[^\p{L}\p{N}\s]/gu,' ').replace(/\s+/g,' ').toLowerCase().trim();
    const prompt=lesson.id==='moments' && lesson.first.id==='pedal' ? PEDAL_WITH_SKETCH : lesson.first.prompt ?? '';
    const candidate=normalize(prompt).split(' ').filter(Boolean).slice(0,5).join(' ');
    const anchors=[candidate].filter(Boolean);
    assert(anchors.length>0, 'No expected first-question text for '+lesson.id);
    await p.waitForFunction(anchors=> {
      const t=document.body.innerText.replace(/[^\p{L}\p{N}\s]/gu,' ').replace(/\s+/g,' ').toLowerCase();
      return anchors.some(a=>t.includes(a));
    },anchors);
    await p.waitForFunction(()=>[...document.querySelectorAll('button,[role="button"],input')].some(b=> {
      if (/^(close|leave|exit|back)/i.test(b.getAttribute('aria-label')||b.innerText||'')) return false;
      const r=b.getBoundingClientRect();return r.width>0 && r.height>0;
    }));
    await p.waitForFunction(()=>Number.isFinite(window.__auditPeak));
    metrics.peakOverflow=await p.evaluate(()=>window.__auditPeak);
    metrics.settledOverflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
    assert(metrics.settledOverflow<=1,'Document overflows horizontally: '+metrics.settledOverflow);
    const saved=await p.evaluate(id=>JSON.parse(localStorage.getItem('progress/v2/'+id)).state,lesson.id);
    assert.deepEqual(saved.outcomes,{},'Navigation graded an unanswered task');
    assert.deepEqual(saved.marks??{},{},'Navigation awarded marks');
    metrics.pageErrors=errors;
    assert.equal(metrics.closeButtons,1,'Duplicate accessible Close action');
    assert(metrics.readableStartMs<500,'Rings delayed Start for '+metrics.readableStartMs+'ms');
    metrics.transitionOk=true;
    if(errors.length) throw Error(errors.join('; '));
    metrics.ok=true;
  }catch(e){metrics.ok=false;metrics.error=String(e).slice(0,650);}
  finally{await context.close();}
  return metrics;
}
try {
  const jobs=source.filter(l=>!process.env.LESSON || process.env.LESSON===l.id).flatMap(l=>[
    [l,false,390,'light'],[l,true,320,'dark'],
    ...(process.argv.includes('--full')?[[l,true,320,'light'],[l,false,390,'dark']]:[]),
  ]);
  assert(jobs.length,'No ready lessons selected');
  // Modest default concurrency minimizes interference when reporting descriptive (not thresholded) time.
  const n=Math.max(1,Math.min(4,Number(process.env.JOBS)||2));
  await Promise.all(Array.from({length:n},async()=>{while(jobs.length){const args=jobs.shift(); const row=await run(...args);rows.push(row);console.error(row.ok?'PASS':'FAIL',row.id,row.width,row.mode,row.readableStartMs??'-',row.error??'');}}));
}finally{await browser.close();}
const failed=rows.filter(r=>!r.ok).length;
console.log(JSON.stringify({sourceLessons:source.length,cases:rows,failed},null,2));
if(failed) process.exitCode=1;
