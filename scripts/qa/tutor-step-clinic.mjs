// Verify both touch and keyboard through the app’s actual Practice entry.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8421');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(origin.hostname));
const route = path => origin.href.replace(/\/$/,'') + path;
const screenshots = process.env.STEP_CLINIC_SCREENSHOTS;
if (screenshots) await mkdir(screenshots,{recursive:true});
const fit = async (control, page, label) => {
  await control.waitFor();
  const r = await control.evaluate(el => {
    const b = el.getBoundingClientRect();
    return { top:b.top, y2:b.bottom, x:b.left, x2:b.right, h:b.height, w:b.width, hits:[b.top + 6, b.top + b.height / 2, b.bottom - 6].every(y => el.contains(document.elementFromPoint(b.x+b.width/2,y))), vh:innerHeight, vw:innerWidth };
  });
  assert.ok(r.top >= 0 && r.y2 <= r.vh + 1 && r.x >= 0 && r.x2 <= r.vw + 1 && r.h >= 43.5 && r.w >= 43.5 && r.hits, label+' '+JSON.stringify(r));
};
const rows = [
  { id:'diagnose', prompt:'First wrong line?', fails:[0,2], pass:1, next:'Fix line 2', reasons:[/area is right/,/copies an earlier/] },
  { id:'repair', prompt:'What replaces line 2?', fails:[0,1], pass:2, next:'Try another pulse', reasons:[/whole rectangle/,/rate unit/] },
  { id:'transfer', prompt:'Which trolley gains more momentum?', fails:[0,2], pass:1, next:'Finish', reasons:[/steady/,/higher peak/] },
];
(async()=>{
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM, args:['--no-sandbox']});
  try {
    for(const [width,height,large,motion,keyboard,colorScheme] of [
      [320,568,true,'reduce',false,'dark'], [390,844,false,'no-preference',false,'light'],
      [1024,600,false,'reduce',true,'dark'],
    ]) {
      const page = await browser.newPage({ viewport:{width,height}, hasTouch:!keyboard, isMobile:!keyboard, colorScheme, reducedMotion:motion });
      page.setDefaultTimeout(7500);
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.addInitScript(large=>{
        localStorage.setItem('tutor/intro/v1','1');
        localStorage.setItem('prefs/v1',JSON.stringify({mode:'system', sound:false,haptics:false}));
        if (large) document.addEventListener('DOMContentLoaded',()=>{
          const s=document.createElement('style'); s.textContent='*{-webkit-text-size-adjust:150%!important;text-size-adjust:150%!important}'; document.head.append(s);
        });
      },large);
      const btn=(name)=>page.getByRole('button',{name,exact:true});
      const press=async(locator, key='Enter')=> keyboard ? (await locator.focus(),await page.keyboard.press(key)) : locator.tap();
      const navigate=async(loc)=>{ for(let i=0;i<5;i++){
        if(await loc.isVisible()) return;
        const next=btn('Next part');if(await next.isVisible()) {await next.click();await page.waitForTimeout(100);}
        else await page.waitForTimeout(160);
      }};
      await page.goto(route('/learn'));
      await documentFonts(page);
      await btn('Skip the opening animation').waitFor({state:'hidden',timeout:12000});
      const practice = page.getByRole('tab',{name:'Practice',exact:true});
      await press(practice);
      const tutor = page.getByRole('button',{name:/^Tutor\b/}).first();
      const more = page.getByRole('button',{name:/^More( practice options)?$/}).first();
      await tutor.or(more).first().waitFor();
      if (!await tutor.isVisible()) await press(more);
      await press(tutor);
      await documentFonts(page);
      await fit(btn('Try Step Clinic'),page,'clinic entry');
      await fit(btn('Braking example'),page,'braking entry');
      await fit(btn('Self-check a question'),page,'scratchpad entry');
      const before = await store(page);
      await press(btn('Try Step Clinic'));
      for(const row of rows) {
        const name = page.getByRole('heading', { name:row.prompt });
        await navigate(name);
        await name.waitFor();
        const radios = page.getByRole('radio');
        assert.ok(await page.getByTestId('step-clinic-plot').isVisible(), row.id + ' graph must fit with the choices');
        for(let i=0;i<3;i++) await fit(radios.nth(i),page,row.id+' choice '+i);
        if(screenshots && large && row.id==='diagnose') await page.screenshot({path:join(screenshots,'diagnose-320.png')});
        for(let d=0;d<row.fails.length;d++){
          await press(radios.nth(row.fails[d]),'Space');
          await press(btn('Check'));
          const reason=page.getByTestId('step-clinic-reason');
          await navigate(reason);await reason.waitFor();
          assert.match(await reason.textContent(),row.reasons[d]);
          await fit(btn('Try again'),page,row.id+' retry');
          assert.match(await btn('Try again').textContent(),/Not quite/);
          await press(btn('Try again')); await navigate(name); await name.waitFor();
        }
        await press(radios.nth(row.pass),'Space');await press(btn('Check'));
        await navigate(btn(row.next));
        await fit(btn(row.next),page,row.id+' correct');
        assert.match(await btn(row.next).textContent(),/Correct/);
        if(screenshots && large && row.id==='transfer') await page.screenshot({path:join(screenshots,'transfer-320.png')});
        await press(btn(row.next));
      }
      const done = page.getByTestId('step-clinic-done');
      await navigate(done); await done.waitFor();
      assert.match(await done.textContent(),/future subscription could add/);
      assert.deepEqual(await store(page),before);
      await press(btn('Back to Tutor'));
      await press(btn('Try Step Clinic'));
      await navigate(page.getByRole('heading',{name:rows[0].prompt})); await page.getByRole('heading',{name:rows[0].prompt}).waitFor();
      assert.equal(await page.getByRole('radio',{checked:true}).count(),0);
      if(keyboard) {await page.keyboard.press('Escape');await btn('Try Step Clinic').waitFor();}
      else {await btn('Back').tap();await btn('Try Step Clinic').waitFor();}
      assert.deepEqual(errors,[]);
      console.log('PASS',width,height,large?'150%':'100%',motion,keyboard?'keyboard':'touch',colorScheme,'3 right, 6 unique wrong retries, no progress writes, Back/reopen');
      await page.close();
    }
  } finally { await browser.close(); }
})();
async function documentFonts(page) { await page.evaluate(()=>document.fonts.ready); }
async function store(page) { return page.evaluate(()=>Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)]))); }
