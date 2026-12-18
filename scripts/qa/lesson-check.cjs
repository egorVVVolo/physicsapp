// Check the finished receipt → exact missed part → ungraded follow-up → same receipt on a local export.
// node scripts/qa/lesson-check.cjs http://127.0.0.1:8422 [--all] [--small|--large]
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { lessons } = require('../../src/content/lessons.ts');
const { questionIds } = require('../../src/content/types.ts');
const { itemsOf, startState } = require('../../src/session/logic.ts');
const { readyRefs } = require('../../src/session/progress.ts');
const { pairedNumericChecks } = require('../../src/session/self-marking.ts');
const { checkForLessonPart } = require('../../src/lesson/transfer/index.ts');
const { secondLookVariant } = require('../../src/lesson/transfer/i39-variants.ts');
const { SECOND_LOOK_KEY } = require('../../src/practice/second-look.ts');
const { verdictCopy } = require('../../src/ui/verdict-copy.ts');

const origin = new URL(process.argv[2] || 'http://127.0.0.1:8422');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(origin.hostname));
const base = origin.pathname.replace(/\/$/, '');
const route = path => new URL(base + path, origin);
const deep = new Set([
  'average-speed/photo-speed-si', 'distance-direction/yard-velocity', 'position-graph/turn-or-cross',
  'velocity-graph/greenhouse-cart.displacement', 'velocity-graph/greenhouse-cart.distance',
  'another-seat/frame-sign', 'one-clock/tray-transfer', 'free-body/ladder-card.b',
  'balance/trestles.a', 'conservation/skater', 'viscosity/fall-method.b', 'material-graphs/copper-wire.a',
]);
const all = readyRefs.flatMap(({r}) => lessons[r.id].skillCheck.flatMap(questionIds).map(id => r.id + '/' + id));
const targets = process.argv.includes('--all') ? all : [...deep];
const normalize = s => s.replace(/\s+/g,' ').trim();

// One exact recorded miss. Everything else is independent, including sibling parts.
function packet(lesson, missed, partial) {
  const finals = lesson.skillCheck.flatMap(s => s.kind === 'examCard'
    ? s.parts.map(part => [s.id + '.' + part.id, part.marks])
    : [[s.id, pairedNumericChecks.has(lesson.id + '/' + s.id) ? 2 : 1]]);
  const marks = {}, outcomes = Object.fromEntries(lesson.story.flatMap(questionIds).map(id => [id, 'independent']));
  for (const [id, n] of finals) {
    outcomes[id] = id !== missed ? 'independent' : partial ? 'assisted' : 'revealed';
    marks[id] = [id !== missed ? n : partial ? n - 1 : 0, n];
  }
  assert.notEqual(outcomes[missed], 'independent');
  return { v: 2, lessonId: lesson.id, revision: lesson.progressRevision, updatedAt: 12345,
    state: { ...startState, marks, outcomes, index: itemsOf(lesson).length - 1, activeMs: 180000 } };
}

async function test(browser, width, height, key) {
  const [id, missed] = key.split('/');
  const check = checkForLessonPart(key);
  assert.ok(check, key);
  const variant = secondLookVariant(check);
  const seed = packet(lessons[id], missed, width === 390);
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true,
    reducedMotion: width === 320 ? 'reduce' : 'no-preference', colorScheme: width === 320 ? 'dark' : 'light' });
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', e => { if (e.type() === 'error') errors.push(e.text()); });
  const active = page.locator(':not([inert], [inert] *)');
  const role = (type, name) => page.getByRole(type, { name, exact: true }).and(active);
  const button = name => role('button',name);
  const settle = () => page.evaluate(() => document.fonts.ready.then(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve))))));
  const read = () => page.evaluate(() => ({ storage:{...localStorage}, tab:{...sessionStorage} }));
  const action = page.getByTestId('lesson-miss-action').and(active);
  const next = page.getByTestId('phone-page-next').getByRole('button').and(active);
  // A provisional unpaged layout used to expose even the offscreen rating
  // for one frame, then push the visible action down by the 44 px rail.
  const watchLayout = () => page.evaluate(() => {
    const samples = window.actionYs = [];
    function measure() {
      if (window.actionYs !== samples) return;
      const node = document.querySelector('[data-testid="lesson-miss-action"]');
      if (node && !node.closest('[inert], [hidden], [aria-hidden=true]') &&
          node.checkVisibility({ opacityProperty:true, visibilityProperty:true }) && node.getBoundingClientRect().height) {
        const part = document.querySelector('[data-testid="phone-page-indicator"]')?.innerText;
        samples.push({ y: Math.round(node.getBoundingClientRect().y), part });
      }
      requestAnimationFrame(measure);
    }
    requestAnimationFrame(measure);
  });
  async function stableAt(y) {
    const ys = await page.evaluate(() => {
      const samples = window.actionYs;
      delete window.actionYs;
      return samples;
    });
    assert.deepEqual([...new Set(ys.map(frame => frame.y))], [Math.round(y)], 'no movement when the page rail arrives');
    assert.equal(new Set(ys.map(frame => frame.part)).size, 1, 'stable part count including off-page solved diagrams');
  }
  async function visit(node) {
    for (let i=0; i<10; i++) {
      await settle();
      if (await node.isVisible()) return;
      if (await next.isVisible()) await next.tap();
      else await page.waitForTimeout(80);
    }
    await node.waitFor();
  }
  try {
    await page.addInitScript(saved => {
      if (sessionStorage.seeded) return;
      sessionStorage.seeded = '1';
      localStorage.setItem('prefs/v1', JSON.stringify({ mode:'system', sound:false, haptics:false }));
      localStorage.setItem('progress/v2/' + saved.lessonId, JSON.stringify(saved));
    }, seed);
    const url = route('/lesson/' + id + '?from=home').href;
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.locator('[data-testid^="lesson-step-"]').first().waitFor();
    await settle();
    const done = page.getByTestId('lesson-complete');
    for (let i=0; i<8 && !await done.isVisible(); i++) {
      const field = page.getByRole('button',{name:/skip|^continue$|finish|^next part$|^next$/i}).filter({visible:true}).first();
      await field.waitFor();
      const last = !/next part/i.test(await field.getAttribute('aria-label') || await field.innerText());
      await field.tap();
      if (last) await done.waitFor({ timeout:1100 }).catch(() => {});
      await settle();
    }
    await done.waitFor();
    await page.waitForFunction(() => Array.from(document.querySelectorAll('[aria-label="View results"]'))
      .some(el => !el.closest('[inert]') && el.getAttribute('aria-disabled') !== 'true'));
    await watchLayout();
    await button('View results').tap();
    await role('heading', 'Your breakdown').waitFor();
    await settle();
    await action.waitFor();
    await settle();
    assert.equal(await action.count(),1);
    assert.equal(await action.getAttribute('aria-label'),check.action);
    const b = await action.boundingBox();
    assert.ok(b && b.width >= 44 && b.height >= 44 && b.x >= 0 && b.y >= 0 &&
      b.x + b.width <= width + 1 && b.y + b.height <= height + 1, 'eligible on first page');
    await stableAt(b.y);
    const before = await read();
    const [run] = JSON.parse(before.storage['runs/v1/' + id]);
    assert.deepEqual(run.marks,seed.state.marks);
    assert.deepEqual(run.outcomes,seed.state.outcomes);
    const open = async () => {
      await action.tap();
      await page.waitForURL(u => u.pathname === base + '/quick-check' && u.searchParams.get('item') === check.id);
      const { receipt, ...query } = Object.fromEntries(new URL(page.url()).searchParams);
      assert.ok(receipt && !receipt.includes(String(run.at)), 'URL has a bounded opaque in-memory binding, not the receipt time');
      assert.deepEqual(query, { item: check.id, from: 'second-look', source: 'lesson', lessonId: id, partId: missed });
      await role('heading', 'Second look').waitFor();
      await page.getByText('Guided',{exact:true}).and(active).waitFor();
    };
    await open();
    const choices = page.getByRole('radio').and(active);
    await visit(choices.first());
    assert.equal(await choices.count(),3);
    assert.ok(await button('Check').isDisabled());
    assert.equal(await page.getByTestId('quick-check-worked').count(),0);
    if (deep.has(key)) {
      const wrong = (check.correct + 1) % 3;
      await choices.nth(wrong).tap();
      await button('Check').tap();
      await button('Try again').waitFor();
      assert.equal(await button('Why?').count(),0);
      assert.equal(await page.getByTestId('quick-check-worked').count(),0);
      await button('Try again').tap();
      await visit(choices.first());
      assert.ok(await choices.nth(wrong).isDisabled());
      const second = width === 320 ? check.correct : (check.correct+2)%3;
      await choices.nth(second).tap();
      await button('Check').tap();
      await role('heading',width === 320 ? 'Correct on retry' : 'Answer shown').waitFor();
      const copy = verdictCopy({why:check.why},'settled');
      if (copy.detail) {
        await button('Why?').tap();
        await button('Back to answer').waitFor();
        const text = normalize(await page.getByTestId('answer-explanation').innerText());
        assert.ok(text.includes(normalize(copy.detail)),text);
        await button('Back to answer').tap();
      }
    }
    await watchLayout();
    await button('Back').tap();
    await action.waitFor();
    await settle();
    await stableAt(b.y);
    assert.equal(page.url(),url);
    assert.equal(await action.getAttribute('aria-label'),check.action);
    const unchangedGrade = async () => {
      const after = await read();
      const notebook = JSON.parse(after.storage[SECOND_LOOK_KEY] || 'null');
      delete after.storage[SECOND_LOOK_KEY];
      assert.deepEqual(after,before,'only ungraded Second look evidence may change');
      return notebook;
    };
    if (deep.has(key)) {
      const guided = await unchangedGrade();
      assert.equal(guided.v,2);
      assert.equal(guided.closed[key],undefined,'assisted work cannot independently close a review');
      const saved = guided.attempts[key].items[check.id];
      assert.equal(saved.stage,width === 320 ? 'assisted' : 'revealed');
      await open();
      await role('heading',width === 320 ? 'Correct on retry' : 'Answer shown').waitFor();
      assert.equal(await choices.count(),0,'the known answer is restored, not presented again as independent');
      if (variant) {
        await button('Try new question').tap();
        await page.getByText('Follow-up',{exact:true}).and(active).waitFor();
        await visit(choices.nth(variant.correct));
        assert.equal(await button('Why?').count(),0);
        await choices.nth(variant.correct).tap();
        await button('Check').tap();
        await role('heading','Second look complete').waitFor();
        await button('Back to results').tap();
      } else {
        await button('Done for now').tap();
      }
      await role('heading','Your breakdown').waitFor();
      assert.equal(page.url(),url);
      const after = await unchangedGrade();
      if (variant) {
        assert.equal(after.closed[key],run.at);
        assert.equal(after.attempts[key].items[variant.id].stage,'correct');
      } else {
        assert.equal(after.closed[key],undefined,'putting a question away is not an independent success');
        assert.equal(after.reviewed[key],run.at);
      }
    } else assert.deepEqual(await read(),before,'looking at a guided question does not write an answer');
    assert.deepEqual(errors,[]);
    console.log('PASS',width,key,check.id,deep.has(key) ? 'retry' : 'return');
  } catch (error) {
    console.error(width,key,check.id,page.url(),normalize(await page.locator('body').innerText()).slice(0,460),errors);
    throw error;
  } finally { await page.context().close(); }
}
(async () => {
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM || undefined});
  try {
    for (const [w,h] of [[320,568],[390,844]]) {
      if ((w === 390 && process.argv.includes('--small')) || (w === 320 && process.argv.includes('--large'))) continue;
      for (const key of targets) await test(browser,w,h,key);
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
