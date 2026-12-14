// Hard-reload actual lesson checks on a local Expo export using disposable progress.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.env.PREVIEW_ORIGIN || 'http://127.0.0.1:8081');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(origin.hostname));

const rows = [
  ['f-ma','slack','order-correct'], ['f-ma','slack','order-retry'], ['f-ma','slack','order-exhaust'],
  ['f-ma','slack','order-legacy-miss'], ['f-ma','slack','order-interrupted'],
  ['ke-gpe','braking','order-skill-check'],
  ['f-ma','double','estimate-correct'], ['f-ma','double','estimate-miss'], ['f-ma','double','estimate-legacy-correct'],
  ['f-ma','double','estimate-interrupted'], ['f-ma','double','estimate-unchecked'],
];
const exact = value => new RegExp('^'+value.trim().split(/\s+/).map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('\\s+')+'$');

async function run(b, layout, input, lessons, itemsOf, learnerScreen) {
  const [width,height,colorScheme,reducedMotion]=layout;
  const [id,sid,which]=input;
  const lesson=lessons[id], items=itemsOf(lesson), index=items.findIndex(i=>i.kind==='screen'&&i.screen.id===sid);
  assert.ok(index>=0);
  const screen=learnerScreen(id,items[index].screen);
  const key='progress/v2/'+id;
  const page=await b.newPage({viewport:{width,height},colorScheme,reducedMotion});page.setDefaultTimeout(7500);
  const btn = name=>page.getByRole('button',{name,exact:typeof name==='string'});
  const verify = text=>page.getByText(text,{exact:typeof text==='string'}).first().waitFor();
  const state=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k))?.state,key);
  const until=async (prop,value)=>page.waitForFunction(({key,sid,prop,value})=>JSON.stringify(JSON.parse(localStorage.getItem(key))?.state?.[prop]?.[sid])===JSON.stringify(value),{key,sid,prop,value});
  const settle=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r)))));
  const reach=async target=>{
    await settle();
    const back=page.getByTestId('phone-page-back');
    const next=page.getByTestId('phone-page-next').getByRole('button');
    const reviewNext=btn('View next part');
    for(let i=0;i<8&&!await target.isVisible()&&await back.isVisible()&&await back.isEnabled();i++){
      await back.click();await settle();
    }
    for(let i=0;i<8&&!await target.isVisible();i++){
      const forward=await reviewNext.isVisible()?reviewNext:next;
      if(!await forward.isVisible())break;
      await forward.click();await settle();
    }
    await target.waitFor();
  };
  const advance=()=>btn('Continue').click();
  const noCheck=async()=>assert.equal(await btn('Check').count(),0,'the checked position reopened');
  const enter=()=>btn(/^Continue · (?:chapter|Skill check)/).click();
  const reload=async()=>{await page.reload();await enter();};
  const check=()=>which==='order-correct'?btn('Check').press('Enter'):btn('Check').click();
  try {
    const wrong = screen.kind==='order'? screen.steps[2].id : '0';
    const misses=which==='order-interrupted'?[wrong,wrong]:['order-legacy-miss','estimate-legacy-correct','estimate-interrupted'].includes(which)?[wrong]:undefined;
    await page.addInitScript(({key,index,id,revision,sid,misses,legacyCorrect})=>{
      if(localStorage.getItem(key))return;
      localStorage.setItem(key,JSON.stringify({v:2,lessonId:id,revision,updatedAt:1,state:{index,
        picks:{},outcomes:legacyCorrect?{[sid]:'independent'}:{},wrong:misses?{[sid]:misses}:{},activeMs:100,lastAt:null,finished:false}}));
    },{key,index,id,revision:lesson.progressRevision,sid,misses,legacyCorrect:which==='estimate-legacy-correct'});
    await page.goto(new URL('/lesson/'+id,origin).href);await enter();
    if(screen.kind==='order'){
      const answer=screen.steps, bad=[answer[0],answer[2],answer[1],...answer.slice(3)];
      const choose=async statements=>{for(const s of statements){const item=btn(exact(s.text));await reach(item);await item.click();}await reach(btn('Check'));await check();};
      const first=btn(new RegExp('^Row 1: '+answer[0].text.slice(0,8)));
      if(which==='order-correct'){
        await choose(answer);await verify(/^Correct!?$/);await until('outcomes','independent');
        // Waiting for decorative row ticks can outlive the keyboard hand-off.
        await page.waitForFunction(()=>document.activeElement?.closest('[data-testid="answer-feedback-panel"]'),null,{timeout:1000});
        await until('orderChecks',answer.map(s=>s.id));await reload();await verify(/^Correct!?$/);await reach(first);await noCheck();
      }else if(which==='order-interrupted'){
        await verify(/^Not quite/);await noCheck();assert.equal((await state()).outcomes[sid],undefined);
        await advance();await until('outcomes','revealed');assert.deepEqual((await state()).wrong[sid],[wrong,wrong]);
      }else if(which==='order-legacy-miss'){
        await verify(/^Not quite/);await reach(btn(/^Row 1: empty/));await btn('Try again').click();
        await choose(answer);await verify(/^Correct!?$/);await until('outcomes','assisted');assert.deepEqual((await state()).wrong[sid],[wrong]);
      }else{
        await choose(bad);await verify(/^Not quite/);await until('orderChecks',bad.map(s=>s.id));await reload();await verify(/^Not quite/);
        await reach(first);
        if(which==='order-skill-check'){
          await noCheck();assert.equal(await btn('Try again').count(),0);assert.equal((await state()).outcomes[sid],'revealed');
        }else{
          await btn('Try again').click();await reach(first);
          if(which==='order-retry') {
            await reach(btn(exact(answer[1].text)));await btn(exact(answer[1].text)).click(); // edit the retry without checking it
            await until('orderChecks',bad.map(s=>s.id));
            await reload();await verify(/^Not quite/);await reach(first);
            await btn('Try again').click();await reach(first);
          }
          await choose((which==='order-exhaust'?bad:answer).slice(1));
          const result=which==='order-exhaust'?'revealed':'assisted';await until('outcomes',result);
          await reload();await verify(which==='order-exhaust'?/^Not quite/:/^Correct!?$/);await noCheck();
          assert.deepEqual((await state()).wrong[sid],result==='revealed'?[wrong,wrong]:[wrong]);
        }
      }
    }else{
      const slider=page.getByRole('slider',{name:screen.scale.label,exact:true});
      const choose=async target=>{
        await reach(slider);await slider.focus();await page.keyboard.press('Home');
        for(let i=0;i<Math.floor(target);i++)await page.keyboard.press('PageUp');
        for(let i=0;i<Math.round((target-Math.floor(target))/screen.scale.step);i++)await page.keyboard.press('ArrowRight');
        assert.equal(await slider.getAttribute('aria-valuenow'),String(target));
      };
      const lock=async guess=>{
        await reach(slider);
        assert.equal(await slider.getAttribute('aria-valuenow'),String(guess));
        assert.equal(await slider.getAttribute('tabindex'),'-1','checked ruler must be outside tab order');
        assert.match(await slider.ariaSnapshot(), /\[disabled\]/, 'checked ruler must announce that it is disabled');
        await noCheck();
      };
      if(which==='estimate-legacy-correct'){
        await verify(/^Correct!?/);await noCheck();assert.equal(await slider.count(),0);assert.equal(await page.getByText(/you said/i).count(),0);
        assert.equal((await state()).outcomes[sid],'independent');
      }else if(which==='estimate-interrupted'){
        await verify(/^Not quite/);await lock(0);assert.equal((await state()).outcomes[sid],undefined);
        await advance();await until('outcomes','revealed');assert.deepEqual((await state()).wrong[sid],['0']);
      }else if(which==='estimate-unchecked'){
        await choose(5);assert.equal((await state()).estimateChecks,undefined);await reload();await reach(slider);assert.equal(await slider.getAttribute('aria-valuenow'),'4');
        await reach(btn('Check'));assert.ok(await btn('Check').isDisabled());assert.equal((await state()).outcomes[sid],undefined);
      }else{
        const good=which==='estimate-correct', guess=good?4.8:0, outcome=good?'independent':'revealed';
        await choose(guess);await reach(btn('Check'));await check();await until('estimateChecks',guess);await until('outcomes',outcome);
        await reload();await verify(good?/^Correct!?/:/^Not quite/);await lock(guess);
        await slider.press('ArrowRight');await lock(guess);assert.equal((await state()).outcomes[sid],outcome);
      }
    }
    console.log('PASS',width,reducedMotion,id,sid,which);
  } finally { await page.close(); }
}
(async()=>{
 const { learnerScreen }=await import('../../src/content/learner-screen.ts');
 const { lessons }=await import('../../src/content/lessons.ts');const{itemsOf}=await import('../../src/session/logic.ts');
 const b=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM?{executablePath:process.env.PLAYWRIGHT_CHROMIUM}:{});
 try {for(const row of rows) {
  const results=await Promise.allSettled([[320,568,'dark','reduce'],[390,844,'light','no-preference']].map(layout=>run(b,layout,row,lessons,itemsOf,learnerScreen)));
  results.forEach((result,i)=>{if(result.status==='rejected'){console.error(row,i===0?320:390,result.reason);process.exitCode=1;}});
 }} finally {await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
