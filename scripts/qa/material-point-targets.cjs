// Local production UI test. Optional --baseline measures the old competing touch regions.
const assert=require('node:assert/strict');
const { chromium,devices }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const origin=new URL(process.argv[2]||'http://127.0.0.1:8240');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(origin.hostname));
const baseline=process.argv.includes('--baseline');

async function player(browser,lesson,index,width) {
  const ctx=await browser.newContext({...devices['iPhone SE'],viewport:{width,height:width===320?568:844},deviceScaleFactor:1,
    colorScheme:width===320?'dark':'light',reducedMotion:width===320?'reduce':'no-preference'});
  await ctx.addInitScript(({lesson,index})=>{
    if(sessionStorage.seeded)return;sessionStorage.seeded='1';
    localStorage.setItem('progress/v2/'+lesson,JSON.stringify({v:2,lessonId:lesson,updatedAt:1,state:{index,outcomes:{},picks:{},finished:false,wrong:{},activeMs:100,lastAt:null}}));
  },{lesson,index});
  const page=await ctx.newPage(),errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.goto(new URL('/lesson/'+lesson,origin).toString(),{waitUntil:'domcontentloaded'});
  const cover=page.getByRole('button',{name:/Continue ·/});
  await cover.waitFor();
  await page.getByRole('button',{name:'Skip the opening animation'}).waitFor({state:'detached'});
  // Earlier baseline exports can have an unrelated first-paint #418 before this existing cover.
  if(baseline)errors.splice(0);
  await cover.click();
  return {ctx,page,errors};
}

const name=id=>new RegExp('^point '+id+'\\b','i');
const waitGrade=(page,lesson,id,result)=>page.waitForFunction(({lesson,id,result})=>JSON.parse(localStorage.getItem('progress/v2/'+lesson)).state.outcomes[id]===result,{lesson,id,result});

async function pointCheck(browser,width,screen,index) {
  const {ctx,page,errors}=await player(browser,'material-graphs',index,width);
  try {
    await page.getByRole('radio',{name:name('E')}).waitFor();await page.evaluate(()=>document.fonts.ready);
    await page.waitForTimeout(500);
    const ownership=await page.getByRole('radio').evaluateAll(fields=>fields.map(el=>{
      const r=el.getBoundingClientRect();let hits=0,all=0;
      for(let x=r.left+1;x<r.right;x+=3)for(let y=r.top+1;y<r.bottom;y+=3){
        all++;if(document.elementFromPoint(x,y)?.closest('[role=radio]')===el)hits++;
      }
      return {id:el.getAttribute('aria-label').match(/^point (\w)/i)[1],w:r.width,h:r.height,own:hits/all};
    }));
    assert.equal(ownership.length,5);
    assert.ok(ownership.every(t=>t.w>=44 && t.h>=44));
    if(baseline)assert.ok(ownership.find(t=>t.id==='E').own<0.9);
    else assert.ok(ownership.every(t=>t.own===1),JSON.stringify(ownership));
    console.log(width,screen,ownership.map(t=>t.id+':'+Math.round(t.own*100)+'%').join(' '));
    if(baseline)return;
    if(process.env.QA_SCREENSHOTS)await page.screenshot({path:process.env.QA_SCREENSHOTS+'/material-'+screen+'-'+width+'.png'});
    const check=page.getByRole('button',{name:'Check',exact:true});
    for(const id of ['P','E','Y','U','B']){
      const radio=page.getByRole('radio',{name:name(id)}),r=await radio.boundingBox();
      await page.touchscreen.tap(r.x+r.width-3,r.y+3);
      await page.getByRole('radio',{name:name(id),checked:true}).waitFor();
    }
    if(screen==='elastic-limit') {
      await page.getByText(/Unloading tests find/).waitFor();
      await page.getByRole('radio',{name:name('P')}).tap();await check.tap();
      await page.getByRole('button',{name:'Try again'}).tap();
      await page.getByRole('radio',{name:name('E')}).tap();await check.tap();
      await waitGrade(page,'material-graphs',screen,'assisted');
      const mistakes=await page.evaluate(()=>JSON.parse(localStorage.getItem('progress/v2/material-graphs')).state.wrong['elastic-limit']);assert.ok(mistakes.includes('P'));
    } else {
      await page.getByRole('radio',{name:name('U')}).tap();await check.tap();await waitGrade(page,'material-graphs',screen,'independent');
    }
    await page.getByRole('button',{name:'Continue',exact:true}).waitFor();assert.deepEqual(errors,[]);
  } finally {await ctx.close();}
}

(async()=>{
  const {lessons}=await import('../../src/content/lessons.ts');const {itemsOf}=await import('../../src/session/logic.ts');
  const index=(lesson,key)=>itemsOf(lessons[lesson]).findIndex(it=>it.screen?.id===key);
  const browser=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM?{executablePath:process.env.PLAYWRIGHT_CHROMIUM}:{});
  try {for(const width of [320,390]){
    for(const key of ['elastic-limit','uts'])await pointCheck(browser,width,key,index('material-graphs',key));
    if(baseline)continue;
    const screen=lessons.young.skillCheck.find(s=>s.id==='elastic-why');const {ctx,page,errors}=await player(browser,'young',index('young',screen.id),width);
    try {
      await page.getByText(/The loading plot starts to bend/).waitFor();
      for(const row of screen.steps) await page.getByText(row.text,{exact:true}).tap();
      await page.getByRole('button',{name:'Check',exact:true}).tap();
      await waitGrade(page,'young',screen.id,'independent');assert.deepEqual(errors,[]);
      console.log(width,'Young modulus fit order: independent');
    } finally {await ctx.close();}
  }}finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
