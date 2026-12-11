// Check every map stop on clean, partially completed and fully completed courses.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const src = p => pathToFileURL(path.join(__dirname, '../..', p)).href;
const origin = new URL(process.argv[2]||'http://127.0.0.1:8089');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(origin.hostname));
(async () => {
  const { course } = await import(src('src/content/course.ts'));
  const all=course.levels.flatMap((l,i) => l.lessons.map(r => ({...r,section:'Section '+(i+1)+', '+l.title})));
  const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM});
  try {
    for(const [width,height,colorScheme,reducedMotion,done] of [[320,568,'dark','reduce',0],[390,844,'light','no-preference',28],[375,667,'dark','reduce',12]]) {
      const ctx=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true,reducedMotion,colorScheme});
      const page=await ctx.newPage(); const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      await page.addInitScript(ids=>{
        localStorage.setItem('course/v1','mechanics-materials');
        localStorage.setItem('finished/v1',JSON.stringify(ids));
      },all.slice(0,done).map(x=>x.id));
      const drum=page.getByTestId('learn-drum-scroll'); const puck=i=>page.getByTestId('learn-puck-'+i);
      const frame=async (i) => {
        await page.waitForFunction(i=>document.querySelector('[data-testid="learn-puck-'+i+'"][aria-pressed=true]'),i,{timeout:3500});
        await page.waitForFunction(() => {
          const btn=[...document.querySelectorAll('button,[role=button]')].find(el=>/^(Start|Play again|Finish .+ to unlock)$/.test(el.textContent));
          return btn && (/^Finish /.test(btn.textContent) || (!btn.disabled && btn.getAttribute('aria-disabled')!=='true'));
        },null,{timeout:3500});
        if(reducedMotion !== 'reduce')await page.waitForTimeout(70);
        const info=await page.evaluate(i=>{
          const el=document.querySelector('[data-testid="learn-puck-'+i+'"]');
          const title=document.querySelector('[data-testid="learn-puck-title-'+i+'"]');
          const d=document.querySelector('[data-testid="learn-drum-scroll"]');
          const heading=document.querySelector('[aria-label^="Section "]');
          const buttons=[...document.querySelectorAll('button,[role=button]')].filter(el=>/^(Start|Play again|Finish .+ to unlock)$/.test(el.textContent));
          const [button]=buttons;
          const active= d.querySelectorAll('[aria-pressed=true]').length;
          const nTab=[...d.querySelectorAll('button')].filter(el=>el.tabIndex===0).length;
          const titleBox=title.getBoundingClientRect(),dock=button.getBoundingClientRect(),key=el.getBoundingClientRect();
          let scroll=0; for(let node=title;node && node!==el; node=node.parentElement) scroll=Math.max(scroll,node.scrollHeight-node.clientHeight);
          const top=heading.getBoundingClientRect().bottom;
          const touch=document.elementFromPoint(dock.x+dock.width/2,dock.y+dock.height/2);
          const back=document.querySelector('[aria-label="Back to your next lesson"]')?.getBoundingClientRect();
          return {active,nTab,title:title.textContent,scroll,
            clearance:titleBox.top-key.top, gap:dock.top-titleBox.bottom,
            fits:titleBox.left>=-1 && titleBox.right<=innerWidth+1&&titleBox.top>=top && titleBox.bottom<=dock.y+1&&dock.bottom<innerHeight&&dock.height>=44,
            overlap: Boolean(back && back.left<titleBox.right && back.right>titleBox.left && back.top<titleBox.bottom && back.bottom>titleBox.top),
            section:heading.getAttribute('aria-label'),touch:button.contains(touch),focus:document.activeElement?.getAttribute('data-testid'),buttons:buttons.length,button:button.textContent};
        },i);
        if(!info.fits||info.overlap||info.title!==all[i].title||info.section!==all[i].section||info.nTab!==1||info.active!==1||info.scroll>1||info.buttons!==1 || !info.touch && !info.button.startsWith('Finish '))throw Error(JSON.stringify({i,info}));
        return info;
      };
      await page.goto(new URL('/learn?level=motion',origin).href);
      await drum.waitFor();
      const skip=page.getByRole('button',{name:'Skip the opening animation'});if(await skip.isVisible())await skip.click();
      await page.evaluate(()=>document.fonts.ready);
      await puck(0).focus();
      const details=[]; const t=Date.now();
      for(let i=0;i<all.length;i++){
        if(i>0)await page.keyboard.press('ArrowDown');
        const info=await frame(i);details.push(info);
        if(process.env.QA_SHOTS && [2,13,15,25,27].includes(i)){
          await page.waitForTimeout(250);
          await page.screenshot({path:path.join(process.env.QA_SHOTS, 'drum-sweep-'+width+'-'+i+'.png')});
        }
      }
      console.log(width,done,details.length,'aligned rows, gap to CTA',Math.min(...details.map(a=>a.gap)),Math.max(...details.map(a=>a.gap)), 'sec', Math.round((Date.now()-t)/1000));
      if(done<all.length){
        await page.getByRole('button',{name:/Back to your next lesson/}).tap();
        await frame(done);
      }
      const idx=done===all.length ? all.length-1 : done;
      await page.getByRole('button',{name:done===all.length?'Play again':'Start',exact:true}).tap();
      await page.waitForURL(u=>u.pathname==='/lesson/'+all[idx].id,{timeout:4500});
      assert.deepEqual(errors,[]);
      console.log(width,done,'route',all[idx].id);
      await ctx.close();
    }
  } finally {await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
