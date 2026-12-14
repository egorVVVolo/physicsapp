const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2]);
assert.ok(['localhost','127.0.0.1','[::1]'].includes(origin.hostname));

(async () => {
  const b = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM});
  try {
    for (const [width,height] of [[320,568],[390,844]]) {
      const p=await b.newPage({viewport:{width,height},hasTouch:true,isMobile:true,reducedMotion:'no-preference'});
      p.setDefaultTimeout(7500);
      const errors=[]; p.on('pageerror', e => errors.push(e.message));
      await p.goto(new URL('/lesson/average-speed',origin).href);
      const button=name=>p.getByRole('button',{name,exact:true}).filter({visible:true}).last();
      const cart=p.locator('svg g[transform^=translate]').first();
      const read=()=>cart.getAttribute('transform');
      await button('Cart B').tap();
      await p.waitForTimeout(125);
      await p.evaluate(() => {
        Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});
        document.dispatchEvent(new Event('visibilitychange'));
      });
      await p.waitForTimeout(90);
      const start = await read();
      await p.waitForTimeout(260);
      const end = await read();
      if (process.env.QA_BASELINE !== '1') assert.equal(start,end,'The model must stop while the app is backgrounded');
      else assert.notEqual(start,end,'Confirm that the paused model used to run behind the dialog');
      await p.evaluate(() => {
        Reflect.deleteProperty(document,'visibilityState');
        document.dispatchEvent(new Event('visibilitychange'));
      });
      await p.waitForTimeout(240);
      assert.notEqual(await read(),end,'Returning resumes the same run');
      await button('Show result').tap();
      await p.getByText('Cart A arrives first',{exact:true}).waitFor();
      await button('Replay').tap();
      await button('Show result').waitFor();
      assert.deepEqual(errors,[]);
      console.log(width,start,end,'background → return → result → replay');
      await p.close();
    }
  } finally { await b.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
