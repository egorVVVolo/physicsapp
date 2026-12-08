const assert = require('node:assert/strict');
const { join } = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8506');
assert.ok(['localhost','127.0.0.1'].includes(origin.hostname));

(async () => {
  const browser = await chromium.launch({executablePath: process.env.PLAYWRIGHT_CHROMIUM});
  try {
    for (const [width,height,colorScheme,reducedMotion] of [
      [320,568,'dark','no-preference'], [390,844,'light','no-preference'],
      [1280,800,'dark','no-preference'], [320,568,'light','reduce'],
    ]) {
      const page = await browser.newPage({viewport:{width,height},colorScheme,reducedMotion});
      const errors = []; page.on('pageerror', err => errors.push(err.message));
      await page.goto(new URL('/me',origin).href);
      await page.getByRole('button',{name:'Skip the opening animation'}).waitFor({state:'hidden',timeout:12000});
      const motion=page.getByRole('button',{name:/^Motion, /});
      const frame=page.getByTestId('me-columns-frame');
      const marker=page.getByTestId('me-column-art-motion');
      await motion.waitFor();
      if(process.env.ME_SHOTS) await page.screenshot({path:join(process.env.ME_SHOTS,`me-${width}-${colorScheme}-before.png`)});
      const before=await motion.boundingBox();
      const artBefore=await marker.boundingBox();
      const frameBefore=await frame.boundingBox();
      await marker.evaluate(node=>{
        window.meFlight={node,samples:[]};
        const t=performance.now();
        const tick=()=>{ const r=node.getBoundingClientRect();
          window.meFlight.samples.push([r.x,r.y,r.width]);
          if (performance.now()-t<850) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      await motion.press('Enter');
      await page.getByRole('button',{name:'Close level'}).waitFor();
      await page.getByRole('button',{name:/^Skill checks/}).waitFor();
      await page.waitForFunction(()=>document.querySelector('[data-testid="me-columns-frame"]').getBoundingClientRect().height <= 82);
      assert.equal(new URL(page.url()).pathname,'/me');
      assert.equal(await marker.evaluate(node=>node===window.meFlight.node),true,'Column was remounted');
      const after=await motion.boundingBox();
      const artAfter=await marker.boundingBox();
      const frameAfter=await frame.boundingBox();
      assert.ok(artBefore.y-artAfter.y>20, 'The same artwork did not travel upward');
      assert.ok(after.y<before.y && frameAfter.height<frameBefore.height*.8);
      assert.equal(await motion.getAttribute('aria-expanded'),'true');
      if(reducedMotion!=='reduce'){
        const ys=await page.evaluate(()=>window.meFlight.samples.map(s=>s[1]));
        assert.ok(new Set(ys.filter(y=>y < artBefore.y-3 && y>artAfter.y+3).map(Math.round)).size>=4,'Artwork jumped to its endpoint');
      }
      const cols=await page.getByRole('button',{name:/of \d+ lessons done/}).all();
      assert.equal(cols.length,6);
      let prev=-1;
      for(const col of cols) {
        const r=await col.boundingBox();
        assert.ok(r.width>=43.99 && r.height>=44 && r.x>=prev-.05 && r.x+r.width<=width+.01,JSON.stringify(r));
        prev=r.x+r.width;
      }
      if(process.env.ME_SHOTS) await page.screenshot({path:join(process.env.ME_SHOTS,`me-${width}-${colorScheme}-open.png`)});
      const lessons=page.getByRole('button',{name:'Lessons in this level'});
      const last=await lessons.boundingBox();
      const nav=await page.getByRole('tab',{name:'Me',exact:true}).boundingBox();
      assert.ok(last.y+last.height<=nav.y+1,'Last row overlaps the tab bar');
      await page.getByRole('button',{name:/^Forces, /}).click();
      assert.equal(await page.getByRole('button',{name:/^Forces, /}).getAttribute('aria-expanded'),'true');
      await page.getByRole('button',{name:'Close level'}).press('Enter');
      await page.waitForFunction(()=>document.querySelector('[data-testid="me-columns-frame"]').getBoundingClientRect().height>84);
      await page.getByRole('button',{name:'Settings'}).waitFor();
      await motion.click();
      await page.getByRole('button',{name:/^Skill checks/}).click();
      await page.waitForURL(/me-detail.*section=skills/);
      await page.getByRole('button',{name:'Back',exact:true}).click();
      await page.getByRole('button',{name:'Close level'}).waitFor();
      assert.deepEqual(errors,[]);
      console.log(`PASS ${width}×${height} ${colorScheme} ${reducedMotion}: ${Math.round(frameBefore.height)} → ${Math.round(frameAfter.height)}px, same six interactive columns, switch, close, subroute back`);
      await page.close();
    }
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exit(1);});
