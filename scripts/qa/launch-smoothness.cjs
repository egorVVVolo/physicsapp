// Device-shaped, isolated Expo web exports only. The profile unlocks Momentum without awarding a mark.
// node scripts/qa/launch-smoothness.cjs http://127.0.0.1:8587 [http://127.0.0.1:8599]
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { course } = require('../../src/content/course.ts');
const origins = process.argv.slice(2).map(s => new URL(s));
assert.ok(origins.length === 1 || origins.length === 2, 'Pass a loopback URL and optionally a candidate URL');
for (const o of origins) assert.ok(o.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(o.hostname) &&
  o.href === o.origin + '/', 'Only local static exports are allowed.');
const captures = process.env.QA_CAPTURE_DIR;
const candidate = origins.length === 2 || process.env.QA_REQUIRE_ORBIT === '1' ? origins.at(-1) : null;
if (captures) mkdirSync(captures, { recursive: true });
assert.equal(new Set(origins.map(o => o.origin)).size, origins.length, 'Pass different baseline/candidate URLs');
const ids = course.levels.flatMap(l => l.lessons.filter(r => r.ready).map(r => r.id));
const slot = ids.indexOf('momentum');
assert.ok(slot > 0);
const done = ids.slice(0, slot);
const cpu = Number(process.env.QA_CPU || 1);
assert.ok([1, 4].includes(cpu), 'QA_CPU must be 1 (default) or 4 (stress)');
const rounds = Number(process.env.QA_ROUNDS || 3);
assert.ok(Number.isInteger(rounds) && rounds >= 1 && rounds <= 10);
const profiles = [[320, 568, 'dark', 'reduce'], [390, 844, 'light', 'no-preference']];
const integer = Math.round;
const quantile = (a, q) => a.slice().sort((x, y) => x - y)[Math.max(0, Math.ceil(q * a.length) - 1)];
const stats = a => ({ n: a.length, p50: integer(quantile(a, .50)), p95: integer(quantile(a, .95)), max: integer(Math.max(...a)) });

// Use browser-time pointer-up rather than timing Playwright's own retries. A CTA becomes
// ready only once its centre is actually hit-testable; 'mounted' can be behind the intro.
function observe({ done, slot }) {
  localStorage.setItem('finished/v1', JSON.stringify(done));
  const trace = window.__qaLaunch = { times: {}, frames: [], tasks: [], current: 'cold', arm: '', seenIntro: false, drawn: false };
  if (PerformanceObserver.supportedEntryTypes.includes('longtask'))
    new PerformanceObserver(list => trace.tasks.push(...list.getEntries().map(e => [e.startTime, e.duration])))
      .observe({ type: 'longtask', buffered: true });
  const button = name => [...document.querySelectorAll('[role=button]')].find(el =>
    (el.getAttribute('aria-label') || el.textContent.trim()) === name && !el.closest('[inert],[aria-hidden=true]') && el.offsetHeight);
  const hits = el => {
    if (!el || el.closest('[aria-disabled=true],[disabled],[inert],[aria-hidden=true]')) return false;
    const r = el.getBoundingClientRect();
    const x = r.x + r.width / 2, y = r.y + r.height / 2;
    return r.width >= 44 && r.height >= 44 && r.x >= -1 && r.y >= -1 &&
      r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1 && el.contains(document.elementFromPoint(x, y));
  };
  const shown = el => {
    let opacity = 1;
    for (let node = el; node; node = node.parentElement) opacity *= Number(getComputedStyle(node).opacity);
    return opacity >= .5;
  };
  document.addEventListener('pointerup', () => {
    if (!trace.arm) return;
    trace.current = trace.arm;
    trace.times[trace.arm + 'Tap'] = performance.now();
    trace.arm = '';
  }, true);
  function frame() {
    const { current, times } = trace;
    const t = performance.now();
    trace.frames.push(t);
    if (current === 'cold' || current === 'home') {
      const start = button('Start');
      if (current === 'cold') {
        if (start) times.mounted ??= t;
        const intro = document.querySelector('#orbit-launch');
        if (intro?.offsetHeight) {
          trace.seenIntro = true;
          if (!trace.drawn) {
            const rect = intro.querySelector('svg')?.getBoundingClientRect();
            if (rect?.width > 0 && rect.height > 0) trace.drawn = true;
          }
        } else if (trace.seenIntro) times.introEnd ??= t;
      }
      if (hits(start)) times[current] ??= t;
      if (times[current] && (current === 'home' || times.introEnd)) trace.current = '';
    } else if (current === 'catalog' && hits(button('Open course map'))) {
      times.catalog = t; trace.current = '';
    } else if (current === 'map' || current === 'warm' || current === 'leave') {
      const puck = document.querySelector('[data-testid="learn-puck-' + slot + '"][aria-pressed=true]');
      const cta = button('Start') || button('Continue');
      if (puck?.querySelector('svg') && hits(puck) && hits(cta)) {
        times[current + 'Hit'] ??= t;
        if (shown(cta) && shown(puck)) { times[current] = t; trace.current = ''; }
      }
    } else if (current === 'lesson' && document.querySelector('[data-testid="lesson-step-momentum-intro"]') &&
        hits(document.querySelector('[data-testid="opening-observation"]')) && hits(button('Close the lesson'))) {
      times.lesson = t; trace.current = '';
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

async function journey(browser, origin, [width, height, colorScheme, reducedMotion], round) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true,
    colorScheme, reducedMotion, serviceWorkers: 'block' });
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + new URL(r.url()).pathname); });
  const control = (name, role = 'button') => page.getByRole(role, { name, exact: true })
    .and(page.locator(':not([inert], [inert] *)')).filter({ visible: true });
  const tap = async (label, metric, role) => {
    if (metric) await page.evaluate(id => { window.__qaLaunch.arm = id; }, metric);
    await control(label, role).tap();
  };
  const capture = name => {
    if (captures && round === 1) return page.screenshot({ path: join(captures, origin.port + '-' + width + '-' + name + '.png') });
  };
  const wait = metric => page.waitForFunction(k => window.__qaLaunch?.times[k] !== undefined, metric);
  const snapshot = () => page.evaluate(() => {
    const { times, seenIntro, current } = window.__qaLaunch;
    return { times, seenIntro, current, page: location.pathname, text: document.body.innerText.slice(-200) };
  });
  const still = async (key, elapsed) => page.waitForFunction(([k, ms]) =>
    performance.now() - window.__qaLaunch.times[k] >= ms, [key, elapsed]);
  try {
    if (cpu > 1) {
      const session = await page.context().newCDPSession(page);
      await session.send('Emulation.setCPUThrottlingRate', { rate: cpu });
    }
    await page.addInitScript(observe, { done, slot });
    await page.goto(origin.href, { waitUntil: 'domcontentloaded' });
    await wait('cold');
    await control('Start').tap({ trial: true });
    const reduce = reducedMotion === 'reduce';
    if (!reduce) await wait('introEnd');
    await capture('home');
    await tap('Learn', 'catalog', 'tab');
    await wait('catalog');
    await tap('Open course map', 'map');
    await wait('map');
    await still('mapTap', 550);
    await capture('map');
    await tap('Home', 'home', 'tab');
    await wait('home');
    await control('Start').tap({ trial: true });
    await tap('Learn', 'warm', 'tab');
    await wait('warm');
    await still('warmTap', 550);
    await tap('Start', 'lesson');
    await wait('lesson');
    await still('lessonTap', 1200);
    const scene = () => page.getByTestId('lesson-step-momentum-intro').evaluate(root => {
      const labels = [...root.querySelectorAll('svg text')].filter(n => /[0-9]\s*kg$/.test(n.textContent));
      const rect = labels[0]?.ownerSVGElement.getBoundingClientRect();
      return {
        box: rect && [rect.x, rect.y, rect.width, rect.height].map(Math.round),
        masses: labels.map(n => Math.round(n.getBoundingClientRect().x - rect.x)),
      };
    });
    const checkHold = async () => {
      const before = await scene();
      assert.equal(before.masses.length, 2, 'two trolleys');
      const [x, y, w, h] = before.box;
      assert.ok(x >= -1 && y >= -1 && w > 0 && h > 0 && x + w <= width + 1 && y + h <= height + 1, 'apparatus must fit');
      await page.waitForTimeout(210);
      assert.deepEqual(await scene(), before, 'a paused or completed trolley moved');
      return before;
    };
    if (reduce) {
      assert.equal(await control('Replay').or(control('Pause the animation')).or(control('Play the animation')).count(), 0);
      assert.equal((await snapshot()).seenIntro, false, 'intro must never cover reduced motion');
      await checkHold();
    } else {
      await control('Replay').waitFor();
      const end = await checkHold();
      await tap('Replay');
      await tap('Pause the animation');
      await control('Play the animation').waitFor();
      const paused = await checkHold();
      assert.deepEqual(paused.box, end.box, 'camera moved between pause and final frame');
      assert.notDeepEqual(paused.masses, end.masses, 'Replay must move trolleys from rest');
      await tap('Play the animation');
      await control('Replay').waitFor();
      assert.deepEqual(await scene(), end, 'inconsistent replay destination');
    }
    await capture('momentum');
    await tap('Close the lesson', 'leave');
    if (await control('Leave').isVisible()) await tap('Leave', 'leave');
    await wait('leave');
    await page.getByTestId('learn-puck-' + slot).tap({ trial: true });
    await still('leaveTap', 550);
    await tap('Home', null, 'tab');
    await tap('Start');
    await page.getByTestId('lesson-step-momentum-intro').waitFor();
    await control('Close the lesson').tap({ trial: true });
    const { times, frames, tasks, stored, drawn } = await page.evaluate(() => ({ ...window.__qaLaunch, stored: { ...localStorage } }));
    assert.deepEqual(JSON.parse(stored['finished/v1']), done);
    for (const [k, v] of Object.entries(stored)) {
      assert.doesNotMatch(k, /^(runs|memory|streak|review)\//, 'viewing a demo must not award practice credit');
      if (k.startsWith('progress/v2/')) {
        const { state } = JSON.parse(v);
        assert.equal(k, 'progress/v2/momentum');
        assert.equal(state.index, 0);
        for (const field of ['marks', 'outcomes', 'picks', 'wrong']) assert.deepEqual(state[field] ?? {}, {}, field);
      }
    }
    if (origin === candidate && !reduce) {
      assert.ok(drawn, 'Orbit must have a nonzero drawing area');
      assert.ok(times.cold < times.introEnd, 'Home must become tappable before Orbit disappears');
    }
    assert.deepEqual(errors, []);
    const ms = { mounted: integer(times.mounted), cold: integer(times.cold) };
    if (times.introEnd) ms.introEnd = integer(times.introEnd);
    for (const k of ['catalog', 'map', 'home', 'warm', 'lesson', 'leave']) ms[k] = integer(times[k] - times[k + 'Tap']);
    for (const k of ['map', 'warm', 'leave']) ms[k + 'Hit'] = integer(times[k + 'Hit'] - times[k + 'Tap']);
    const windows = {};
    const coldLongTasks = tasks.filter(([t]) => t < times.cold).length;
    for (const [k, length] of [['map', 500], ['warm', 500], ['lesson', 1100], ['leave', 500]]) {
      const start = times[k + 'Tap'], end = start + length;
      const gaps = frames.slice(1).map((t, i) => frames[i] < end && t > start ? t - frames[i] : 0).filter(Boolean);
      assert.ok(gaps.length, 'no frame samples during ' + k);
      windows[k] = { ...stats(gaps), over50: gaps.filter(dt => dt > 50).length,
        longTasks: tasks.filter(([t, d]) => t < end && t + d > start).length };
    }
    return { origin: origin.origin, cpu, round, width, reducedMotion, ms, drawn, coldLongTasks, windows };
  } catch (e) {
    console.error(origin.origin, width, await snapshot().catch(() => null), errors);
    throw e;
  } finally { await page.context().close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || process.env.CHROMIUM_PATH });
  try {
    const rows = [];
    for (let round = 1; round <= rounds; ++round) {
      for (const profile of profiles) for (const origin of round % 2 ? origins : origins.slice().reverse()) {
        const result = await journey(browser, origin, profile, round);
        console.log(JSON.stringify(result));
        rows.push(result);
      }
    }
    for (const origin of origins) for (const [width] of profiles) {
      const group = rows.filter(r => r.origin === origin.origin && r.width === width);
      const ms = Object.fromEntries(Object.keys(group[0].ms).map(k => [k, stats(group.map(r => r.ms[k]))]));
      const worstFrameGap = Object.fromEntries(Object.keys(group[0].windows).map(k => [k, stats(group.map(r => r.windows[k].max))]));
      console.log(JSON.stringify({ summary: true, origin: origin.origin, cpu, width, ms, worstFrameGap }));
    }
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
