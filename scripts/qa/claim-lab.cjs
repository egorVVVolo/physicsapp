// Production-export browser check; only fresh local Chromium contexts are used.
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const origin=new URL(process.argv[2]||'http://127.0.0.1:8955/physicsapp/');
assert(['127.0.0.1','localhost','[::1]'].includes(origin.hostname));
const key='fieldwork/claim-lab/v1';
async function learn(browser,width,id){
  const phone=width===390,fluid=id==='floating-force';
  const ctx=await browser.newContext({viewport:{width,height:phone?844:720},hasTouch:phone,isMobile:phone,reducedMotion:'reduce'});
  try{
    const p=await ctx.newPage(),errors=[];p.setDefaultTimeout(7500);p.on('pageerror',e=>errors.push(e.message));
    const visible=x=>x.and(p.locator(':not([inert],[inert] *)')).filter({visible:true}).first();
    const test=s=>visible(p.getByTestId(s)),role=(r,name)=>visible(p.getByRole(r,{name,exact:typeof name==='string'}));
    const settle=()=>p.evaluate(async()=>{await document.fonts.ready;for(let i=0;i<3;i++)await new Promise(requestAnimationFrame)});
    const press=async loc=>{await loc.waitFor();await loc.and(p.locator(':not([aria-disabled=true])')).waitFor();if(phone)await loc.tap();else{await loc.focus();await p.keyboard.press('Enter')}await settle()};
    const tap=id=>press(test(id)),step=()=>tap('claim-primary'),pick=v=>tap('claim-pick-'+v),prot=()=>p.evaluate(k=>Object.entries(localStorage).filter(([n])=>n!==k).sort(),key);
    await p.goto(origin.href);await tap('app-tour-skip');await press(role('tab','Practice'));await test('revise-screen').waitFor();
    const more=role('button',/^More(?: practice options)?$/i);await test('fieldwork-entry').or(more).first().waitFor();
    if(!await test('fieldwork-entry').isVisible())await press(more);
    await tap('fieldwork-entry');await tap('claim-shelf');const before=await prot();await tap('case-'+id);
    await step();await tap('claim-target');await step(); // independent recorded runs A and B
    await step();await pick(fluid?'supports':'challenges');await step();await step(); // reject first incorrect claim
    await pick(fluid?'challenges':'supports');await step();await step(); // match evidence, open a fresh transfer
    await test('claim-answer-plus').waitFor();await p.reload();await test('claim-answer-plus').waitFor();
    for(let i=0;i<(fluid?4:6);i++)await tap('claim-answer-plus');
    await step();await visible(p.getByText('Correct',{exact:true})).waitFor();
    assert.deepEqual(await prot(),before);assert.deepEqual(errors,[]);
    console.log('PASS',width,id,'controlled experiment, incorrect claim then retry, distinct transfer after reload; course records unchanged');
  }finally{await ctx.close();}
}
(async()=>{const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM||undefined});try{for(const w of [390,1250])for(const id of ['floating-force','stretch-test'])await learn(browser,w,id)}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1;});
