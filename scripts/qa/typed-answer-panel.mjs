import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { lessons } from '../../src/content/lessons.ts';
import { itemsOf } from '../../src/session/logic.ts';

const require=createRequire(import.meta.url);
const { chromium }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const origin=new URL(process.argv[2]||'http://127.0.0.1:8240');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(origin.hostname),'disposable local browser only');
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM,args:['--no-sandbox']});
const matrix=[[320,568,'dark','reduce'],[390,844,'light','no-preference']];
let completed=0;
try {
  for(const [width,height,colorScheme,reducedMotion] of matrix){
    for(const result of ['independent','revealed','retry']){
      const lesson=lessons[result==='retry'?'one-clock':'average-speed'];
      const id=result==='retry'?'base':'photo-speed-si';
      const index=itemsOf(lesson).findIndex(i=>i.kind==='screen'&&i.screen.id===id);
      assert.ok(index>0);
      const screen=itemsOf(lesson)[index].screen;
      const ctx=await browser.newContext({viewport:{width,height},colorScheme,reducedMotion});
      const p=await ctx.newPage();p.setDefaultTimeout(7500);
      const errors=[];p.on('pageerror',e=>errors.push(e.message));
      await p.addInitScript(({lesson,index})=>{
        if(sessionStorage.seeded)return;
        sessionStorage.seeded='1';
        localStorage.setItem('prefs/v1',JSON.stringify({mode:'system',sound:false,haptics:false}));
        localStorage.setItem('progress/v2/'+lesson.id,JSON.stringify({v:2,lessonId:lesson.id,revision:lesson.progressRevision,updatedAt:2,state:{
          index,outcomes:{},picks:{},finished:false,wrong:{},activeMs:100,lastAt:null,
        }}));
      },{lesson:{id:lesson.id,progressRevision:lesson.progressRevision},index});
      try{
        await p.goto(new URL('/lesson/'+lesson.id,origin).href,{waitUntil:'domcontentloaded'});
        const btn=(name)=>p.getByRole('button',{name,exact:true});
        const entry=p.getByRole('textbox',{name:'Value and unit',exact:true});
        const panel=p.getByTestId('answer-feedback-panel');
        const findEntry = async () => {
          await p.getByRole('button',{name:'Close the lesson',exact:true}).waitFor();
          await p.evaluate(() => document.fonts.ready);
          for (let part=0; part<8 && !await entry.isVisible(); part++) {
            await p.getByTestId('phone-page-next').getByRole('button').click({timeout:2000});
          }
          await entry.waitFor();
        };
        await findEntry();
        const read=()=>p.evaluate(lessonId=>JSON.parse(localStorage.getItem('progress/v2/'+lessonId)).state,lesson.id);
        await entry.fill(result==='independent'?'1.2 m/s':result==='retry'?'0.6 m':'0.6 m/s');
        assert.equal((await read()).outcomes[id],undefined);
        await btn('Check answer').click();
        await panel.waitFor();
        const why=panel.getByRole('button',{name:'Why?',exact:true});
        if(result==='retry'){
          await panel.getByRole('heading',{name:'Not quite',exact:true}).waitFor();
          assert.equal(await why.count(),0,'do not give away the answer during an available retry');
          assert.equal((await read()).outcomes[id],undefined);
          await p.reload({waitUntil:'domcontentloaded'});
          const retry=panel.getByRole('button',{name:'Try again',exact:true});
          const recheck=panel.getByRole('button',{name:'Check again',exact:true});
          await retry.or(recheck).waitFor();
          if(await retry.isVisible())await retry.click();
          await findEntry();
          await entry.fill('1.8 m');
          await btn('Check again').click();
          await panel.getByRole('heading',{name:/^Correct(?: on retry)?$/}).waitFor();
        }else{
          const title=result==='independent'?'Correct · 1/1':'Not correct · 0/1';
          await panel.getByRole('heading',{name:title,exact:true}).waitFor();
          assert.equal(await panel.locator('[aria-live="polite"]').count(),1);
          await why.click();
          const explanation = p.getByTestId('answer-explanation');
          await explanation.waitFor();
          assert.equal(await explanation.getByRole('heading', { name: 'Why?', exact: true }).count(), 1);
          const screen = await explanation.boundingBox();
          assert.ok(screen && screen.height >= height - 2, 'mobile Why gets a dedicated full-size screen');
          await explanation.getByRole('button',{name:'Hide explanation',exact:true}).click();
          await explanation.waitFor({state:'hidden'});
          assert.ok(await why.evaluate(el => document.activeElement === el), 'close restores focus to Why');
          const action=await panel.getByRole('button',{name:'Continue',exact:true}).boundingBox();
          const bounds=await panel.boundingBox();
          assert.ok(action&&bounds&&action.y+action.height<=height+1&&action.height>=44,'Continue stays tappable under long feedback');
          assert.ok(action.width>=bounds.width-36,'Continue stays full-width; Why is not beside it');
          await p.reload({waitUntil:'domcontentloaded'});
          await panel.getByRole('heading',{name:title,exact:true}).waitFor();
          if (await entry.isVisible()) assert.equal(await entry.isEditable(),false);
        }
        const checked=await read();
        assert.equal(checked.outcomes[id],result==='retry'?'assisted':result);
        assert.equal(checked.wrong[id]?.length??0,result==='independent'?0:1);
        await panel.getByRole('button',{name:'Continue',exact:true}).click();
        await p.waitForFunction(([lessonId,index])=>JSON.parse(localStorage.getItem('progress/v2/'+lessonId)).state.index>index,[lesson.id,index]);
        const bootRecoveries = errors.filter(message => /Minified React error #418/.test(message));
        // Public baseline uses SSR defaults before the test loads disposable saved progress.
        // Count that startup recovery separately rather than hiding new interaction errors.
        assert.deepEqual(errors.filter(message => !/Minified React error #418/.test(message)), []);
        console.log(`PASS ${width} ${lesson.id}/${id}: ${result}, real lower verdict, honest saved attempts, continue; boot recoveries: ${bootRecoveries.length}`);
        completed++;
      }finally{await ctx.close();}
    }
  }
} finally { await browser.close(); }
assert.equal(completed,matrix.length*3);
