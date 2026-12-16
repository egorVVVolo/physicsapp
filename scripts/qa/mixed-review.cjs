// Local Expo export; every attempt goes through Home → Practice on a disposable phone profile.
// PLAYWRIGHT_CHROMIUM and PLAYWRIGHT_MODULE can point to an existing browser and Playwright install.
const assert = require('node:assert/strict');
const { join } = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { course } = require('../../src/content/course.ts');
const { mixedCases } = require('../../src/content/mixed/index.ts');
const { FRESH_KEY } = require('../../src/practice/fresh-state.ts');
const { MIXED_KEY: key } = require('../../src/practice/mixed-storage.ts');

const origin = new URL(process.argv[2] || 'http://127.0.0.1:8263');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));
const shots = process.env.MIXED_SHOTS;
const lessons = course.levels.flatMap(s => s.lessons.filter(t => t.ready));
const ready = lessons.map(t => t.id);
// Three different areas per profile, ending with two real pairs. No injected mix state.
const stride = Math.ceil(ready.length / 3);
const cohorts = ready.slice(0, stride).map((_, i) => ready.filter((id, j) => j % stride === i));

async function run(browser, width, height) {
  const narrow = width === 320;
  const seen = new Set(), problems = [], errors = [];
  let frames = 0, checks = 0, illustrations = 0, stage = 'starting';
  async function profile(ids, test, badSave) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true,
      colorScheme: narrow ? 'dark' : 'light', reducedMotion: narrow ? 'reduce' : 'no-preference' });
    page.setDefaultTimeout(7500);
    page.on('pageerror', err => errors.push(err.message));
    page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
    const here = page.locator(':not([inert], [inert] *)');
    const id = name => page.getByTestId(name).and(here);
    const role = (role, name) => page.getByRole(role, { name, exact: typeof name === 'string' }).and(here);
    const btn = name => role('button', name);
    const entry = id('mixed-review-entry');
    const read = k => page.evaluate(k => localStorage.getItem(k), k);
    const saved = () => read(key);
    const others = () => page.evaluate(k => Object.fromEntries(Object.entries(localStorage).filter(([id]) => id !== k)), key);
    const capture = name => shots && page.screenshot({path: join(shots, width + '-' + name + '.png')});
    const settle = () => page.evaluate(() => document.fonts.ready.then(() =>
      new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))));
    async function inspect(name, expanded = false) {
      stage = name;
      await settle();
      const flags = await page.evaluate(expanded => {
        const issues = new Set();
        const active = s => [...document.querySelectorAll(s)].filter(el => el.clientHeight > 1
          && el.checkVisibility({opacityProperty:true,visibilityProperty:true}) && !el.closest('[inert],[aria-hidden=true]'));
        if (document.documentElement.scrollWidth > innerWidth + 1 || document.documentElement.scrollHeight > innerHeight + 1)
          issues.add('viewport scroll');
        const bottom = active('[role=tablist]')[0]?.getBoundingClientRect().top ?? innerHeight;
        for (const el of active('[role=button],[role=radio]')) {
          const r = el.getBoundingClientRect();
          if (r.width < 44 || r.height < 44 || r.left < -1 || r.right > innerWidth + 1 ||
            (!expanded && (r.top < -1 || r.bottom > bottom + 1)))
            issues.add([el.innerText, Math.round(r.y), r.width, r.height].join(' '));
          if (!expanded) for (let p = el; p; p = p.parentElement) {
            if (/auto|scroll/.test(getComputedStyle(p).overflowY) && p.scrollHeight - p.clientHeight > 2)
              issues.add('scroll ' + (p.scrollHeight - p.clientHeight) + 'px');
          }
        }
        for (const el of active('[dir=auto]')) {
          if (el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + 2)
            issues.add('text overflow: ' + el.innerText);
        }
        return [...issues];
      }, expanded);
      frames++;
      if (flags.length) problems.push({ name, flags });
      if (shots) await capture(name);
    }

    try {
      await page.addInitScript(({ids, key, badSave}) => {
        if (sessionStorage.seeded) return;
        sessionStorage.seeded = 'yes';
        localStorage.setItem('finished/v1', JSON.stringify(ids));
        localStorage.setItem('streak/v1', JSON.stringify({days:['2026-02-01']}));
        localStorage.setItem('course/v1', 'mechanics-materials');
        localStorage.setItem('prefs/v1', JSON.stringify({ mode:'system', sound:false, haptics:false }));
        if (badSave) localStorage.setItem(key, badSave);
      }, {ids, key, badSave});
      await page.goto(origin.href);
      await role('tab', 'Practice').tap();
      await btn(/^Try 1 question$|^Start 3 new questions$|^Go to Learn$|^Mixed review/).first().waitFor();
      await test({ page, id, role, btn, entry, read, saved, others, inspect, settle });
    } catch (e) {
      console.error(width, ids, stage, page.url(), await page.locator('body').innerText().catch(() => ''), errors, problems.slice(0, 3));
      await capture('failure');
      throw e;
    } finally { await page.close(); }
  }

  for (const ids of [[], ['average-speed']]) {
    await profile(ids, async ({ entry, saved }) => {
      assert.equal(await entry.count(), 0, 'No mix before the second completed lesson');
      assert.equal(await saved(), null);
    });
  }

  // A transient read fault must really restart loading, even when the restart flag stays false.
  await profile(['average-speed', 'momentum'], async ({ page, id, btn, entry, saved }) => {
    await entry.waitFor();
    await page.evaluate(k => {
      const original = Storage.prototype.getItem;
      Storage.prototype.getItem = function(name) {
        if (name !== k) return original.call(this, name);
        Storage.prototype.getItem = original;
        throw new DOMException('Unavailable', 'InvalidStateError');
      };
    }, key);
    await entry.tap();
    await btn('Try again').waitFor();
    assert.equal(await saved(), null);
    await btn('Try again').tap();
    await id('mixed-question').waitFor();
    assert.ok(await saved());
  });

  // No Fresh questions are offered for either lesson. A damaged mix must not hide this route
  // or silently throw away evidence; require the explicit recovery and keep other stores intact.
  const damaged = '{bad-json';
  await profile(['another-seat', 'adding-vectors'], async ({ page, id, btn, entry, saved, others, inspect }) => {
    const baseline = await others();
    await entry.waitFor();
    assert.equal(await entry.count(), 1);
    assert.equal(await btn(/^Start 3 new questions/).count(), 0);
    const learn = btn(/^Go to Learn\b/);
    await learn.waitFor();
    assert.ok((await entry.boundingBox()).y < (await learn.boundingBox()).y,
      'Use Mixed review as the main action without a Fresh set');
    await inspect('no-fresh');
    await entry.tap();
    await btn('Start a clean mix').waitFor();
    assert.equal(await saved(), damaged);
    await inspect('recovery');
    await btn('Start a clean mix').tap();
    await id('mixed-question').waitFor();
    const before = await saved();
    assert.notEqual(before, damaged);
    // Fail exactly one write in this isolated test page. A failed pick cannot unlock Check.
    await page.evaluate(k => {
      const original = Storage.prototype.setItem;
      Storage.prototype.setItem = function(name, value) {
        if (name !== k) return original.call(this, name, value);
        Storage.prototype.setItem = original;
        throw new DOMException('Full', 'QuotaExceededError');
      };
    }, key);
    const pick = id('mixed-choice-0');
    await pick.tap();
    await page.getByText('Couldn’t save. Tap again.', {exact:true}).waitFor();
    await inspect('save-failed');
    assert.equal(await saved(), before);
    assert.ok(await btn('Check').isDisabled());
    await pick.tap();
    await pick.and(page.locator('[aria-checked=true]')).waitFor();
    assert.notEqual(await saved(), before);
    assert.deepEqual(await others(), baseline);
  }, damaged);

  for (const [group, ids] of cohorts.entries()) {
    await profile(ids, async ({ page, id, role, btn, entry, read, saved, others, inspect, settle }) => {
      const first = group === 0;
      const choice = i => id('mixed-choice-' + i);
      const check = btn('Check');
      const why = btn('Why?');
      const close = btn('Close mixed review');
      const results = id('mixed-results');
      const press = name => btn(name).tap();
      const stageId = (lesson, phase) => id('mixed-' + lesson + '-' + phase);
      const keyboard = !narrow && first;
      const text = s => s.replace(/\s+/g,' ').trim();
      const contains = async (target, copy) => assert.ok(text(await target.innerText()).includes(text(copy)), 'Missing: ' + copy);
      const reload = async target => {
        await settle();
        const before = await saved();
        assert.ok(before);
        await page.reload();
        await target.waitFor();
        await settle();
        assert.equal(await saved(), before, 'Reload must not add another answer');
      };

      await entry.waitFor();
      await inspect('practice-' + group);
      if (first) {
        // Leave a real Fresh session open. Mixed practice must never take its place.
        await press('Start 3 new questions');
        await btn('Finish now').waitFor();
        await press('Back');
        await btn('Continue practice').waitFor();
        assert.ok(JSON.parse(await read(FRESH_KEY)).active);
        await inspect('active-fresh');
      }
      const baseline = await others();
      if (keyboard) await entry.press('Enter'); else await entry.tap();
      await page.waitForURL(u => u.pathname === '/mixed-review');
      const offered = new Set(), outcomes = [];
      for (let n = 0; n < ids.length; n++) {
        const method = id(/^mixed-.+-method$/);
        await method.waitFor();
        const testId = await method.getAttribute('data-testid');
        const lesson = testId.slice('mixed-'.length, -'-method'.length);
        const itemCase = mixedCases.find(c => c.lessonId === lesson);
        assert.ok(itemCase && ids.includes(lesson) && !offered.has(lesson), 'Unexpected or repeated case ' + lesson);
        offered.add(lesson);
        seen.add(lesson);

        const outcome = {};
        outcomes.push(outcome);
        for (const phase of ['method', 'solve']) {
          const methodFirst = first && !n && phase === 'method';
          const solveFirst = first && !n && phase === 'solve';
          const here = stageId(lesson, phase), prefix = lesson + '-' + phase;
          const step = itemCase[phase];
          await here.waitFor();
          await check.waitFor();
          await inspect(prefix);
          await contains(id('mixed-scene'), itemCase.scene);
          const figure = id('mixed-art-' + lesson);
          if (narrow) assert.equal(await figure.count(), 0, 'Keep compact screens focused on the readings');
          else {
            await figure.locator('svg path, svg rect, svg circle, svg line').first().waitFor({ state: 'attached' });
            const box = await figure.locator('svg').first().boundingBox();
            assert.ok(box && box.width > 240 && box.height > 80 && box.y > 0 && box.y + box.height < height,
              prefix + ' figure ' + JSON.stringify(box));
            illustrations++;
          }
          await contains(here, step.question);
          for (const reading of itemCase.readings ?? []) await contains(here, reading);
          assert.equal(await role('radio').count(), 3);
          assert.ok(await check.isDisabled(), 'Pick before checking');
          assert.equal(await why.count(), 0, 'No solution before answering');
          for (const [index, option] of step.options.entries()) {
            await contains(choice(index), option.label);
            assert.equal(await choice(index).getAttribute('aria-checked'), 'false');
          }
          if (phase === 'method') {
            assert.equal(await page.getByText(itemCase.solve.question, {exact:true}).isVisible(), false);
            assert.equal(await role('heading', lessons.find(t => t.id === lesson).title).count(), 0, 'No topic cue');
          }
          if (methodFirst) {
            // Enlarged text uses explicit parts when needed; never let a locator auto-scroll to a hidden choice.
            const style = await page.addStyleTag({ content:
              '[data-testid="mixed-question"] [dir=auto] { font-size: 25px !important; line-height: 32px !important; }' });
            const hit = locator => locator.evaluate(el => {
              const {x,y,width,height} = el.getBoundingClientRect();
              return width >= 44 && height >= 44 && x >= 0 && y >= 0 && x+width <= innerWidth+1 && y+height <= innerHeight+1
                && el.contains(document.elementFromPoint(x+width/2,y+height/2));
            });
            let reachable = false;
            for (let part=0; part<5; part++) {
              await settle();
              await inspect(prefix + '-large-' + part);
              if (await choice(2).isVisible() && await hit(choice(2))) { reachable = true; break; }
              const question = id('mixed-part-question').and(page.locator(':not([aria-checked=true])'));
              const next = await question.isVisible() ? question : btn('Next part');
              assert.ok(await next.isVisible() && await hit(next), 'An explicit in-viewport part leads to the third choice');
              await next.tap();
            }
            assert.ok(reachable, 'Third choice is physically reachable with enlarged text');
            await style.evaluate(el => el.remove());
            await settle();
          }

          const wrong = (step.correct + 1) % 3;
          const miss = narrow && !(first && n === 2);
          const reveal = miss && (n + (phase === 'method' ? 0 : 1)) % 2 === 0;
          outcome[phase] = reveal ? 'Shown' : miss ? 'Corrected' : 'First try';
          const final = reveal ? (step.correct + 2) % 3 : step.correct;
          async function select(answer, persist) {
            const option = choice(answer);
            if (keyboard) await option.press('Space'); else await option.tap();
            await option.and(page.locator('[aria-checked=true]')).waitFor();
            if (persist) {
              await reload(option);
              assert.equal(await option.getAttribute('aria-checked'), 'true');
            }
            await check.and(page.locator(':not([aria-disabled=true])')).waitFor();
            if (keyboard) await check.press('Enter'); else await check.tap();
            checks++;
          }

          if (miss) {
            await select(wrong, methodFirst);
            await btn('Retry').waitFor();
            await inspect(prefix + '-miss');
            await contains(id('mixed-feedback'), step.options[wrong].cue);
            assert.equal(await why.count(), 0, 'First miss should leave a real retry');
            if (methodFirst) {
              const before = await saved();
              await close.tap();
              await entry.tap();
              await btn('Retry').waitFor();
              assert.equal(await saved(), before);
            }
            await press('Retry');
            await check.waitFor();
            if (solveFirst) await reload(check);
            assert.ok(await choice(wrong).isDisabled(), 'The same miss cannot be checked again');
            assert.ok(await check.isDisabled(), 'Retry requires a new answer');
          }
          await select(final, !narrow && methodFirst);
          await why.waitFor();
          await role('heading', reveal ? 'Answer shown' : miss ? 'Correct on retry' : 'Correct').waitFor();
          await contains(id('mixed-feedback'), step.options[step.correct].label);
          const next = phase === 'solve' && n === ids.length - 1 ? 'See results' : 'Continue';
          await btn(next).waitFor();
          await inspect(prefix + (reveal ? '-revealed' : '-right'));
          if (solveFirst) await reload(why);
          const stamped = await saved();
          await why.tap();
          await id('answer-explanation').waitFor();
          await contains(id('answer-explanation'), step.why);
          await inspect(prefix + '-why');
          await press('Back to question');
          await why.waitFor();
          assert.equal(await saved(), stamped, 'Reading Why? must not rescore an answer');
          await press(next);
        }
      }
      await results.waitFor();
      assert.deepEqual(offered, new Set(ids));
      await inspect('summary-' + group);
      const independent = narrow ? (first ? 1 : 0) : ids.length;
      assert.equal(await results.getByText(independent + '/' + ids.length, { exact:true }).count(), 2);
      if (first) await reload(results);
      assert.deepEqual(await others(), baseline, 'A mixed round must not update other scores or spend a Fresh question');
      const receipt = await saved();
      for (const [i, lesson] of [...offered].entries()) {
        const row = id('mixed-review-item-' + i);
        const item = mixedCases.find(c => c.lessonId === lesson);
        await contains(row, item.title);
        await contains(row, 'Method: ' + outcomes[i].method + ' · Solve: ' + outcomes[i].solve);
        await row.tap();
        const detail = id('mixed-detail');
        await detail.waitFor();
        for (const phase of ['method', 'solve']) {
          if (narrow) {
            const tab = role('radio', phase === 'method' ? 'Method' : 'Solve');
            await tab.tap();
            assert.equal(await tab.getAttribute('aria-checked'), 'true');
          }
          await contains(detail, item[phase].why);
          if (narrow || phase === 'solve') await inspect(lesson + '-detail-' + phase);
        }
        await press('Back to results');
        await results.waitFor();
        assert.equal(await saved(), receipt, 'Result detail must be read only');
      }
      assert.equal(await btn('Revisit mistakes').count(), narrow ? 1 : 0);
      if (first) {
        await press('Back to Practice');
        await entry.tap();
        await results.waitFor();
        assert.equal(await saved(), receipt, 'Reopening must not replace the completed mix');
        await press(narrow ? 'Revisit mistakes' : 'Repeat set');
        await check.waitFor();
        if (narrow) await page.getByText('1 of 2', { exact: true }).waitFor();
        await close.tap();
      } else await press('Back to Practice');
      await entry.waitFor();
      assert.deepEqual(await others(), baseline);
      if (first) {
        await press('Continue practice');
        await btn('Finish now').waitFor();
        assert.equal(await read(FRESH_KEY), baseline[FRESH_KEY]);
        await press('Back');
        await entry.waitFor();
        await role('tab', 'Me').tap();
        await press('Settings');
        await press(/^Reset progress/);
        await role('dialog', 'Reset progress?').getByRole('button', { name: 'Reset', exact: true }).tap();
        await page.getByText('Progress reset.', {exact:true}).waitFor();
        assert.equal(await saved(), null);
        assert.equal(await read(FRESH_KEY), null);
      }
    });
  }
  assert.deepEqual(seen, new Set(ready));
  console.log({width, height, lessons:seen.size, frames, checks, illustrations, layoutIssues:problems.length});
  assert.deepEqual(errors, []);
  assert.deepEqual(problems, []);
}

(async () => {
  const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
  try {
    const reports = await Promise.allSettled([run(b, 320, 568), run(b, 390, 844)]);
    const errors = reports.filter(r => r.status === 'rejected').map(r => r.reason);
    if (errors.length) throw new AggregateError(errors, 'Mixed review failed');
  } finally { await b.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
