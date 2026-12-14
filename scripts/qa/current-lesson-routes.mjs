// Confirm a single action reaches the selected live lesson, not just its URL or a second Start.
// Run on a local web export only: PLAYWRIGHT_MODULE=/path/to/playwright node scripts/qa/current-lesson-routes.mjs http://127.0.0.1:8240
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { course } from '../../src/content/course.ts';
import { lessons } from '../../src/content/lessons.ts';
import { coverButtonLabel, itemsOf, startState } from '../../src/session/logic.ts';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8240');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(origin.hostname), 'Use a local web export and disposable preferences.');
const rows = course.levels.flatMap(level => level.lessons.filter(r => r.ready));
const oldLinks = {
  'vectors-signs': 'distance-direction', 'motion-graphs': 'velocity-graph', suvat: 'constant-acceleration',
  'up-stop-down': 'measuring-g', resolving: 'adding-vectors', projectiles: 'one-clock',
};
const executablePath = process.env.PLAYWRIGHT_CHROMIUM;
const browser = await chromium.launch(executablePath ? { executablePath } : {});
const cases = [];
for (const { id } of rows) cases.push({ id, mode: 'Start' });
for (const id of ['constant-acceleration', 'momentum', 'work']) cases.push({ id, mode: 'Continue', index: 1 });
for (const level of ['motion', 'momentum-moments', 'energy']) cases.push({ id: course.levels.find(l => l.id === level).lessons[0].id, mode: 'Play again', level });
// A replay in progress resumes, while a shared link introduces the same checkpoint first.
cases.push({ id: 'momentum', mode: 'Continue', level: 'momentum-moments', index: 2, retrying: true });
for (const index of [0, 1]) cases.push({ id: 'momentum', mode: 'shared', link: 'momentum', index });
for (const [link, id] of Object.entries(oldLinks)) cases.push({ id, mode: 'link', link });
for (const from of ['home', 'lesson', 'me', 'notebook']) cases.push({ id: 'work', mode: 'link', link: 'work?from=' + from });
const failed = [];
try {
  for (const [width, height, colorScheme] of [[320, 568, 'dark'], [390, 844, 'light']]) {
    const context = await browser.newContext({ viewport: {width, height}, colorScheme, reducedMotion: 'reduce', hasTouch: true, isMobile: true });
    for (const { id, mode, link, level = 'next', index = 0, retrying } of cases) {
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', err => errors.push(err.message));
      page.setDefaultTimeout(5000);
      const lesson = lessons[id];
      const position = rows.findIndex(row => row.id === id);
      const done = rows.slice(0, position + Number(mode === 'Play again' || !!retrying)).map(row => row.id);
      const step = itemsOf(lesson)[index];
      const target = 'lesson-step-' + id + '-' + (step.kind === 'screen' ? step.screen.id : 'check-intro');
      const seed = {
        'prefs/v1': JSON.stringify({mode: 'system', sound: false, haptics: false}),
        'finished/v1': JSON.stringify(done),
      };
      if (index) seed['progress/v2/' + id] = JSON.stringify({ v: 2, lessonId: id, revision: lesson.progressRevision,
        updatedAt: 12345, state: {...startState, index, activeMs: 2000} });
      if (retrying) seed['runs/v1/' + id] = JSON.stringify([{at: 10000, ms: 42000, outcomes: {skaters: 'independent'}}]);
      if (link && oldLinks[link]) {
        seed['progress/v2/' + link] = JSON.stringify({v: 2, lessonId: link, updatedAt: 55555, state: {...startState, index: 1}});
        seed['runs/v1/' + link] = JSON.stringify([{at: 55555, ms: 10000, outcomes: {'example': 'independent'}}]);
        seed['finished/v1'] = JSON.stringify([...done, link]);
      }
      try {
        await page.addInitScript(data => {
          if (sessionStorage.getItem('route-fixture')) return;
          sessionStorage.setItem('route-fixture', '1');
          localStorage.clear();
          for (const [key, value] of Object.entries(data)) localStorage.setItem(key, value);
        }, seed);
        const url = new URL(link ? '/lesson/' + link : '/learn?level=' + level, origin);
        assert.equal((await page.goto(url.href, {waitUntil:'domcontentloaded'}))?.status(), 200);
        if (!link) {
          const puck = page.getByTestId('learn-puck-' + position);
          await puck.waitFor();
          assert.ok((await puck.getAttribute('aria-label')).startsWith(rows[position].title));
          if (id === 'momentum') await puck.tap();
          const start = page.getByRole('button', {name: mode, exact: true});
          await start.tap();
          await page.waitForURL(u => u.pathname === '/lesson/' + id);
        }
        const checkpoint = page.locator('[data-testid^="lesson-step-"]').first();
        const cover = page.getByTestId('lesson-cover-' + id);
        await checkpoint.or(cover).first().waitFor();
        if (mode === 'shared') {
          assert.ok(await cover.isVisible(), 'A shared link should show the lesson overview');
          assert.equal(await checkpoint.count(), 0, 'Do not mount the player behind the cover');
          await cover.getByRole('button', { name: coverButtonLabel(lesson, index), exact: true }).tap();
          await checkpoint.waitFor();
        }
        assert.ok(!await cover.isVisible(), 'Expected current checkpoint without another cover');
        assert.equal(await checkpoint.getAttribute('data-testid'), target);
        if (step.kind === 'screen' && step.screen.kind === 'intro') {
          assert.equal(await checkpoint.getByRole('button', {name: 'Start', exact: true}).count(), 0,
            'The first real step should not ask the learner to start twice');
        }
        if (!link) assert.equal(new URL(page.url()).search, lesson.edition === 'motion' ? '' : '?from=learn');
        if (id === 'momentum') {
          await page.getByRole('button', {name: 'Close the lesson', exact: true}).tap();
          if (index) await page.getByRole('button', {name: 'Leave', exact: true}).tap();
          await page.waitForURL(u => u.pathname === '/learn');
          await page.getByTestId('learn-drum-scroll').getByRole('button', {name: /^Momentum, /, pressed: true}).waitFor();
          if (!link) await page.getByRole('button', {name: mode, exact: true}).waitFor();
        }
        assert.deepEqual(errors, []);
        const storage = await page.evaluate(() => ({...localStorage}));
        for (const [key, value] of Object.entries(seed)) if (key !== 'prefs/v1') assert.equal(storage[key], value, key);
        assert.equal(storage['progress/v2/' + id], seed['progress/v2/' + id], 'Opening a link wrote a new draft');
      } catch (error) {
        const failure = {id, width, mode, link, index, retrying, url: page.url(), error: error.message.slice(0, 330), errors};
        failed.push(failure); console.error(JSON.stringify(failure));
      } finally { await page.close(); }
    }
    await context.close();
  }
} finally { await browser.close(); }
console.log(JSON.stringify({scenarios: cases.length * 2, failed: failed.length}));
if (failed.length) process.exitCode = 1;
