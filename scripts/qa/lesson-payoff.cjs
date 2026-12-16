// Real lesson checkpoints, not standalone component renders. Run against a
// local export: node scripts/qa/lesson-payoff.cjs http://127.0.0.1:8422
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { lessons } = require('../../src/content/lessons.ts');
const { lessonRecall } = require('../../src/content/recall.ts');
const { questionIds } = require('../../src/content/types.ts');
const { itemsOf, startState } = require('../../src/session/logic.ts');
const { readyRefs } = require('../../src/session/progress.ts');
const { pairedNumericChecks, isSelfMarked } = require('../../src/session/self-marking.ts');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8422');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(origin.hostname), 'Use a disposable local browser.');
const base = origin.pathname.replace(/\/$/, '');
const route = path => new URL(base + path, origin);
const normalize = text => text.replace(/\s+/g,' ').trim();

// Include real multipart mark weights, independently of the stamp denominator.
function checkpoint(lesson, mixed) {
  const finals = lesson.skillCheck.flatMap(s => s.kind === 'examCard'
    ? s.parts.map(part => [s.id + '.' + part.id, part.marks])
    : [[s.id, pairedNumericChecks.has(lesson.id + '/' + s.id) ? 2 : 1]]);
  const outcomes = Object.fromEntries(lesson.story.flatMap(questionIds).map(id => [id, 'independent']));
  const marks = {};
  let earned = 0, available = 0;
  for (const [index, [id, n]] of finals.entries()) {
    const miss = mixed && (index === 0 || (lesson.id === 'velocity-graph' && index === 1));
    outcomes[id] = miss ? 'revealed' : 'independent';
    marks[id] = [miss ? 0 : n, n];
    earned += marks[id][0];
    available += n;
  }
  const state = { ...startState, index: itemsOf(lesson).length - 1, activeMs: 182000, outcomes, marks };
  return {
    score: 'Final questions · ' + earned + '/' + available + ' marks',
    breakdownScore: earned + '/' + available + ' marks in the final check',
    rubric: finals.some(([id]) => isSelfMarked(lesson, id)),
    draft: { v: 2, lessonId: lesson.id, revision: lesson.progressRevision, state, updatedAt: 12345 },
  };
}

async function test(browser, index, width, height) {
  const id = readyRefs[index].r.id;
  const lesson = lessons[id];
  const { draft, score, breakdownScore, rubric } = checkpoint(lesson, width === 320);
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true,
    reducedMotion: width === 320 ? 'reduce' : 'no-preference', colorScheme: width === 320 ? 'dark' : 'light' });
  const page = await context.newPage();
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', e => { if (e.type() === 'error') errors.push(e.text()); });
  const button = name => page.getByRole('button', { name, exact: true });
  const settle = () => page.evaluate(() => document.fonts.ready.then(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve))))));
  const read = () => page.evaluate(id => JSON.parse(localStorage.getItem('runs/v1/' + id)), id);
  const result = page.getByTestId('lesson-complete');
  const next = page.getByTestId('lesson-complete-next');
  try {
    await page.addInitScript(seed => {
      if (sessionStorage.seeded) return;
      sessionStorage.seeded = '1';
      localStorage.setItem('prefs/v1', JSON.stringify({ mode:'system', sound:false, haptics:false }));
      localStorage.setItem('progress/v2/' + seed.lessonId, JSON.stringify(seed));
    }, draft);
    await page.goto(route('/lesson/' + id + '?from=home').href, { waitUntil: 'domcontentloaded' });
    await page.locator('[data-testid^="lesson-step-"]').first().waitFor();
    await settle();
    for (let n = 0; n < 8 && !await result.isVisible(); n++) {
      const field = page.getByRole('button', { name:/skip|^continue$|finish|^next part$|^next$/i })
        .filter({ visible:true }).first();
      await field.waitFor();
      const last = !/next part/i.test(await field.getAttribute('aria-label') || await field.innerText());
      // An accidental second touch must not go straight through to the next lesson.
      const stress = width === 320 && ['one-clock', 'terminal-velocity', 'velocity-graph', 'f-ma', 'collisions'].includes(id) && last;
      const box = stress ? await field.boundingBox() : null;
      await field.tap();
      if (box) {
        await page.waitForTimeout(100);
        await page.touchscreen.tap(box.x + box.width/2, box.y + box.height/2);
        await page.waitForTimeout(300);
      }
      if (last) await result.waitFor({ timeout:1100 }).catch(() => {});
      await settle();
    }
    await result.waitFor();
    await settle();
    const payoff = lessonRecall(lesson);
    const text = normalize(await result.innerText());
    for (const expected of [lesson.title, 'Lesson complete', payoff.lead, payoff.evidence, score]) {
      assert.ok(text.includes(normalize(expected)), [width, id, expected, text].join(' '));
    }
    assert.equal(text.includes('Includes self-assessment.'), rubric);
    if (width === 320 && id === 'velocity-graph') {
      assert.ok(text.includes('With some help') && text.includes('4/6 marks'));
    }
    assert.deepEqual(await page.getByTestId('lesson-complete-reading').evaluate(el =>
      [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight]), [0, 0]);
    await page.waitForFunction(() => Array.from(document.querySelectorAll('[data-testid="lesson-complete-next"]'))
      .some(el => !el.closest('[inert]') && el.getAttribute('aria-disabled') !== 'true'));
    const repeat = button('Play again').or(page.getByTestId('lesson-complete-second-look'));
    for (const control of [button('View results'), repeat, next]) {
      const b = await control.boundingBox();
      assert.ok(b && b.width >= 44 && b.height >= 44 && b.x >= 0 && b.y >= 0
        && b.x + b.width <= width + 1 && b.y + b.height <= height + 1);
    }
    const runs = await read();
    assert.equal(runs.length, 1);
    assert.deepEqual(runs[0].marks, draft.state.marks);
    assert.deepEqual(runs[0].outcomes, draft.state.outcomes);

    if (width === 390) {
      await button('View results').tap();
      await page.getByRole('heading', { name:'Your breakdown', exact:true }).waitFor();
      await page.getByText(breakdownScore, { exact:true }).waitFor();
      await button('Close breakdown').tap();
      await result.waitFor();
      await settle();
      assert.equal(normalize(await result.innerText()), text);
    }
    const following = readyRefs[index + 1]?.r.id;
    if (id === 'average-speed' && width === 390) {
      // The old receipt must not erase a newer draft started in another tab.
      const other = await context.newPage();
      await other.goto(route('/lesson/average-speed').href);
      await other.getByRole('button',{name:'Cart B',exact:true}).tap();
      await other.getByRole('button',{name:'Show result',exact:true}).tap();
      await other.getByText('Cart A arrives first', { exact:true }).waitFor();
      await other.getByRole('button',{name:'Continue',exact:true}).tap();
      await other.getByTestId('lesson-step-average-speed-whole-distance').waitFor();
      await other.waitForFunction(() => JSON.parse(localStorage.getItem('progress/v2/average-speed'))?.state.index === 1);
      await page.bringToFront();
      await button('Play again').tap();
      await page.getByTestId('lesson-step-average-speed-whole-distance').waitFor();
      assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('progress/v2/average-speed'))?.state.index), 1);
    } else {
      await next.tap();
      if (id === 'motion-workout' || !following) await page.waitForURL(/\/learn(\?|$)/);
      else await page.locator('[data-testid^="lesson-step-' + following + '-"]').first().waitFor();
    }
    assert.deepEqual(await read(), runs);
    assert.deepEqual(errors, []);
    console.log('PASS', width, id, score);
  } catch (e) {
    console.error(width, id, normalize(await page.locator('body').innerText()).slice(0,480), errors);
    throw e;
  } finally { await context.close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined });
  const selection = process.env.QA_LESSONS?.split(',');
  const indices = readyRefs.map(({ r }, i) => selection && !selection.includes(r.id) ? -1 : i).filter(i => i >= 0);
  assert.ok(indices.length && (!selection || indices.length === selection.length), 'QA_LESSONS uses actual lesson IDs');
  try {
    for (const [width, height] of [[390,844],[320,568]]) {
      for (const i of indices) await test(browser, i, width, height);
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
