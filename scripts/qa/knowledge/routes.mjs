// Compare static exports on localhost after hydration and the opening animation settle.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const {rows,redirects}=JSON.parse(readFileSync(new URL('./i52-contract.json',import.meta.url)));
const routes = [...rows.map(r=>r.id),...Object.keys(redirects)];
const roots = process.argv.slice(2).map(s=>new URL(s));
assert.equal(roots.length,3,'Provide the main, off and both export roots');
for(const root of roots) assert(['127.0.0.1','localhost'].includes(root.hostname));
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM});
const errors=[];
async function inspect(root,id) {
  const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  try {
    await c.addInitScript(()=>{
      localStorage.setItem('app-tour/v2','done');
      localStorage.setItem('prefs/v1',JSON.stringify({mode:'dark',sound:false,haptics:false}));
    });
    const page=await c.newPage();
    page.on('pageerror',e=>errors.push([id,e.message]));
    await page.goto(new URL('lesson/'+id+'?from=learn',root).href,{waitUntil:'domcontentloaded'});
    await page.getByRole('button',{name:'Close the lesson'}).waitFor({timeout:11000});
    await page.getByRole('button',{name:'Skip the opening animation'}).waitFor({state:'hidden',timeout:11000});
    await page.evaluate(()=>document.fonts.ready.then(()=>true));
    await page.waitForTimeout(800);
    const snapshot=await page.evaluate(()=>({
      names:[...document.querySelectorAll('[role="button"],button')]
        .filter(el=>el.getClientRects().length&&!el.closest('[inert],[aria-hidden="true"]'))
        .map(el=>el.getAttribute('aria-label')||el.textContent.trim()).filter(Boolean),
      nav:location.pathname,adapted:localStorage.getItem('progress/starting-point/wph11/v1'),
    }));
    assert.equal(snapshot.adapted,null);
    assert.ok(snapshot.names.length);
    return snapshot;
  } finally { await c.close(); }
}
try {
  for(const id of routes) {
    const [main,off,both]=await Promise.all(roots.map(root=>inspect(root,id)));
    assert.deepEqual(off,main,id+' off');
    assert.deepEqual(both,main,id+' both');
  }
  assert.deepEqual(errors,[]);
  console.log(routes.length+' matching routes across main, off and both');
} finally { await browser.close(); }
