import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { lessons } from '../../src/content/lessons.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';

const origin = new URL(process.argv[2] || 'http://127.0.0.1:8517/physicsapp');
assert.ok(['localhost', '127.0.0.1'].includes(origin.hostname));
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM, args: ['--no-sandbox'] });
const shots = process.env.QA_SHOTS;
if (shots) mkdirSync(shots, { recursive: true });

async function exercise({ width, height, large, theme, reduced }, id, step) {
  const touch = width <= 520;
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch,
    colorScheme: theme, reducedMotion: reduced ? 'reduce' : 'no-preference' });
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => { if (!r.ok()) errors.push(`${r.status()} ${new URL(r.url()).pathname}`); });
  const lesson = lessons[id];
  const index = itemsOf(lesson).findIndex(i => i.screen?.id === step);
  const screen = itemsOf(lesson)[index].screen;
  assert.equal(screen.kind, 'explore');
  const scope = page.locator(':not([inert], [inert] *)');
  const live = x => x.and(scope).filter({ visible: true }).first();
  const button = name => live(page.getByRole('button', { name, exact: true }));
  const heading = name => live(page.getByRole('heading', { name, exact: true }));
  const figure = live(page.locator('svg[viewBox^="0 0 340 "]'));
  const label = () => figure.locator('[aria-label]').first().getAttribute('aria-label');
  const slider = live(page.getByRole('slider', { name: screen.slider.label }));
  const settle = () => page.evaluate(async () => {
    await document.fonts.ready;
    for (let i=0; i<10; i++) await new Promise(requestAnimationFrame);
  });
  async function checkHit(node) {
    await node.waitFor();
    assert.ok(await node.evaluate(el => {
      const r = el.getBoundingClientRect();
      return r.height >= 44 && r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth &&
        el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    }), 'real hit target: ' + await node.getAttribute('aria-label'));
  }
  async function press(node) {
    await checkHit(node);
    // The short repeat-tap guard must lift before the next deliberate press.
    for(let i=0; i<10 && !(await node.isEnabled()); i++) await page.waitForTimeout(35);
    assert.ok(await node.isEnabled(), 'action remains locked');
    if (touch) {
      const r = await node.boundingBox();
      await page.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2);
    } else {
      await node.focus();
      await page.keyboard.press('Enter');
    }
    await settle();
  }
  const done = () => page.evaluate(id => {
    const { state: { outcomes, picks, wrong, marks, index } } = JSON.parse(localStorage['progress/v2/' + id]);
    return { outcomes, picks, wrong, marks, index };
  }, id);
  const snap = tag => shots && page.screenshot({path:join(shots, `${step}-${width}-${tag}.png`)});
  const density = id === 'density-upthrust';
  let referenceMs = 0;
  try {
    await page.addInitScript(({ id, index, state, revision, large }) => {
      if (large) {
        const install = () => {
          if (!document.documentElement) return;
          const style = document.createElement('style');
          style.textContent = '*{-webkit-text-size-adjust:150%!important;text-size-adjust:150%!important}';
          document.documentElement.append(style);
          observer.disconnect();
        };
        const observer = new MutationObserver(install);
        observer.observe(document, { childList: true, subtree: true });
        install();
      }
      if (sessionStorage.seeded) return;
      sessionStorage.seeded = 'yes';
      localStorage['prefs/v1'] = JSON.stringify({ mode: 'system', sound: false, haptics: false });
      localStorage['progress/v2/' + id] = JSON.stringify({v:2, lessonId:id, revision, updatedAt:2,
        state: { ...state, index, outcomes: { [id === 'viscosity' ? 'heavier' : 'volume']: 'independent' } }});
    }, { id, index, revision: lesson.progressRevision, state: startState, large });
    await page.goto(new URL(origin.pathname.replace(/\/$/, '') + '/lesson/' + id, origin).href);
    const cover = page.getByTestId('lesson-cover-' + id);
    const enter = live(cover.getByRole('button', {name:/^(Start|Continue ·|Continue$)/}));
    await cover.waitFor();
    await settle();
    for(let i=0; i<3 && !(await enter.isVisible()) && await button('Next part').isVisible(); i++) await press(button('Next part'));
    await press(enter);
    const before = await done();
    await (density ? heading('Match the block’s top to the waterline.') : heading('Watch the ball’s centre cross both bands.')).waitFor();
    await figure.waitFor();
    await snap('start');
    assert.equal(await button('Next part').isVisible(), false, 'initial cue, rig and control must share page');
    assert.equal(await live(page.getByRole('radio')).count(), 0, 'no predictions before observation');
    if (density) {
      await checkHit(slider);
      assert.match(await label(), /50[.,]0 cm³/);
      assert.equal(await button('Predict at 6 cm').isEnabled(), false);
      if (touch) {
        const r = await slider.boundingBox();
        await page.touchscreen.tap(r.x + r.width - 16, r.y + Math.min(20, r.height / 2));
        await settle();
      } else {
        await slider.focus();
        await page.keyboard.press('End');
        await settle();
      }
      assert.equal(await slider.getAttribute('aria-valuenow'), '4');
      assert.match(await label(), /meets the waterline.*6[.,]67 N.*100 cm³/);
      await snap('aligned');
    } else {
      assert.match(await label(), /20 °C.*0[.,]00 s/);
      const start = performance.now();
      await press(button('Time it at 20 °C'));
      await button('Predict at 30 °C').waitFor();
      referenceMs = performance.now() - start;
      assert.match(await label(), /20 °C.*9[.,]89 s/);
      await snap('timed');
    }
    const predict = button(density ? 'Predict at 6 cm' : 'Predict at 30 °C');
    await press(predict);
    assert.equal(await figure.count(), 0, 'do not expose the new apparatus readings before the check');
    const correct = screen.question.options.find(o => o.correct);
    const wrong = screen.question.options.find(o => !o.correct);
    const radio = (label) => live(page.getByRole('radio', { name: label.replaceAll(' ', '\u00a0'), exact: true }).or(page.getByRole('radio', { name: label, exact: true })));
    assert.equal(await button('Test my prediction').isEnabled(), false);
    await snap('predict');
    for (const [option, action, verdict] of [[wrong, 'Try again', 'Not quite'], [correct, 'Why?', 'Correct']]) {
      await press(radio(option.label));
      const start = performance.now();
      await press(button('Test my prediction'));
      await button(action).getByTestId('button-verdict').getByText(verdict, {exact:true}).waitFor();
      const elapsed = performance.now() - start;
      if (!density && !reduced) {
        assert.ok(referenceMs > elapsed + 550, `warmer replay needs less wall time: cool ${referenceMs} vs warm ${elapsed}`);
      }
      assert.match(await label(), density ? /6[.,]0 cm.*6[.,]67 N.*100 cm³/ : new RegExp(`30 °C.*${correct.label.replaceAll('\u00a0', ' ')}`));
      assert.deepEqual(await done(), before, 'ungraded observation must leave progress and scores alone');
      await snap(verdict);
      await press(button(action));
    }
    await snap('why');
    const exploration = button(density ? 'Explore other depths' : 'Explore other temperatures');
    // At largest type the optional detail may occupy the next reading part.
    for(let i=0; i<3 && !(await exploration.isVisible()); i++) await press(button('Next part'));
    await press(exploration);
    assert.equal(await slider.getAttribute('aria-valuemax'), String(screen.slider.max));
    await snap('free');
    await press(button('Back to the explanation'));
    for(let i=0; i<3 && !(await button('Continue').isVisible()); i++) await press(button('Next part'));
    await press(button('Continue'));
    await page.waitForFunction(({id,index}) => JSON.parse(localStorage['progress/v2/' + id]).state.index === index + 1, {id,index});
    assert.deepEqual(await done(), { ...before, index: index + 1 }, 'advance must preserve old score records');
    assert.deepEqual(errors, []);
    console.log(`PASS ${id}/${step} ${width}×${height}${large ? ' 150%' : ''} ${theme} ${reduced ? 'reduced' : 'animated'}`);
  } catch(e) {
    if (shots) await snap('failure');
    console.error(`FAIL ${id} ${width}\n` + await page.locator('body').innerText());
    throw e;
  } finally { await page.close(); }
}

try {
  const profiles = [
    {width:320,height:568,large:true,theme:'dark',reduced:true},
    {width:390,height:844,large:false,theme:'light',reduced:false},
    {width:1366,height:768,large:false,theme:'light',reduced:false},
  ];
  const pairs = [['density-upthrust','deeper'],['viscosity','warm']];
  const runs = await Promise.allSettled(profiles.flatMap(p => pairs.map(([a,b]) => exercise(p,a,b))));
  for (const r of runs) if (r.status === 'rejected') console.error(r.reason);
  assert.ok(runs.every(r => r.status === 'fulfilled'));
} finally { await browser.close(); }
