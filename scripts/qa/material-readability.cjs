// Verify actual glyph scale, not just viewBox font sizes, after the learner
// changes a setting or reveals a result in the Materials lesson player.
const assert = require('node:assert/strict');
const { chromium, devices } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { open, find, press, settle } = require('./material-player.cjs');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8569');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(origin.hostname));

const checks = [
  { id:'hooke', key:'graph', label:'Load on the spring', keys:['ArrowRight','ArrowRight'], text:/Aligned\s+8\.0 cm/, scope:true },
  { id:'young', key:'graph', label:'Load on the wire', keys:['ArrowLeft','ArrowLeft','ArrowLeft'], text:/153 MPa/, scope:true },
  { id:'young', key:'press', label:'Original end area', keys:['ArrowRight'], text:/0\.027 mm/ },
  { id:'material-graphs', key:'unload-samples', label:'Peak load on a fresh strip', keys:['ArrowRight'], text:/^0\.00 mm$/ },
  { id:'material-graphs', key:'release', label:'Strain reached before release', keys:['ArrowRight','ArrowRight'], text:/Recovered\s+1\.9/ },
  { id:'strain-energy', key:'graph', label:'Squash of the spring', keys:['ArrowRight','ArrowRight'], text:/^Total 0\.320 J$/ },
  { id:'strain-energy', key:'mean-push', label:'Travel from equal push to equal compression', keys:['End'], text:/^0\.36 J$/ },
  { id:'strain-energy', key:'chain', text:/8\.49 m\/s/, release:true },
];

(async () => {
  const { lessons } = await import('../../src/content/lessons.ts');
  const { materialsDisplay } = await import('../../src/content/materials-display.ts');
  const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM ? {executablePath:process.env.PLAYWRIGHT_CHROMIUM} : {});
  try {
    for (const [width, height] of [[320,568],[390,844]]) {
      for (const entry of checks) {
        const {id,key}=entry;
        const context=await browser.newContext({...devices['iPhone SE'],viewport:{width,height},
          colorScheme:width===320?'dark':'light',reducedMotion:width===320?'reduce':'no-preference',deviceScaleFactor:1});
        try {
          const page = await context.newPage(), errors=[];
          page.on('pageerror', e => errors.push(e.message));
          await open(page, origin, id, key, width===320?'dark':'light');
          if (entry.release) {
            const screen=materialsDisplay(id,lessons[id].story.find(s=>s.id===key));
            for (const row of screen.steps) await press(page,page.getByRole('button',{name:row.text,exact:true}));
            await press(page,'Check');
          } else {
            const adjust=await find(page,page.getByRole('slider',{name:entry.label}));
            for (const op of entry.keys) await adjust.press(op);
          }
          await settle(page);
          const hero=page.locator('svg text[data-testid="material-reading"]').filter({hasText:entry.text});
          await find(page,hero);
          const r=await hero.evaluate(el=>{
            const svg=el.ownerSVGElement, m=el.getScreenCTM(), bb=el.getBoundingClientRect(), sheet=svg.getBoundingClientRect();
            const p=svg.querySelector('path[d^="M55,94V181"]');
            return { copy:el.textContent, px:parseFloat(getComputedStyle(el).fontSize)*Math.hypot(m.a,m.b),
              scope:p?.getBoundingClientRect().width, crop:Math.max(sheet.x-bb.x,sheet.y-bb.y,bb.right-sheet.right,bb.bottom-sheet.bottom) };
          });
          assert.ok(r.px>=17.99 && r.crop<=1.5, JSON.stringify(r));
          if(entry.scope) assert.ok(r.scope>=200,'The measured chart should use most of the sheet width.');
          assert.deepEqual(errors,[]);
          console.log('PASS',width,id,key,JSON.stringify(r));
          if (process.env.MATERIAL_SHOTS) {
            await page.screenshot({path:process.env.MATERIAL_SHOTS+'/'+id+'-'+key+'-'+width+'.png'});
          }
        } finally { await context.close(); }
      }
    }
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
