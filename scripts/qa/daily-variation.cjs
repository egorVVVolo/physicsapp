// Local production export. Go through Home, make a genuine prediction and change the measured input.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = new URL(process.argv[2] || 'http://127.0.0.1:8431/physicsapp/');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(base.hostname));
const cases=[
  {day:21, pick:0, values:['0.60 kg·m/s','0.90 kg·m/s','1.20 kg·m/s'], label:'Ball B’s rebound'},
  {day:26, pick:1, values:['0.125 J','0.50 J','2.00 J'], label:'Spring energy'},
];
const modes=[[320,568,true],[390,844,false],[1024,720,false]];
const issues=[];
(async()=>{
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM || undefined});
try { for (const [width,height,big] of modes) for (const c of cases) {
 const mobile=width<600, ctx=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,
     colorScheme:big?'dark':'light',reducedMotion:big?'reduce':'no-preference',timezoneId:'Europe/Moscow'});
 const page=await ctx.newPage(); page.on('pageerror',e=>issues.push(e.message)); page.setDefaultTimeout(7500);
 const visible=page.locator(':not([inert],[inert] *)');
 const id=name=>page.getByTestId(name).and(visible).first();
 const button=name=>page.getByRole('button',{name,exact:true}).and(visible).first();
 const store=()=>page.evaluate(()=>({...localStorage}));
 const fit=async()=>{const overflow=await id('daily-lab').evaluate(el=>[...el.querySelectorAll('*')].filter(e=>e.clientHeight>0&&['auto','scroll'].includes(getComputedStyle(e).overflowY)).map(e=>e.scrollHeight-e.clientHeight));
  assert.ok(overflow.every(v=>v<=2),'scroll needed: '+JSON.stringify(overflow));};
 const settle=()=>page.evaluate(async()=>{await document.fonts.ready;for(let i=0;i<4;i++)await new Promise(requestAnimationFrame);});
 const bounds=async(loc)=>{
  await loc.waitFor();await settle();
  const r=await loc.evaluate(el=>{const b=el.getBoundingClientRect();return [b.x,b.y,b.width,b.height,el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))]});
  assert.ok(r[0]>=-1&&r[1]>=-1&&r[0]+r[2]<=width+1&&r[1]+r[3]<=height+1&&r[4],'not visible before input: '+JSON.stringify(r));
  return r;
 };
 const hit=async(loc)=>{const b=await bounds(loc);assert.ok(b[2]>=43.5&&b[3]>=43.5,'target <44: '+b);
   if(mobile)await loc.tap();else {await loc.focus();await page.keyboard.press('Enter');} await settle();};
 try{
 if(big) await page.addInitScript(()=>document.addEventListener('DOMContentLoaded',()=>{const el=document.createElement('style');el.textContent='*{-webkit-text-size-adjust:150%!important;text-size-adjust:150%!important}';document.head.append(el);}));
 await page.clock.setFixedTime(new Date('2026-12-'+c.day+'T12:00:00+03:00'));
 await page.goto(base.href);await button('Skip to Home').click();await hit(button('Daily Lab'));
 await id('daily-predict').or(id('daily-option-0')).first().waitFor();
 if(await id('daily-predict').isVisible())await hit(id('daily-predict'));
 await hit(id('daily-option-'+c.pick));await hit(id('daily-check'));await id('daily-done').waitFor();
 if(big){await fit();for(const target of [button('See measurements'),button('Change one thing'),id('daily-done')])await bounds(target);
   await hit(button('See measurements'));await fit();await bounds(id('daily-readout'));assert.equal(await button('Change one thing').count(),0);
   await hit(button('Back to explanation'));}
 const saved=await store();const verdict=await id('daily-done').innerText();await hit(button('Change one thing'));
 await page.getByRole('heading',{name:c.label}).waitFor();await bounds(id('daily-variation-readout'));
 for(let i=0;i<3;i++){
   const radio=id('daily-change-'+i),r=await bounds(radio), b=await bounds(id('daily-variation-back'));
   assert.ok(b[1]-(r[1]+r[3])>=4, 'need 4px of clear space above Back: '+JSON.stringify([r,b]));
   assert.ok(await radio.evaluate(el=>{const r=el.getBoundingClientRect();return [r.y+2,r.y+r.height-2].every(y=>el.contains(document.elementFromPoint(r.x+r.width/2,y)));}),'radio edge covered');
 }
 if (!mobile) {
   await id('daily-change-2').focus();await page.keyboard.press('Home');assert.equal(await id('daily-change-0').getAttribute('aria-checked'),'true');
   await page.keyboard.press('ArrowRight');assert.equal(await id('daily-change-1').getAttribute('aria-checked'),'true');
 }
 for(let i=0;i<3;i++){await hit(id('daily-change-'+i));assert.ok((await id('daily-variation-readout').innerText()).includes(c.values[i]));
   assert.equal(await id('daily-change-'+i).getAttribute('aria-checked'),'true');
   if(i===1 && process.env.QA_ARTIFACTS) {const path=require('node:path'),fs=require('node:fs');fs.mkdirSync(process.env.QA_ARTIFACTS,{recursive:true});
     await page.screenshot({path:path.join(process.env.QA_ARTIFACTS,'daily-'+c.day+'-'+width+'.png')});}}
 assert.deepEqual(await store(),saved);await hit(id('daily-variation-back'));assert.equal(await id('daily-done').innerText(),verdict);
 await hit(button('Change one thing'));await page.keyboard.press('Escape');await id('daily-done').waitFor();
 await hit(button('Change one thing'));await page.goBack();await id('daily-done').waitFor();
 assert.deepEqual(await store(),saved);await page.reload();await id('daily-done').waitFor();assert.deepEqual(await store(),saved);
 if(big){await hit(button('Change one thing'));await page.reload();await id('daily-variation').waitFor();
    await hit(id('daily-variation-back'));await id('daily-done').waitFor();assert.deepEqual(await store(),saved);}
 console.log('PASS',width+'×'+height,big?'150% reduced dark':'natural',c.label,'user path · 3 values · storage · Back/Escape/history/reload');
 }catch(e){issues.push([width,c.label,e.message]);console.error('FAIL',width,c.label,e.message);
 console.error(await page.locator('body').innerText().catch(()=>''));} finally{await ctx.close();}
}} finally{await browser.close();} if(issues.length){console.error(issues);process.exitCode=1;}
})().catch(err=>{console.error(err);process.exitCode=1;});
