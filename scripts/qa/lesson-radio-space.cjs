// Exercise actual lesson controls, not synthetic DOM clicks. Run on a local web export.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.env.PREVIEW_ORIGIN || 'http://127.0.0.1:8081');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(origin.hostname));
const rows = [
  { id: 'terminal-velocity', screen: 'chute-dir', choices: [/^Down, then zero/, /^Always zero/, /^Up, then zero/] },
  { id: 'free-body', screen: 'wall', choices: [/^straight up the wall/i, /^at right angles to the ladder/i, /^at right angles to the wall, away from it/i] },
  { id: 'terminal-velocity', screen: 'tuck', choices: [/^Graph A/, /^Graph B/, /^Graph C/] },
  { id: 'free-body', screen: 'motion', choices: [/^Line 1:/, /^Line 2:/, /^Line 3:/] },
];

async function run(browser, layout, row, lessons, itemsOf) {
  const [width,height,colorScheme,reducedMotion] = layout;
  const touch = width === 320;
  const page = await browser.newPage({ viewport: { width,height },colorScheme,reducedMotion,hasTouch:touch });
  page.setDefaultTimeout(7500);
  try {
    const lesson=lessons[row.id], index=itemsOf(lesson).findIndex(i=>i.kind==='screen'&&i.screen.id===row.screen);
    assert.ok(index>=0);
    await page.addInitScript(({id,index,revision})=>localStorage.setItem('progress/v2/'+id,JSON.stringify({
      v:2,lessonId:id,revision,updatedAt:1,state:{index,picks:{},outcomes:{},wrong:{},activeMs:100,lastAt:null,finished:false},
    })),{id:row.id,index,revision:lesson.progressRevision});
    await page.goto(new URL('/lesson/'+row.id+'?from=home',origin).href);
    await page.getByTestId('lesson-step-'+row.id+'-'+row.screen).waitFor();
    await page.getByRole('button',{name:'Skip the opening animation'}).waitFor({state:'hidden'});
    const settle = () => page.evaluate(() => document.fonts.ready.then(() => new Promise(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)))));
    const reach = async target => {
      for (let i=0;i<8;i++) {
        await settle();
        if (await target.isVisible()) return;
        const next=page.getByTestId('phone-page-next').getByRole('button');
        if (!await next.isVisible()) break;
        if(touch) await next.tap(); else await next.click();
      }
      await target.waitFor();
    };
    const [pointer,enter,space]=row.choices.map(name=>page.getByRole('radio',{name}));
    await reach(pointer);
    if(touch) await pointer.tap(); else await pointer.click();
    assert.equal(await pointer.getAttribute('aria-checked'),'true','pointer option did not select');
    await reach(enter);
    await enter.focus(); await page.keyboard.press('Enter');
    assert.equal(await enter.getAttribute('aria-checked'),'true','Enter did not select');
    await reach(space);
    await space.focus();
    const scroll=()=>space.evaluate(node=>{for(let p=node.parentElement;p;p=p.parentElement)if(/auto|scroll/.test(getComputedStyle(p).overflowY))return p.scrollTop;return scrollY;});
    const before=await scroll();
    await page.evaluate(()=>{
      window.qaSpaceEvents=[];
      document.addEventListener('keydown',e=>{if(e.key===' ')window.qaSpaceEvents.push(e);},{capture:true});
    });
    await page.keyboard.down('Space');await page.keyboard.down('Space');await page.keyboard.up('Space');
    assert.equal(await space.getAttribute('aria-checked'),'true','Space selection is not exposed');
    assert.ok(await space.evaluate(e=>document.activeElement===e),'Space stole focus');
    const spaceEvents=await page.evaluate(()=>window.qaSpaceEvents.map(e=>({repeat:e.repeat,prevented:e.defaultPrevented})));
    assert.deepEqual(spaceEvents,[{repeat:false,prevented:true},{repeat:true,prevented:true}]);
    assert.ok(Math.abs(await scroll()-before)<2,'Space scrolled the question');
    const outcome=()=>page.evaluate(({id, screen})=>JSON.parse(localStorage.getItem('progress/v2/'+id)||'null')?.state?.outcomes?.[screen],row);
    assert.equal(await outcome(),undefined,'selection submitted automatically');
    const check=page.getByRole('button',{name:'Check',exact:true});await reach(check);await check.focus();await page.keyboard.press('Enter');
    await page.getByText(/^Correct!?$/).first().waitFor();
    await page.waitForFunction(({id,screen})=>JSON.parse(localStorage.getItem('progress/v2/'+id)||'null')?.state?.outcomes?.[screen]==='independent',row);
    // Short reviews can replace the option stack with the student's answer.
    const controls=page.getByRole('radio');
    if(await controls.count()){
      assert.equal(await page.getByRole('radio',{checked:true}).count(),1);
      for (const control of await controls.all()) assert.ok(await control.isDisabled());
      await controls.first().focus();await page.keyboard.press('Space');
    }
    assert.equal(await outcome(),'independent','disabled option altered the grade');
    console.log('PASS',width,reducedMotion,row.id,row.screen,'Space, held key, no scroll, Enter, pointer, disabled');
  } finally { await page.close(); }
}
(async()=>{
 const {lessons}=await import('../../src/content/lessons.ts');const{itemsOf}=await import('../../src/session/logic.ts');
 const b=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM?{executablePath:process.env.PLAYWRIGHT_CHROMIUM}:{});
 try{for(const layout of [[320,568,'dark','reduce'],[390,844,'light','no-preference']])for(const row of rows)await run(b,layout,row,lessons,itemsOf);}
 finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
