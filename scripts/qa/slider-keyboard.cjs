// Run against a static web export with Playwright available. This seeds only a
// disposable profile to put the two ordinary f-ma sliders under test immediately.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.env.PREVIEW_ORIGIN || 'http://127.0.0.1:8081');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(origin.hostname));
const cases = [
  { id: 'double', label: 'Acceleration of the crate', min: 0, max: 8, start: 4, step: 0.1, pages: 1, target: 5 },
  { id: 'pull', label: "Rose's pull", min: 100, max: 150, start: 150, step: 50, pages: 50, target: 100 },
];

async function run(browser, layout, mode) {
  const [width,height,colorScheme,reducedMotion] = layout;
  const page = await browser.newPage({ viewport: { width, height }, colorScheme, reducedMotion, hasTouch: true });
  page.setDefaultTimeout(7500);
  const { itemsOf } = await import('../../src/session/logic.ts');
  const { lessons } = await import('../../src/content/lessons.ts');
  const lesson = lessons['f-ma'];
  const index = itemsOf(lesson).findIndex(i => i.kind === 'screen' && i.screen.id === mode.id);
  assert.ok(index >= 0);
  try {
    await page.addInitScript(({index, revision}) => localStorage.setItem('progress/v2/f-ma', JSON.stringify({
      v: 2, lessonId: 'f-ma', revision, updatedAt: 1, state: { index, picks: {}, outcomes: {}, wrong: {}, activeMs: 100, lastAt: null, finished: false },
    })),{index, revision:lesson.progressRevision});
    await page.goto(new URL('/lesson/f-ma?from=home',origin).href);
    const step = page.getByTestId('lesson-step-f-ma-' + mode.id);
    await step.waitFor();
    const skip = page.getByRole('button', { name: 'Skip the opening animation', exact: true });
    if (await skip.isVisible()) await skip.click();
    const slider = page.getByRole('slider',{name:mode.label,exact:true});
    const turn = page.getByRole('button', { name: 'Next part', exact: true });
    for (let part = 0; part < 4 && !await slider.isVisible() && await turn.isVisible(); part++) {
      await turn.click();
      await page.waitForTimeout(130);
    }
    await slider.waitFor();
    const value = async n => {
      await page.waitForFunction(({ label, n }) => Array.from(document.querySelectorAll('[role="slider"]')).some(node => node.getAttribute('aria-label') === label && Number(node.getAttribute('aria-valuenow')) === n),{label:mode.label,n},{timeout:2000});
      assert.ok(await slider.getAttribute('aria-valuetext'));
    };
    assert.equal(await slider.getAttribute('tabindex'),'0','missing keyboard Tab stop');
    assert.equal(await slider.getAttribute('aria-valuemin'), String(mode.min));
    assert.equal(await slider.getAttribute('aria-valuemax'), String(mode.max));
    await value(mode.start);
    if (mode.id === 'double') {
      const check = page.getByRole('button', { name: 'Check', exact: true });
      assert.ok(await check.isDisabled(), 'an untouched slider is not an estimate');
      if (width === 320) {
        const bounds = await slider.boundingBox();
        await slider.tap({ position: { x: bounds.width / 2, y: 56 } });
      } else {
        await slider.press('Enter');
      }
      await page.waitForFunction(() => Array.from(document.querySelectorAll('[role="button"]'))
        .some(node => node.innerText === 'Check' && node.getAttribute('aria-disabled') !== 'true'));
      await value(mode.start);
      assert.ok(await check.isEnabled(), 'choosing the initial estimate should enable Check');
      assert.equal(await page.getByTestId('answer-feedback-panel').count(), 0, 'choosing never submits');
    } else {
      await slider.press('Space');
      assert.ok(await page.getByRole('button', { name: 'Go to question', exact: true }).isDisabled(), 'exploration still requires movement');
    }
    const close = page.getByRole('button',{name:'Close the lesson',exact:true});
    await close.focus();
    const focused = () => slider.evaluate(e => document.activeElement === e);
    for (let i=0;i<8 && !(await focused());i++) await page.keyboard.press('Tab');
    assert.ok(await focused(),'Tab did not enter slider');
    assert.ok(await slider.evaluate(e => e.matches(':focus-visible') && parseFloat(getComputedStyle(e).outlineWidth)>0),'no visible focus indication');
    const initial=await slider.boundingBox();
    const press = async (key, n) => { await page.keyboard.press(key); await value(n); assert.ok(await focused(),'Slider lost keyboard focus'); };
    const down = mode.start === mode.max;
    await press(down ? 'ArrowDown' : 'ArrowRight', mode.start + (down ? -1 : 1) * mode.step);
    await press(down ? 'ArrowRight' : 'ArrowDown', mode.start);
    await press(down ? 'PageDown' : 'PageUp', mode.start + (down ? -1 : 1) * mode.pages);
    await press(down ? 'PageUp' : 'PageDown', mode.start);
    await press('Home',mode.min);await press('End',mode.max);
    const updated=await slider.boundingBox();
    assert.ok(Math.abs(updated.width-initial.width)<.02 && Math.abs(updated.height-initial.height)<.02,'slider resized when operated');
    if(mode.id === 'double') {
      await press('Home',0);
      for(let n=1;n<=5;n++)await press('PageUp',n);
      await page.keyboard.press('Tab');
      const check=page.getByRole('button',{name:'Check',exact:true});
      assert.ok(await check.evaluate(e=>document.activeElement===e),'Tab did not reach Check');
      await page.keyboard.press('Enter');
      await page.getByText(/^Correct!?$/).first().waitFor();
      // Checked work shows the selected value on a separate evidence part
      // on some phones. If the ruler remains visible it must be read-only.
      if (await slider.isVisible()) {
        assert.equal(await slider.getAttribute('tabindex'),'-1','graded slider is still tabbable');
        await slider.press('ArrowRight');await value(5);
      }
    }else{
      await press('Home', mode.min);
      const next = page.getByRole('button', { name: 'Go to question', exact: true });
      await next.focus();
      await page.keyboard.press('Enter');
      const question=itemsOf(lesson)[index].screen.question;
      const right=page.getByRole('radio',{name:question.options.find(o=>o.correct).label,exact:true});
      // The shared Pressable activates these radio cards on Enter.
      for (let i=0;i<5 && !await right.evaluate(e=>document.activeElement===e);i++) await page.keyboard.press('Tab');
      assert.ok(await right.evaluate(e=>document.activeElement===e),'Tab did not reach the answer');
      await page.keyboard.press('Enter');
      const reason = page.getByText(question.right,{exact:true});
      for (let part = 0; part < 4 && !await reason.isVisible() && await turn.isVisible(); part++) {
        await turn.click();
        await page.waitForTimeout(130);
      }
      await reason.waitFor();
    }
    console.log('PASS',width,reducedMotion,mode.id,'Tab/Arrow/Page/Home-End, stable geometry, keyboard answer');
  } finally { await page.close(); }
}
(async()=>{
  const b=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM?{executablePath:process.env.PLAYWRIGHT_CHROMIUM}:{});
  try { for(const layout of [[320,568,'dark','reduce'],[390,844,'light','no-preference']])for(const mode of cases)await run(b,layout,mode); }
  finally {await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
