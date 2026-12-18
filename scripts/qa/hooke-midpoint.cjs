// Run against a locally served production export. Never seeds a public origin.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { open, settle } = require('./material-player.cjs');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8240');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));

async function run(browser, width, height, enlarged, touch, reveal = false) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch,
    reducedMotion: enlarged ? 'reduce' : 'no-preference', colorScheme: enlarged ? 'dark' : 'light' });
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  try {
    if (enlarged) await page.addInitScript(() => {
      const observer = new MutationObserver(() => {
        if (!document.documentElement) return;
        observer.disconnect();
        const style = document.createElement('style');
        style.textContent = 'html,body,#root,#root *{-webkit-text-size-adjust:150%!important;text-size-adjust:150%!important}';
        document.documentElement.append(style);
      });
      observer.observe(document, { subtree: true, childList: true });
    });
    await open(page, origin, 'hooke', 'pull', enlarged ? 'dark' : 'light');
    const active = page.locator(':not([inert], [inert] *)');
    const role = (role, name) => page.getByRole(role, { name, exact: typeof name === 'string' }).and(active).filter({ visible: true }).first();
    const button = name => role('button', name);
    const mark = page.getByTestId('button-verdict').and(active).filter({ visible: true }).first();
    const state = () => page.evaluate(() => JSON.parse(localStorage['progress/v2/hooke']).state);
    async function full(locator, target = false) {
      await locator.waitFor();
      const box = await locator.evaluate(el => {
        const r = el.getBoundingClientRect();
        return { x:r.x+r.width/2, y:r.y+r.height/2, w:r.width, h:r.height,
          inside:r.left>=-1 && r.top>=-1 && r.bottom<=innerHeight+1 && r.right<=innerWidth+1,
          hit:el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)) };
      });
      assert.ok(box.inside && box.hit && (!target || box.h >= 44), JSON.stringify(box));
      return box;
    }
    async function press(locator) {
      const box = await full(locator, true);
      assert.ok(await locator.isEnabled());
      if (touch) await page.touchscreen.tap(box.x, box.y);
      else {
        for(let i=0; i<36 && !await locator.evaluate(el => document.activeElement===el); i++) await page.keyboard.press('Tab');
        assert.ok(await locator.evaluate(el => document.activeElement===el),'not Tab-accessible');
        await page.keyboard.press('Enter');
      }
      await settle(page);
    }
    const radio = number => role('radio', new RegExp('^'+String(number).replace('.', '\\.')+'\\s*N$'));
    const img = checked => role('img', checked ? /upward pull 3\.0 N/ : /upward pull unknown/);
    const verdict = async (label, status) => {
      await full(button(label), true); assert.equal(await mark.innerText(), status);
      const desc = await button(label).evaluate(el=>document.getElementById(el.getAttribute('aria-describedby'))?.innerText);
      assert.equal(desc,status);
    };
    async function quiz(first) {
      await full(role('heading', 'Upward pull at the mark?')); await full(img(false));
      await full(role('radiogroup', 'Upward pull at the marked midpoint'));
      for (const n of first ? ['0','1.5','3.0','6.0'] : ['0','3.0','6.0']) await full(radio(n),true);
      assert.ok(!await mark.isVisible()); assert.ok(!await button('Check').isEnabled());
      const next=button(/^(Next part|View next part)$/); assert.ok(!await next.isVisible() || !await next.isEnabled());
    }
    await quiz(true);
    await press(radio('1.5')); assert.ok(!await mark.isVisible());
    await press(button('Check')); await verdict('Try again', 'Not quite'); await full(img(false));
    assert.deepEqual((await state()).wrong.pull, ['half']); assert.equal((await state()).outcomes.pull, undefined);
    await press(button('Try again')); await quiz(false);
    await press(radio(reveal ? '6.0':'3.0')); assert.ok(!await mark.isVisible());
    await press(button('Check')); await verdict('Continue', reveal ? 'Answer shown' : 'Correct'); await full(img(true));
    await press(button('Why?'));
    assert.match(await page.locator('body').innerText(),/balances|at rest|weight/i);
    await page.keyboard.press('Escape');
    const before = await state();
    assert.equal(before.outcomes.pull, reveal ? 'revealed':'assisted');
    await page.reload(); await settle(page); await verdict('Continue',reveal ? 'Answer shown' : 'Correct');
    const after = await state();
    for(const k of ['index','picks','wrong','outcomes','marks','orderChecks']) assert.deepEqual(after[k],before[k],k);
    await press(button('Continue'));
    assert.equal((await state()).index, before.index+1); assert.deepEqual(errors,[]);
    console.log(width+'×'+height, touch?'touch':'keyboard', enlarged?'150% reduced':'natural', before.outcomes.pull);
  } finally { await page.context().close(); }
}
(async () => {
  const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM ? {executablePath:process.env.PLAYWRIGHT_CHROMIUM} : {});
  try {
    for(const args of [[320,568,true,true], [320,568,true,true,true], [390,844,false,true], [1024,600,true,false], [1366,800,false,false]]) await run(browser,...args);
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
