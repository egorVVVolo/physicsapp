// Local, isolated browser only. Daily Lab must not displace or repair work.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { lessons } = require('../../src/content/lessons.ts');
const base = new URL(process.argv[2] || 'http://127.0.0.1:8421/physicsapp/');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(base.hostname));
const draftKey = 'progress/v2/average-speed';
const draft = JSON.stringify({ v: 2, lessonId: 'average-speed', revision: lessons['average-speed'].progressRevision, updatedAt: 27,
  state: { index: 2, finished: false, outcomes: {}, wrong: {}, picks: {} } });

(async () => {
  const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
  try {
    for (const [width, height] of [[320,568],[1024,600]]) {
      const ctx = await b.newContext({ viewport: {width,height}, hasTouch: width < 600, isMobile: width < 600, reducedMotion: 'reduce' });
      const p = await ctx.newPage(); p.setDefaultTimeout(7500);
      if (width < 600) await p.addInitScript(() => document.addEventListener('DOMContentLoaded', () => {
        const s = document.createElement('style'); s.textContent = '*{-webkit-text-size-adjust:150%!important;text-size-adjust:150%!important}'; document.head.append(s);
      }));
      const time = async () => { await p.evaluate(async () => { await document.fonts.ready; for(let i=0;i<4;i++) await new Promise(requestAnimationFrame); }); };
      const btn = name => p.getByRole('button',{name,exact:true}).and(p.locator(':not([inert], [inert] *)'));
      const daily = btn('Daily Lab'), guide = btn('App guide');
      await p.goto(base.href); await btn('Skip to Home').click(); await daily.waitFor(); await guide.waitFor();
      const bounds = await daily.boundingBox(); assert.ok(bounds && bounds.height >= 44 && bounds.y + bounds.height < height - 50);
      await daily.focus(); await p.keyboard.press('Enter'); await p.getByTestId('daily-lab').waitFor();
      await p.keyboard.press('Escape'); await daily.and(p.locator(':focus')).waitFor();
      const other = await ctx.newPage(); await other.goto(base.href);
      await other.evaluate(({key,value})=>localStorage.setItem(key,value),{key:draftKey,value:draft});
      await btn('Continue').waitFor(); await time(); assert.equal(await daily.count(),0);
      assert.equal(await p.evaluate(k=>localStorage.getItem(k),draftKey),draft);
      await p.getByRole('tab',{name:'Practice'}).click(); await daily.waitFor();
      await daily.click(); await p.getByTestId('daily-lab').waitFor(); await btn('Back').click();
      await p.getByRole('heading',{name:'Practice',exact:true}).waitFor(); assert.equal(await p.evaluate(k=>localStorage.getItem(k),draftKey),draft);
      await other.evaluate(k=>{localStorage.removeItem(k);localStorage.setItem('progress/fresh/v1','{');},draftKey);
      await p.getByRole('tab',{name:'Home'}).click(); await btn('Start').waitFor(); await guide.waitFor(); await time();
      assert.equal(await daily.count(),0); assert.equal(await p.evaluate(()=>localStorage.getItem('progress/fresh/v1')),'{');
      await ctx.close();
      console.log('PASS',width,'Home + Practice entry, keyboard focus, active lesson, cross-tab invalidation and corrupt read');
    }
  } finally { await b.close(); }
})().catch(err=>{ console.error(err); process.exitCode=1; });
