import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8134');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(origin.hostname));

const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM});
try {
  for (const [width, height, colorScheme] of [[320,568,'dark'], [390,844,'light']]) {
    const page = await browser.newPage({viewport:{width,height},colorScheme,hasTouch:true,isMobile:true,reducedMotion:'reduce'});
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    page.setDefaultTimeout(7500);
    const button = name => page.getByRole('button',{name,exact:true});
    const reach = async target => {
      for (let i=0;i<5;i++) {
        await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
        if (await target.isVisible()) return target;
        const next = page.getByTestId('phone-page-next').getByRole('button');
        if(await next.isVisible()) await next.tap();
      }
      await target.waitFor();
      return target;
    };
    try {
      const scenarios = [
        { id:'initial-gap', prompt:/Cart A passes a mark at a steady 3/, choices:[['2 s',false],['8 s',true]], why:/only 8 s is after the start/ },
        { id:'axis-and-wait', prompt:/A dock robot starts 4 m east/, choices:[['-0.67 m\/s',false],['0.67 m\/s',true]], why:/The displacement is \+6 m/ },
        { id:'rail-tangent', prompt:/A camera runs along a rail/, choices:[['-1.25 m/s',false],['-2 m/s',true]], why:/Its gradient is/ },
        { id:'kayak-camera', prompt:/A pilot boat moves west/, choices:[['-4 m/s',false],['4 m/s',true]], why:/kayak shifts 4 m east/ },
        { id:'buoy-drift', prompt:/A buoy drifts 32 m/, choices:[['16 m',false],['-16 m',true]], why:/giving a component of −16 m/ },
      ];
      for (const scenario of scenarios) for (const [answer, correct] of scenario.choices) {
        await page.goto(new URL('/practice/transfer-'+scenario.id,origin).href);
        await reach(page.getByText(scenario.prompt));
        assert.equal(await button('Why?').count(),0);
        const snapshot = () => page.evaluate(() => JSON.stringify(['finished/v1','runs/v1/motion-workout','memory/v1','streak/v1','progress/fresh/v1'].map(k=>localStorage.getItem(k))));
        const before = await snapshot();
        const field = page.getByRole('textbox',{name:'Value and unit'});
        await (await reach(field)).fill(answer);
        await (await reach(button('Check answer'))).tap();
        await page.getByRole('heading',{name:correct?'Correct · 1/1':'Not correct · 0/1'}).waitFor();
        await (await reach(button('Why?'))).tap();
        await page.getByText(scenario.why).waitFor();
        await button('Hide explanation').tap();
        await (await reach(button('Continue'))).tap();
        await page.getByText('Your lesson score and review schedule are unchanged.').waitFor();
        assert.equal(await snapshot(),before);
      }
      assert.deepEqual(errors,[]);
      console.log('PASS',width,'Motion transfers: wrong distractors rejected, correct answers accepted, no writes');
    } finally { await page.close(); }
  }
} finally { await browser.close(); }
