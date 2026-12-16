// Local real-screen regression for result labels, values, cropping and screen-reader prediction semantics.
// node scripts/qa/breakdown-stats.mjs http://127.0.0.1:8240 [--baseline]
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { lessons } from '../../src/content/lessons.ts';
import { itemsOf } from '../../src/session/logic.ts';
import { questionIds } from '../../src/content/types.ts';
const req=createRequire(import.meta.url);
const {chromium,devices}=req(process.env.PLAYWRIGHT_MODULE||'playwright');
const origin=new URL(process.argv[2]||'http://127.0.0.1:8240');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(origin.hostname),'Use disposable progress in a local export.');
const baseline=process.argv.includes('--baseline');
const base=origin.pathname.endsWith('/')?origin:new URL(origin.pathname+'/',origin);
const l=lessons.young,predict=l.story.find(s=>s.kind==='predict'),outcomes=Object.fromEntries(itemsOf(l).flatMap(i=>i.kind==='screen'?questionIds(i.screen).map(q=>[q,'independent']):[]));
const end=l.skillCheck.at(-1),marks=Object.fromEntries(end.parts.map(p=>[end.id+'.'+p.id,[p.marks,p.marks]]));
const finished={index:itemsOf(l).length-1,outcomes,marks,finished:false,wrong:{},activeMs:60000,lastAt:null};
const b=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM?{executablePath:process.env.PLAYWRIGHT_CHROMIUM}:{});
try{
  for(const [w,h,mode,guess] of [[320,568,'dark','wrong'],[390,844,'light','right'],[320,568,'dark','none'],[280,568,'light','wrong']]){
    if(baseline&&w===280)continue;
    const c=await b.newContext({...devices['iPhone SE'],viewport:{width:w,height:h},colorScheme:mode,reducedMotion:'reduce',deviceScaleFactor:1});
    try{
      const pick=guess==='none'?undefined:predict.options.find(o=>!!o.correct===(guess==='right')).id;
      await c.addInitScript(({lessonId,revision,finished,pick,predictId})=>{
        if(sessionStorage.seeded)return;sessionStorage.seeded='1';
        localStorage.setItem('progress/v2/'+lessonId,JSON.stringify({v:2,lessonId,revision,updatedAt:1,state:{...finished,picks:pick?{[predictId]:pick}:{}}}));
      },{lessonId:l.id,revision:l.progressRevision,finished,pick,predictId:predict.id});
      const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
      await p.goto(new URL('lesson/young',base).toString(),{waitUntil:'domcontentloaded'});
      await p.getByRole('button',{name:'Continue · Skill check'}).click();
      await p.getByTestId('lesson-step-young-steel-wire').waitFor();
      const pageNext = p.getByTestId('phone-page-next').getByRole('button');
      const settled = () => p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      const proceed = p.getByRole('button',{name:'Continue',exact:true});
      await settled();
      for(let i=0;i<8 && !await proceed.isVisible() && await pageNext.isVisible();i++) { await pageNext.click(); await settled(); }
      await proceed.click();
      await p.getByRole('heading',{name:'Lesson complete'}).waitFor();
      const open = p.getByRole('button',{name:baseline?/^(Continue|View results)$/:/^View results$/});
      let reachable = false;
      for(let i=0;i<12;i++){
        await settled();
        reachable = await open.click({trial:true,timeout:300}).then(()=>true,()=>false);
        if(reachable) break;
        if(await pageNext.isVisible()) await pageNext.click();
        else await p.waitForTimeout(70);
      }
      assert.equal(reachable,true,'A phone can reach the results action after its recap pages');
      await open.click();
      await p.getByRole('heading',{name:'Your breakdown'}).waitFor();
      const scope = p.getByText('Across the whole lesson', {exact:true});
      await settled();
      for(let i=0;i<8 && !await scope.isVisible() && await pageNext.isVisible();i++) { await pageNext.click(); await settled(); }
      await scope.waitFor();
      await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(100);
      const stats=await p.evaluate(baseline=>{
        const keys=baseline?['ON YOUR OWN','TIME','PREDICTION']:['On your own','Time','Prediction'];
        const nodes=[...document.querySelectorAll('div')];
        return keys.map(k=>{
          const el=nodes.find(x=>x.childNodes.length===1&&x.firstChild?.nodeType===3&&x.textContent===k);
          if(!el)return null;
          const range=document.createRange();range.selectNodeContents(el);
          const rects=[...range.getClientRects()], cell=el.parentElement.getBoundingClientRect();
          const siblings=el.parentElement.lastElementChild.getBoundingClientRect();
          return {key:k, accessible:el.parentElement.getAttribute('aria-label'), lines:new Set(rects.map(r=>Math.round(r.top))).size,
            ownWidth:Math.round(cell.width), top:Math.round(cell.top), bottom:Math.round(cell.bottom), contentWidth:Math.round(el.getBoundingClientRect().width),
            widestLine:Math.ceil(Math.max(...rects.map(r=>r.width))),font:getComputedStyle(el).fontSize,
            valuesTop:Math.round(siblings.top), valuesBottom:Math.round(siblings.bottom),valueWithin:el.parentElement.lastElementChild.scrollWidth<=el.parentElement.lastElementChild.clientWidth+1,
            valueIcons:el.parentElement.lastElementChild.querySelectorAll('svg').length};
        });
      }, baseline);
      console.log(w,mode,guess,JSON.stringify(stats));
      assert.ok(stats.every(Boolean), 'All summary labels are present');
      if(baseline && w===320) {
        assert.ok(stats[2].lines>1,'reproduce wrapped prediction');
        if(guess==='wrong')assert.equal(stats[2].valueWithin,false,'reproduce two-mark overflow');
      }
      if(!baseline){
        assert.ok(stats.every(s=>parseFloat(s.font)>=16&&s.valueWithin&&s.widestLine<=s.contentWidth+1),JSON.stringify(stats));
        if(new Set(stats.map(s=>s.top)).size===1)assert.ok(stats.every(s=>s.valuesTop>=s.top&&s.valuesBottom<=s.bottom),'table values remain within each cell');
        else {
          for(const [i,s] of stats.entries()){
            assert.ok(s.valuesTop>=s.top && s.valuesBottom<=s.bottom,'value fits its own stacked row');
            if(i>0)assert.ok(s.top>stats[i-1].bottom,'stacked rows do not overlap');
          }
        }
      }
      const pred=stats[2];if(guess==='none'){assert.equal(pred.accessible,'No prediction');assert.equal(pred.valueIcons,0);}
      else{assert.equal(pred.accessible,guess==='right'?'Prediction: right':'Prediction: wrong, then right');assert.equal(pred.valueIcons,guess==='right'?1:2);}
      assert.deepEqual(errors,[]);
      if(process.env.QA_SCREENSHOTS)await p.screenshot({path:process.env.QA_SCREENSHOTS+'/physicsapp-breakdown-'+(baseline?'old':'new')+'-'+w+'-'+guess+'.png'});
    }finally{await c.close();}
  }
}finally{await b.close()}
