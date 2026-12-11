const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8120');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(origin.hostname));
(async () => {
  const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || process.env.CHROMIUM_PATH });
  try {
    for (const [width, height, colorScheme] of [[320,568,'dark'], [390,844,'light']]) {
      const p = await b.newPage({ viewport: {width,height}, colorScheme, reducedMotion:'reduce' });
      const errors = []; p.on('pageerror', e => errors.push(e.message));
      try {
        await p.goto(new URL('/me',origin).href);
        const materials = p.getByTestId('me-topic-label-materials');
        const scroll = p.getByTestId('me-overflow-scroll');
        const tabs = p.getByRole('tab', {name:'Me',exact:true});
        await materials.waitFor();
        assert.equal(await scroll.count(),0,'Normal phone keeps no scroll');
        await p.evaluate(() => {
          // Persistent CSS emulates browser text-size, not device zoom; it
          // applies even if the screen promotes its accessible scroll fallback.
          const style = document.createElement('style');
          style.textContent = [
            '[data-testid="me-overview-body"] [dir="auto"]{font-size:26px!important;line-height:34px!important;}',
            '[data-testid^="me-topic-label-"] [dir="auto"]{font-size:27px!important;line-height:38px!important;min-height:77px;}',
          ].join('');
          document.head.append(style);
        });
        if (width === 320) {
          await scroll.waitFor();
          await materials.scrollIntoViewIfNeeded();
          const [box, bar] = await Promise.all([materials.boundingBox(),tabs.boundingBox()]);
          assert.ok(box && bar && box.y+box.height <= bar.y+1,'Last topic is reachable above tabs');
        }
        await materials.click();
        await p.getByRole('heading',{name:'Materials',exact:true}).waitFor();
        await p.getByRole('button',{name:'Close level',exact:true}).click();
        await materials.waitFor();
        if (width === 320) {
          await p.waitForFunction(() => document.activeElement?.getAttribute('data-testid') === 'me-topic-label-materials');
          const [box, bar] = await Promise.all([materials.boundingBox(),tabs.boundingBox()]);
          assert.ok(box && bar && box.y+box.height <= bar.y+1,'Back restores Materials focus inside the visible viewport');
        }
        assert.deepEqual(errors,[]);
        console.log('PASS',width,'text scaling preserves usable Me topics');
      } finally { await p.close(); }
    }
  } finally { await b.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
