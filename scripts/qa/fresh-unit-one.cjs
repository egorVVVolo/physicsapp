// Use a local Expo export and a disposable profile; the lessons are finished,
// but every Practice decision, answer, retry and grade goes through the real UI.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { course } = require('../../src/content/course.ts');
const { physicsReadout } = require('../../src/practice/fresh-physics.ts');
const { FRESH_KEY } = require('../../src/practice/fresh-state.ts');
const { freshItem, freshSkillTitle } = require('../../src/practice/fresh-bank.ts');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8098');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));
const finished = course.levels.flatMap(section => section.lessons.filter(it => it.ready).map(it => it.id));

async function run(browser, width, height) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true,
    colorScheme: width === 320 ? 'dark' : 'light', reducedMotion: width === 320 ? 'reduce' : 'no-preference' });
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const role = (role, name) => page.getByRole(role, { name, exact: typeof name === 'string' })
    .and(page.locator(':not([inert], [inert] *)'));
  const btn = name => role('button', name);
  const settle = () => page.evaluate(() => document.fonts.ready.then(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))));
  await page.addInitScript(ids => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('finished/v1', JSON.stringify(ids));
    localStorage.setItem('course/v1', 'mechanics-materials');
    localStorage.setItem('prefs/v1', JSON.stringify({ mode: 'system', sound: false, haptics: false }));
  }, finished);
  const read = key => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
  const state = () => read(FRESH_KEY);
  const here = page.locator(':not([inert], [inert] *)');
  const sections = course.levels.filter(section => section.id !== 'motion');
  const sectionButton = section => btn(new RegExp('^' + section.title + '\\.'));
  const chooser = btn(/^Choose (a|another) topic$/);
  let progress = 'start', shots = 0;
  async function inspect(name, hub = false) {
    progress = name;
    await settle();
    const flags = await page.evaluate(async hub => {
      const flags = [];
      const active = s => [...document.querySelectorAll(s)].filter(el => el.clientHeight && !el.closest('[inert]'));
      if (document.documentElement.scrollWidth > innerWidth + 1 || document.documentElement.scrollHeight > innerHeight + 1) flags.push('viewport scroll');
      if (active('[data-testid=phone-page-fallback]').length) flags.push('scroll fallback');
      for (const body of active('[data-testid=phone-page-body]')) {
        if (body.scrollHeight > body.clientHeight + 2 || body.scrollWidth > body.clientWidth + 2) flags.push('question overflow');
      }
      // A new layout after Check is valid. Its visible content should
      // settle, not keep jumping as the page or evidence layer is measured.
      if (!hub) {
        const first = active('[data-testid=phone-page-block]')[0];
        if (first) {
          const ys = [first.getBoundingClientRect().top];
          for (let n = 0; n < 4; n++) {
            await new Promise(resolve => requestAnimationFrame(resolve));
            if (first.isConnected) ys.push(first.getBoundingClientRect().top);
          }
          const steps = ys.slice(1).map((y, i) => y - ys[i]).filter(d => Math.abs(d) > 2);
          if (steps.some(d => d * steps[0] < 0)) flags.push(['vertical oscillation', ys]);
        }
      }
      if (hub) {
        const bottom = active('[role=tablist]')[0].getBoundingClientRect().top;
        for (const el of active('[role=button]')) {
          const box = el.getBoundingClientRect();
          let scroll = 0;
          for (let p = el; p; p = p.parentElement) {
            if (/auto|scroll/.test(getComputedStyle(p).overflowY)) scroll = Math.max(scroll, p.scrollHeight - p.clientHeight);
          }
          if (scroll > 1 || box.width < 44 || box.height < 44 || box.x < -1 || box.right > innerWidth + 1 || box.y < -1 || box.bottom > bottom + 1)
            flags.push([el.innerText, box.toJSON(), scroll]);
        }
      }
      return flags;
    }, hub);
    shots++;
    if (process.env.FRESH_SHOTS) {
      await page.screenshot({path: require('node:path').join(process.env.FRESH_SHOTS, width + '-' + name + '.png')});
    }
    assert.deepEqual(flags, [], width + ' ' + name + ': ' + JSON.stringify(flags));
  }
  async function onPart(node, action) {
    const next = btn('Next part').or(btn('View next part')), prev = btn('Previous part');
    let back = false;
    const end = Date.now() + 7500;
    while (Date.now() < end) {
      await settle();
      let target;
      if (await node.isVisible()) {
        if (!action) return;
        target = node;
      } else if (!back && await next.isVisible() && await next.isEnabled()) target = next;
      else if (await prev.isVisible() && await prev.isEnabled()) target = prev;
      else { back = false; continue; }

      // An illustration can settle onto another page. Retry only the
      // actionability check, never a tap that may already have taken effect.
      try { await target.tap({ trial: true, timeout: 500 }); }
      catch (e) {
        if (e.name !== 'TimeoutError') throw e;
        continue;
      }
      if (target === node) return action(node);
      back = target === prev;
      await target.tap();
    }
    throw Error('Not reachable: ' + node);
  }
  const tap = node => onPart(node, el => el.tap());
  const press = name => tap(btn(name));
  async function focus(node) {
    await node.waitFor(); await settle();
    assert.ok(await node.evaluate(el => document.activeElement === el), 'Lost keyboard focus: ' + await node.innerText());
  }
  async function enterPractice() {
    await page.goto(origin.href);
    await role('tab', 'Practice').tap();
    await chooser.press('Enter');
    await btn('Back').waitFor();
    await inspect('sections', true);
    for (const section of course.levels) {
      assert.ok(await sectionButton(section).isVisible(), 'Missing practice section: ' + section.title);
    }
    await focus(sectionButton(course.levels[0]));
    const last = sections.at(-1), materials = sectionButton(last);
    await materials.press('Enter');
    await role('heading', last.title).waitFor();
    await inspect('materials', true);
    assert.equal(await btn('Next page').count(), 0, 'All four topics should be visible on a phone');
    if (width === 320) {
      // Split screen needs paging. Preserve the active row on the return to portrait.
      await page.setViewportSize({ width, height: 440 });
      await btn('Next page').press('Enter');
      await inspect('materials-end', true);
      await page.setViewportSize({ width, height });
      await btn('Next page').waitFor({ state: 'detached' });
      await btn('Back').press('Enter');
      await focus(materials);
      await materials.press('Enter');
      await role('heading', last.title).waitFor();
    }
    await page.keyboard.press('Escape');
    await focus(materials);
    const motion = sectionButton(course.levels[0]);
    await motion.press('Enter');
    await role('heading', 'Motion').waitFor();
    await inspect('motion', true);
    assert.equal(await page.locator('[data-testid^="pick-"]').and(here).count(), 5);
    await page.keyboard.press('Escape');
    await focus(motion);
    await page.keyboard.press('Escape');
    await focus(chooser);
  }
  async function start(section, id, first) {
    await chooser.tap();
    await sectionButton(section).tap();
    await role('heading', section.title).waitFor();
    const pick = page.getByTestId('pick-' + id).and(here);
    await settle();
    if (!await pick.isVisible()) await btn('Next page').tap();
    await pick.locator('svg').first().waitFor();
    await inspect('pick-' + id, true);
    const row = page.getByRole('button').filter({ has: pick });
    await row.tap();
    await role('heading', freshSkillTitle(id)).waitFor();
    await page.getByTestId('practice-art-' + id).locator('svg').first().waitFor();
    await inspect('ready-' + id, true);
    const art = await page.getByTestId('practice-art-' + id).boundingBox();
    assert.ok(art.height >= 58, id + ' squeezed the artwork to ' + art.height + 'px');
    if (first) {
      await chooser.tap();
      assert.match(await sectionButton(section).innerText(), /Selected/);
      await sectionButton(section).tap();
      assert.match(await row.innerText(), /Selected/);
      await btn('Back').tap(); await sectionButton(section).waitFor(); await btn('Back').tap();
    }
    await btn('Start 3 new questions').tap();
    await page.waitForURL(url => url.searchParams.has('sessionId'));
    await btn('Finish now').waitFor();
    const { active } = await state();
    assert.equal(active.skillId, id);
    assert.equal(active.itemIds.length, 3);
    return active;
  }
  async function answer(item, good) {
    const { screen } = item;
    if (screen.kind === 'choice') {
      const option = screen.options.find(o => !!o.correct === good);
      await tap(role('radio', option.label));
    } else {
      const { unit, value } = screen.answer;
      const number = good ? value : screen.missCues?.[0]?.value ?? value + 100;
      await onPart(role('textbox', 'Value and unit'), el => el.fill(number + ' ' + unit));
    }
    await press('Check');
    await role('heading', good ? 'Correct' : 'Not quite').waitFor();
    await inspect(item.id + (good ? '-right' : '-wrong'));
    const { active } = await state(), attempt = active.attempts[active.index];
    assert.equal(attempt.itemId, item.id);
    assert.equal(attempt.correct, good);
    assert.ok(attempt.checked);
  }
  async function checkFigure(item, reveal) {
    if (!item.visual) return;
    const figure = page.getByTestId('fresh-physics-' + item.visual.kind).and(here);
    await onPart(figure);
    const { description } = physicsReadout(item.visual, reveal);
    const { evidence } = physicsReadout(item.visual, true);
    assert.equal(await figure.getAttribute('aria-label'), description, item.id + ' spoken evidence');
    if (evidence) assert.equal((await figure.textContent()).includes(evidence), reveal, item.id + ' drawn evidence');
  }
  async function why(item) {
    await press('Why?');
    await btn('Back to answer').waitFor();
    await inspect(item.id + '-why');
    await checkFigure(item, true);
    await press('Back to answer');
  }
  async function solve(active, reload) {
    const compact = width === 320;
    const expected = compact ? ['corrected', 'revealed', 'corrected'] : ['independent', 'assisted', 'independent'];
    for (const [i, id] of active.itemIds.entries()) {
      const item = freshItem(id);
      assert.equal(item.skillId, active.skillId);
      await inspect(id + '-question');
      if (compact) {
        await answer(item, false);
        await checkFigure(item, false);
        if (i === 1) await why(item);
        await press('Try again');
        await checkFigure(item, false);
        await onPart(btn('Check'));
        assert.ok(await btn('Check').isDisabled(), 'A retry must require a different answer');
        if (reload && i === 0) {
          const before = await state();
          await page.reload();
          await onPart(btn('Check'));
          assert.ok(await btn('Check').isDisabled());
          assert.deepEqual(await state(), before, 'Reload must not mark a retry');
        }
      } else if (i === 1) {
        await press('Hint');
        await inspect(id + '-hint');
      }
      await answer(item, true);
      if (!compact || i !== 1) await why(item);
      await press(i < 2 ? 'Next question' : 'See result');
    }
    await onPart(role('heading', (compact ? '0' : '2') + ' of 3 on your own'));
    await inspect('receipt-' + active.skillId);
    const receipt = await state();
    assert.equal(receipt.active, null);
    const result = receipt.history[0];
    assert.equal(result.sessionId, active.sessionId);
    assert.deepEqual(result.attempts.map(a => a.outcome), expected);
    assert.ok(result.attempts.every(a => a.checks === (compact ? 2 : 1)));
    await tap(page.getByTestId('fresh-result-1').and(here));
    await press('Back to results');
    assert.deepEqual(await state(), receipt, 'Review is read-only');
    await press('Done');
    await chooser.waitFor();
  }
  try {
    await enterPractice();
    let sets = 0;
    for (const section of sections) {
      for (const [index, lesson] of section.lessons.entries()) {
        const active = await start(section, lesson.id, !index);
        await solve(active, !sets);
        sets++;
      }
      console.log('PASS', width, section.id, sets, 'sets so far');
      await chooser.tap();
      await btn('Back').waitFor();
      assert.equal(await sectionButton(section).count(), 0, 'No empty section');
      await btn('Back').tap();
    }
    await chooser.tap();
    await role('heading', 'Choose a topic').waitFor();
    await inspect('motion-only', true);
    const receipt = await state();
    assert.equal(sets, 18);
    assert.equal(receipt.history.length, sets);
    assert.equal(new Set(receipt.seenFamilyIds).size, sets * 3);
    assert.deepEqual(await read('finished/v1'), finished);
    assert.deepEqual(errors, []);
    console.log({ width, height, sets, uniqueFamilies: receipt.seenFamilyIds.length, inspected: shots });
  } catch (e) {
    console.error(width, progress, page.url(), await page.locator('body').innerText().catch(() => ''), errors);
    throw e;
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
  try {
    const results = await Promise.allSettled([run(browser, 320, 568), run(browser, 390, 844)]);
    const errors = results.filter(r => r.status === 'rejected').map(r => r.reason);
    if (errors.length) throw new AggregateError(errors, 'Fresh Practice failed');
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
