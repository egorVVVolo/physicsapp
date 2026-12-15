// Disposable browser profiles on a local Expo export. Resume at the last lesson
// question, then let the actual lesson, Me and Practice write every receipt.
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { lessons } = require('../../src/content/lessons.ts');
const { questionIds } = require('../../src/content/types.ts');
const { itemsOf, startState } = require('../../src/session/logic.ts');
const { FRESH_KEY } = require('../../src/practice/fresh-state.ts');
const { FRESH_COURSE_ID, freshItem, freshSkillTitle } = require('../../src/practice/fresh-bank.ts');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8098');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(origin.hostname));

const fixtures = [
  { id: 'distance-direction', skill: 'displacement', miss: 'vector-pair', pick: 'Distance: vector. Displacement: scalar.',
    prior: ['average-speed'], cue: /needs a direction/, score: '2/3 marks' },
  { id: 'position-graph', skill: 'position-slope', miss: 'turn-or-cross', pick: 'Graph A',
    prior: ['average-speed','distance-direction'], cue: /sign of the slope/, score: '3/4 marks' },
];

async function run(browser, fixture, width, height) {
  const { id, skill, miss, pick, prior, cue, score } = fixture;
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true,
    colorScheme: width === 320 ? 'dark' : 'light', reducedMotion: width === 320 ? 'reduce' : 'no-preference' });
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const role = (role, name) => page.getByRole(role, { name, exact: typeof name === 'string' })
    .and(page.locator(':not([inert], [inert] *)'));
  const btn = name => role('button', name);
  const read = key => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
  const fresh = () => read(FRESH_KEY);
  const settle = () => page.evaluate(() => document.fonts.ready.then(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))));
  async function onPart(node, action = el => el.waitFor({ timeout: 500 })) {
    const deadline = Date.now() + 7500;
    const previous = btn('Previous part');
    const next = btn('Next part').or(btn('View next part'));
    let backwards = false;
    while (Date.now() < deadline) {
      await settle();
      if (await node.isVisible()) {
        try {
          // A just-mounted answer is briefly visible before the frame fits its
          // pages. Retry the search if it moves while Playwright waits to tap.
          return await action(node, { timeout: 500 });
        } catch (error) {
          if (error.name !== 'TimeoutError') throw error;
          continue;
        }
      }
      if (!backwards && await next.isVisible() && await next.isEnabled()) {
        await next.tap({ timeout: 500 }).catch(error => {
          if (error.name !== 'TimeoutError') throw error;
        });
      } else if (await previous.isVisible() && await previous.isEnabled()) {
        backwards = true;
        await previous.tap({ timeout: 500 }).catch(error => {
          if (error.name !== 'TimeoutError') throw error;
        });
      } else if (backwards) {
        backwards = false;
      } else {
        await page.waitForTimeout(40);
      }
    }
    throw new Error('Not reachable in the visible frame: ' + node);
  }
  const tap = node => onPart(node, async (el, options) => {
    // The short timeout is for finding a stable target, not for finishing a
    // navigation. Once a touch is sent, never replay it on the new page.
    await el.tap({ ...options, trial: true });
    try { await el.tap(); }
    catch (error) { throw new Error('Tap failed after the target settled: ' + el, { cause: error }); }
  });
  const press = name => tap(btn(name));
  async function inspect(name) {
    await settle();
    const spill = await page.evaluate(() => Array.from(document.querySelectorAll('[data-testid=phone-page-body],[data-testid=me-results]'))
      .filter(el => el.clientHeight > 0 && !el.closest('[inert]') && el.scrollHeight > el.clientHeight + 2)
      .map(el => [el.getAttribute('data-testid'), el.scrollHeight, el.clientHeight]));
    assert.deepEqual(spill, [], name);
    if (process.env.FRESH_SHOTS) {
      await page.waitForTimeout(280);
      await page.screenshot({path: path.join(process.env.FRESH_SHOTS, width + '-' + skill + '-' + name + '.png')});
    }
  }
  const lesson = lessons[id];
  const subject = freshSkillTitle(skill);
  const call = btn(/^Try 3 new questions$|^Practise (displacement|position graphs)$/);
  const link = (lessonId, skillId = skill) => new URL('/practice/fresh?' + new URLSearchParams({
    from: 'me', courseId: FRESH_COURSE_ID, lessonId, skillId, count: '3',
  }), origin).href;
  async function answer(item, reload = false) {
    const { screen } = item;
    if (screen.kind === 'choice') {
      const radio = role('radio', screen.options.find(o => o.correct).label);
      await tap(radio);
    } else {
      const input = role('textbox', 'Value and unit');
      const value = screen.answer.value + ' ' + screen.answer.unit;
      await onPart(input, (el, options) => el.fill(value, options));
      if (reload) {
        await page.waitForFunction(({ key, value }) => {
          const s = JSON.parse(localStorage.getItem(key)).active;
          return s.attempts[s.index].draft.value === value;
        }, { key: FRESH_KEY, value });
        const before = await fresh();
        await page.reload();
        assert.equal(await onPart(input, (el, options) => el.inputValue(options)), value);
        assert.deepEqual(await fresh(), before, 'restoring a draft costs no checks or families');
      }
    }
    await press('Check');
    await role('heading', 'Correct').waitFor();
  }
  async function solveSet(reload, previous) {
    await page.waitForURL(url => url.searchParams.has('sessionId') && url.searchParams.get('sessionId') !== previous);
    await btn('Finish now').waitFor();
    const { active } = await fresh();
    assert.equal(active.skillId, skill);
    assert.equal(active.itemIds.length, 3);
    for (const [i, itemId] of active.itemIds.entries()) {
      const item = freshItem(itemId);
      assert.equal(item.skillId, skill);
      await answer(item, reload && item.screen.kind === 'response');
      if (item.screen.kind === 'response') reload = false;
      await press(i < 2 ? 'Next question' : 'See result');
    }
    await onPart(role('heading', '3 of 3 on your own'));
    const state = await fresh();
    assert.equal(state.active, null);
    assert.equal(state.history[0].sessionId, active.sessionId);
    return state.history[0];
  }
  try {
    const steps = itemsOf(lesson);
    const index = steps.findIndex(i => i.kind === 'screen' && i.screen.id === miss);
    assert.ok(index > 0);
    const outcomes = Object.fromEntries(steps.slice(0, index).flatMap(i =>
      i.kind === 'screen' ? questionIds(i.screen).map(q => [q, 'independent']) : []));
    const marks = Object.fromEntries(lesson.skillCheck.flatMap(questionIds).filter(q => q !== miss)
      .map(q => [q, q === 'sled-tangent' ? [2,2] : [1,1]]));
    const resume = { v: 2, lessonId: id, revision: lesson.progressRevision,
      state: { ...startState, index, outcomes, marks, activeMs: 180000 }, updatedAt: Date.now() };
    await page.addInitScript(({prior, resume}) => {
      if (sessionStorage.seeded) return;
      sessionStorage.seeded = '1';
      localStorage.setItem('prefs/v1', JSON.stringify({mode: 'system', sound: false, haptics: false}));
      localStorage.setItem('course/v1', 'mechanics-materials');
      localStorage.setItem('finished/v1', JSON.stringify(prior));
      localStorage.setItem('progress/v2/' + resume.lessonId, JSON.stringify(resume));
    }, { prior, resume });
    await page.goto(link(id));
    await role('heading', 'No new questions for this skill.').waitFor();
    assert.equal(await fresh(), null, 'unfinished lesson never starts a fresh set');
    await page.goto(origin.href);
    await btn('Skip the opening animation').waitFor({ state: 'hidden', timeout: 12000 });
    await press('Continue');
    await page.waitForURL(new RegExp('/lesson/' + id));
    await btn('Close the lesson').waitFor();
    await tap(role('radio', pick));
    await press('Check');
    await press('Continue');
    await press('Skip challenge');
    await role('heading', 'Lesson complete').waitFor();
    const lessonRun = await read('runs/v1/' + id);
    assert.equal(lessonRun.at(-1).outcomes[miss], 'revealed');
    assert.deepEqual(lessonRun.at(-1).marks[miss], [0,1]);
    const memory = await read('memory/v1');
    await press('View results');
    await press('Back to the map');
    // Leave the chooser open in a background tab. It must not cover an
    // active set started from Me when we come back to Practice.
    await role('tab', 'Practice').tap();
    await press('Choose a topic');
    await role('heading', 'Choose a topic').waitFor();
    await role('tab', 'Me').tap();
    await page.getByTestId('me-topic-label-motion').tap();
    await call.waitFor();
    await inspect('summary');
    const showDetail = async () => {
      const detail = page.getByTestId('me-result-' + id);
      await role('heading', 'Lesson results').waitFor();
      if (!await detail.isVisible()) await press(/Show all 10 lessons/);
      await detail.tap();
    };
    await showDetail();
    await call.waitFor();
    await page.getByText(cue).waitFor();
    const currentMark = page.getByText(new RegExp('Final questions: ' + score));
    await currentMark.waitFor();
    await inspect('detail');
    await call.tap();
    await page.waitForURL(/sessionId=/);
    const started = (await fresh()).active;
    assert.equal(started.lessonId, id);
    assert.equal(started.skillId, skill);
    assert.equal(new URL(page.url()).searchParams.get('from'), 'me');
    await press('Back');
    await currentMark.waitFor();
    assert.equal(await call.count(), 0, 'a draft blocks a second offer');
    await role('tab', 'Practice').tap();
    await press('Continue practice');
    const first = await solveSet(width === 320);
    assert.equal(first.sessionId, started.sessionId);
    if (width === 320) {
      await press('Done');
      await role('tab', 'Me').tap();
      // Reloading the draft starts a new navigation stack.
      await page.getByTestId('me-topic-label-motion').tap();
      await showDetail();
      await currentMark.waitFor();
      await settle();
      assert.equal(await call.count(), 0);
      assert.equal(await page.getByText(cue).count(), 0, 'independent transfer clears the exact suggestion');
      await role('tab', 'Practice').tap();
      await press('Choose a topic');
      await press(new RegExp('^' + subject));
      await press('Start 3 new questions');
    } else {
      await press('Try 3 more questions');
    }
    const second = await solveSet(false, first.sessionId);
    assert.equal(new Set([...first.familyIds, ...second.familyIds]).size, 6);
    const receipt = await fresh();
    assert.equal(receipt.history.length, 2);
    await press('Review the formula card');
    await page.waitForURL(url => url.pathname === '/notebook' && url.searchParams.get('card') === id);
    await press(lesson.card.formula + '. ' + lesson.title);
    await btn('Replay ' + lesson.title).waitFor();
    await press('Back');
    await press('Done');
    await press('Review past work');
    await press(/^Practice results/);
    await tap(btn(new RegExp('^' + subject + '\\. 3 of 3 on your own')).first());
    await page.waitForURL(new RegExp('resultId=' + second.sessionId));
    await press(new RegExp('^' + freshItem(second.itemIds[0]).title));
    await press('Back to results');
    await press('Done');
    await role('heading', 'Practice results').waitFor();
    await page.goto(link(id));
    await role('heading', 'No new questions for this skill.').waitFor();
    await page.goto(link('average-speed'));
    await role('heading', 'This practice link is not valid.').waitFor();
    assert.deepEqual(await fresh(), receipt, 'read-only history, stale and mismatched links leave the store intact');
    assert.deepEqual(await read('runs/v1/' + id), lessonRun, 'practice cannot rewrite the original grade');
    assert.deepEqual(await read('memory/v1'), memory);
    assert.deepEqual(errors, []);
    console.log('PASS', width, skill, 'lesson miss → Me → draft → 6 families → formula card → history; stale links rejected');
  } catch (e) {
    console.error(width, id, page.url(), await page.locator('body').innerText(), errors);
    throw e;
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
  try {
    for (const [width, height] of [[320,568],[390,844]]) {
      for (const fixture of fixtures) await run(browser, fixture, width, height);
    }
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
