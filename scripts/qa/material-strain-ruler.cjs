// The same strain estimate must remain readable and grade the same at large text.
const assert = require('node:assert/strict');
const { chromium, devices } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { open, find, press, settle } = require('./material-player.cjs');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8240');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(origin.hostname));

(async () => {
  const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM ? {executablePath:process.env.PLAYWRIGHT_CHROMIUM} : {});
  try {
    for (const [width, height, large] of [[320,568,true],[320,568,false],[390,844,true],[390,844,false]]) {
      const context = await browser.newContext({...devices['iPhone SE'],viewport:{width,height},colorScheme:'dark',reducedMotion:'reduce'});
      try {
        const page = await context.newPage(), errors=[];
        page.on('pageerror', e => errors.push(e.message));
        await open(page, origin, 'material-graphs', 'left-strain', 'dark');
        if (large) await page.addStyleTag({ content:'div[dir="auto"]{font-size:29px!important;line-height:39px!important}' });
        await settle(page);
        const ruler = await find(page, page.getByRole('slider', {name:'Strain left in the wire'}));
        const metric = await page.getByTestId('phone-page-body').evaluate(pane=>[pane.clientWidth,pane.scrollWidth]);
        assert.ok(metric[1] <= metric[0]+1, 'Strain ruler must not overflow horizontally: '+metric);
        assert.equal(await ruler.getAttribute('aria-valuenow'),'4');
        await ruler.press('ArrowLeft');
        await ruler.press('ArrowLeft');
        assert.equal(await ruler.getAttribute('aria-valuenow'),'3');
        await press(page,'Check');
        const outcome = await page.evaluate(()=>JSON.parse(localStorage['progress/v2/material-graphs']).state.outcomes['left-strain']);
        assert.equal(outcome,'independent');
        assert.deepEqual(errors,[]);
        console.log('PASS', width, large ? 'magnified' : 'regular');
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
