// Confirm that paging changes presentation, not attempts. Navigate actual phone screens without scrolling.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { lessons } from '../../src/content/lessons.ts';
import { course } from '../../src/content/course.ts';
import { itemsOf } from '../../src/session/logic.ts';
const { chromium }=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const origin=new URL(process.argv[2]||'http://127.0.0.1:8412');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(origin.hostname));
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM||undefined,args:['--no-sandbox']});
const allCards=course.levels.flatMap(l=>l.lessons).filter(r=>r.ready).flatMap(r=>
  itemsOf(lessons[r.id]).filter(i=>i.kind==='screen'&&i.screen.kind==='examCard').map(i=>[r.id,i.screen.id]));
const all=process.env.QA_ALL_EXAMS==='1';
const targets=all?allCards:[['viscosity','fall-method'],['conservation','freewheel'],['f-ma','slack']];
const errors=[]; let ok=0, verifiedGrades=0;
try {
  for(const [width,height] of [[320,568],[390,844]]) for(const [id,sid] of targets) {
    const lesson=lessons[id];const items=itemsOf(lesson),index=items.findIndex(i=>i.kind==='screen'&&i.screen.id===sid);
    const screen=items[index].screen;
    const c=await browser.newContext({viewport:{width,height},colorScheme:width===320?'dark':'light',reducedMotion:'reduce'}),p=await c.newPage(); p.setDefaultTimeout(5000);
    try {
      await p.addInitScript(({id,index,revision})=>{
        if(localStorage.getItem('progress/v2/'+id))return;
        localStorage.setItem('prefs/v1',JSON.stringify({mode:'system',sound:false,haptics:false}));
        localStorage.setItem('progress/v2/'+id,JSON.stringify({v:2,lessonId:id,revision,updatedAt:1,state:{index,outcomes:{},picks:{},finished:false,wrong:{},activeMs:100,lastAt:null}}));
      },{id,index,revision:lesson.progressRevision});
      const enter=()=>lesson.edition==='motion'?p.getByTestId('phone-lesson-frame').waitFor():p.getByRole('button',{name:/^Continue ·/}).click();
      await p.goto(new URL('/lesson/'+id,origin).href); await enter();
      const settle=()=>p.evaluate(()=>document.fonts.ready.then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))).then(()=>p.waitForTimeout(70));
      const button=name=>p.getByRole('button',{name,exact:typeof name==='string'});
      const state=()=>p.evaluate(id=>JSON.parse(localStorage.getItem('progress/v2/'+id)).state,id);
      const near=async target=>{
        await settle();
        const body=p.getByTestId('phone-page-body');
        for(let turn=0;turn<24;turn++){
          const bounds=await body.evaluate(e=>({h:e.clientHeight,v:e.scrollHeight,w:e.clientWidth,x:e.scrollWidth}));
          assert.ok(bounds.v<=bounds.h+2&&bounds.x<=bounds.w+2,'screen scrolls: '+JSON.stringify(bounds)+' '+(await body.innerText()).slice(0,200));
          if(await target.count()&&await target.first().isVisible()&&await target.first().isEnabled()) return target.first();
          // Scan forward first. Wrap around to revisit an earlier physical page if the target lives there.
          const next=p.getByTestId('phone-page-next').getByRole('button').or(button('View next part'));
          if(await next.count()&&await next.first().isVisible()&&await next.first().isEnabled()){await next.first().click();await settle();continue;}
          const back=p.getByTestId('phone-page-back');
          if(!await back.count()||!await back.isEnabled())break;
          do {await back.click();await settle();} while(await back.count()&&await back.isEnabled());
        }
        throw Error('Cannot reach '+target.toString()+': '+(await body.innerText()).slice(0,190));
      };
      const click=async target=>{const el=await near(target);await el.click();await settle();};
      const snapshot=async(label,check,marker)=>{await p.waitForFunction(({id,sid,marker})=>JSON.parse(localStorage.getItem('progress/v2/'+id)).state.outcomes[sid]===marker,{id,sid:label,marker});assert.equal((await state()).outcomes[label],marker,check);};
      const order=async steps=>{for(const s of steps)await click(button(s.text));};
      const build=async(part,wrong=false)=>{
        const ids=Object.values(part.build.boxes);
        for(let i=0;i<ids.length;i++){
          const target=wrong&&i===0?part.build.chips.find(x=>!ids.includes(x.id)):part.build.chips.find(x=>x.id===ids[i]);
          await click(button(target.label));
        }
      };
      if(all) {
        for(let i=0;i<screen.parts.length;i++){
          const part=screen.parts[i];
          if(part.kind==='order')await order(part.steps);
          else if(part.kind==='build')await build(part);
          else await click(p.getByRole('radio',{name:part.options.find(o=>o.correct).label,exact:true}));
          assert.equal((await state()).outcomes[sid+'.'+part.id],undefined,'marks appeared before Check');
          await click(button('Check'));
          await snapshot(sid+'.'+part.id,'correct result','independent');
          assert.deepEqual((await state()).marks[sid+'.'+part.id],[part.marks,part.marks]); verifiedGrades++;
          if(i+1<screen.parts.length){
            if(width===320) {await p.reload();await enter();}
            else {await click(button('Next part'));}
          }
        }
      } else if(screen.kind==='examCard') {
        const [a,b]=screen.parts;
        if(a.kind==='order'){
          await order(a.steps.slice(0,2));await click(button(/^Row 2:/));
          await order(a.steps.slice(1)); // edit without revealing or spending the part's one attempt
        }else await build(a,true);
        assert.equal((await state()).outcomes[sid+'.'+a.id],undefined);
        await click(button('Check'));
        await snapshot(sid+'.'+a.id,'after checking part a',a.kind==='order'?'independent':'assisted');
        assert.equal((await state()).marks[sid+'.'+a.id][0],a.kind==='order'?a.marks:a.marks-1);
        // Returning to a saved question skips the graded part, not the remaining one.
        await p.reload();await enter();
        assert.equal((await state()).outcomes[sid+'.'+b.id],undefined);
        await build(b);await click(button('Check'));
        await snapshot(sid+'.'+b.id,'after part b','independent');
      }else{
        const s=screen.steps;
        await order([s[0],s[2],s[1],...s.slice(3)]);
        await click(button('Check'));await click(button('Try again'));
        await order(s.slice(1));await click(button('Check'));
        await snapshot(sid,'one retry must be assisted','assisted');
        assert.deepEqual((await state()).wrong[sid],[s[2].id]);
      }
      ok++; console.log('PASS',width,id,sid);
    }catch(e){errors.push({width,id,sid,error:e.message.slice(0,500)});}
    finally{await c.close();}
  }
}finally{await browser.close();}
console.log(JSON.stringify({ok,verifiedGrades,errors},null,2));process.exitCode=errors.length?1:0;
