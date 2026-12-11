import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { lessons } from '../../src/content/lessons.ts';
import { itemsOf } from '../../src/session/logic.ts';
const { chromium }=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin=new URL(process.argv[2] || 'http://127.0.0.1:8507');
assert.ok(['localhost','127.0.0.1'].includes(origin.hostname));
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM});
const lid='constant-acceleration', lesson=lessons[lid];
const index=itemsOf(lesson).findIndex(i=>i.kind==='screen'&&i.screen.id==='gate');
const key='progress/pilot/braking-lift/v1';
try {
  for(const [width,height,correct] of [[320,568,false],[390,844,true],[1280,800,false]]) {
    const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce',colorScheme:width===320?'dark':'light'});
    page.setDefaultTimeout(7500);
    const errors=[];page.on('pageerror',err=>errors.push(err.message));
    await page.addInitScript(({lid,revision,index})=>{
      if(sessionStorage.seeded)return;sessionStorage.seeded='1';
      localStorage.setItem('prefs/v1',JSON.stringify({mode:'system', sound:false,haptics:false}));
      localStorage.setItem('progress/v2/'+lid,JSON.stringify({v:2,lessonId:lid,revision,updatedAt:Date.now(),state:{index,outcomes:{},wrong:{},picks:{},finished:false,activeMs:1,lastAt:null}}));
    },{lid,revision:lesson.progressRevision,index});
    const go=path=>page.goto(new URL(path,origin).href);
    const button=name=>page.getByRole('button',{name,exact:true});
    const local=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
    await go('/lesson/'+lid);
    await button('Skip the opening animation').waitFor({state:'hidden',timeout:12000});
    const answer=page.getByRole('textbox',{name:'Value and unit'});
    const next=page.getByTestId('phone-page-next').getByRole('button');
    await page.evaluate(()=>document.fonts.ready);
    for(let i=0;i<6 && !await answer.isVisible();i++){
      if(await next.isVisible())await next.click();else await page.waitForTimeout(100);
    }
    await answer.fill('6.9 m/s');
    await button('Check answer').click();
    await page.getByRole('heading',{name:'Correct · 1/1',exact:true}).waitFor();
    await page.waitForFunction(k=>localStorage.getItem(k),key);
    assert.equal((await local()).anchor.outcome,'independent');
    if(width===390) {
      await button('Review with Tutor').click();
      await button('Check the signs').waitFor();
      assert.equal((await local()).consulted,false,'Opening a review is not a request for help');
      await button('Check the signs').click();
      await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).consulted,key);
    } else assert.equal((await local()).consulted,false);
    await go('/pilot/braking-lift');
    await page.getByText(/^This check opens in Practice .*Review past work, 48 hours after/).waitFor();
    assert.equal(await page.getByRole('radio').count(),0);
    await page.evaluate(k=>{const r=JSON.parse(localStorage.getItem(k));r.anchor.at=Date.now()-50*3600000;localStorage.setItem(k,JSON.stringify(r))},key);
    await go('/revise');
    await page.getByRole('button',{name:/^Review past work/}).click();
    await page.getByRole('button',{name:/^Lift check/}).click();
    await page.getByRole('radio',{name:'Upward'}).waitFor();
    assert.equal(await page.getByRole('radio',{checked:true}).count(),0);
    assert.equal(await page.getByText(/negative root|v²/).count(),0);
    await page.getByRole('radio',{name:correct?'Upward':'Downward'}).click();
    if(await button('Next').isVisible())await button('Next').click();
    const velocity=page.getByRole('textbox',{name:'Signed final velocity'});
    await velocity.waitFor();
    await button('Check both').click();
    await page.getByText(/Enter a signed number for/).waitFor();
    assert.equal((await local()).first,undefined);
    await velocity.fill(correct?'−3':'+3');
    if(process.env.LIFT_SHOTS) {
      await velocity.blur();
      await page.screenshot({path:join(process.env.LIFT_SHOTS,`lift-${width}-question.png`)});
    }
    const checkHit=await button('Check both').boundingBox();
    assert.ok(checkHit && checkHit.y+checkHit.height<=height+1);
    await button('Check both').click();
    await page.getByText(correct?'2 / 2':'0 / 2',{exact:true}).waitFor();
    const receipt=(await local()).first;
    assert.equal(receipt.velocity,correct?'correct':'sign');
    assert.equal(receipt.direction,correct);
    assert.equal(await page.getByText(/negative root/).count(),0);
    await button('Why?').click();
    await page.getByText(/negative root/).waitFor();
    assert.equal((await local()).solutionSeen,true);
    await page.reload();
    await page.getByText(correct?'2 / 2':'0 / 2',{exact:true}).waitFor();
    assert.deepEqual((await local()).first,receipt);
    assert.equal(await velocity.count(),0);
    assert.deepEqual(errors,[]);
    console.log(`PASS ${width}×${height}: gate anchor, 48 h guard, Practice → history launch, no spoilers, first two marks, Why and reload`);
    await page.close();
  }
} finally {await browser.close();}
