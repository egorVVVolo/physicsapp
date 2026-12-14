// Sample actual Start → lesson first paint with ordinary motion. Use a disposable loopback export.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { course } from '../../src/content/course.ts';
import { lessons } from '../../src/content/lessons.ts';
import { itemsOf } from '../../src/session/logic.ts';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8587');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(origin.hostname));
const rows = course.levels.flatMap(level => level.lessons.filter(r => r.ready));
const ids = process.env.QA_ENTRY_IDS?.split(',');
const size = (process.env.QA_ENTRY_SIZE || '320x568').split('x').map(Number);
const reduce = process.env.QA_ENTRY_REDUCE === '1';
const shots = process.env.QA_ENTRY_SHOTS;
if (shots) mkdirSync(shots,{recursive:true});
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const context = await browser.newContext({
  viewport: { width: size[0], height: size[1] }, isMobile: true, hasTouch: true,
  colorScheme: size[0] === 320 ? 'dark' : 'light', reducedMotion: reduce ? 'reduce' : 'no-preference',
});
let failures = 0;
try {
  for (const [position, row] of rows.entries()) {
    if (ids && !ids.includes(row.id)) continue;
    const page = await context.newPage();
    page.setDefaultTimeout(7500);
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    try {
      await page.addInitScript(done => {
        localStorage.setItem('prefs/v1', JSON.stringify({mode: 'system', sound: false, haptics: false}));
        localStorage.setItem('finished/v1', JSON.stringify(done));
      }, rows.slice(0, position).map(r => r.id));
      await page.goto(new URL('/learn?level=next', origin).href, { waitUntil: 'domcontentloaded' });
      await page.getByTestId('learn-puck-' + position).waitFor();
      await page.getByRole('button', { name: 'Skip the opening animation', exact: true }).waitFor({ state: 'hidden' });
      const step = itemsOf(lessons[row.id])[0];
      const target = 'lesson-step-' + row.id + '-' + (step.kind === 'screen' ? step.screen.id : 'check-intro');
      await page.evaluate(id => {
        window.__lessonMotion = { rows: [] };
        let begin, firstElement;
        function box(el) {
          if (!el?.checkVisibility({opacityProperty:true,visibilityProperty:true})) return null;
          const r = el.getBoundingClientRect();
          return [r.x, r.y, r.width, r.height];
        }
        function sample(t) {
          const stage = document.querySelector('[data-testid="' + id + '"]');
          if (stage) {
            begin ??= t;
            const anchors = [...stage.querySelectorAll('svg')]
              .filter(el => el.checkVisibility({opacityProperty:true,visibilityProperty:true}) && el.getBoundingClientRect().width > 95);
            firstElement ??= anchors[0];
            const blocks = [...stage.querySelectorAll('[data-testid="phone-page-block"]')]
              .filter(el => el.checkVisibility({opacityProperty:true,visibilityProperty:true}) && el.getBoundingClientRect().height > 0);
            const buttons = [...stage.querySelectorAll('[role="button"]')]
              .filter(el => el.checkVisibility({opacityProperty:true,visibilityProperty:true}) && !el.closest('[aria-hidden="true"]'));
            window.__lessonMotion.rows.push({
              t: t - begin, viewport: [innerWidth, innerHeight, scrollX, scrollY],
              header: box(document.querySelector('[aria-label="Close the lesson"]')),
              stage: box(stage), figure: box(firstElement && firstElement.isConnected ? firstElement : anchors[0]),
              body: box(blocks[0]), footer: box(buttons.at(-1)),
              page: stage.querySelector('[data-testid="phone-page-indicator"]')?.textContent || '',
            });
          }
          if (begin === undefined || t - begin < 1100) requestAnimationFrame(sample);
          else window.__lessonMotion.done = true;
        }
        requestAnimationFrame(sample);
      }, target);
      await page.getByRole('button', { name: 'Start', exact: true }).tap();
      await page.waitForURL(u => u.pathname === '/lesson/' + row.id);
      await page.waitForFunction(() => window.__lessonMotion?.done === true);
      const data = await page.evaluate(() => window.__lessonMotion.rows);
      const changes = {};
      for (const key of ['header','stage','figure','body','footer','viewport']) {
        const sample = data.filter(x => x[key]);
        changes[key] = [0,1,2,3].map(d => {
          const v = sample.map(x => x[key][d]);
          const jump = v.map((n,i) => i ? n-v[i-1] : 0);
          const significant = jump.filter(n => Math.abs(n)>2);
          return [v.length ? Math.round((Math.max(...v)-Math.min(...v))*10)/10 : 0,
            significant.filter((n,i) => i && Math.sign(n) !== Math.sign(significant[i-1])).length,
            Math.round(Math.max(...jump.map(Math.abs),0)*10)/10];
        });
      }
      const pages = [...new Set(data.map(x => x.page))];
      assert.deepEqual(errors, [], row.id);
      if (shots) await page.screenshot({path: shots + '/' + size.join('x') + '-' + String(position+1).padStart(2,'0') + '-' + row.id + '.png'});
      console.log(JSON.stringify({ lesson: row.id, viewport: size.join('x'), reduced: reduce, samples: data.length, changes, pages, storage: await page.evaluate(id => localStorage.getItem('progress/v2/'+id), row.id) }));
    } catch (error) {
      failures++;
      console.error(JSON.stringify({ lesson: row.id, error: String(error.message), errors }));
    } finally { await page.close(); }
  }
} finally { await browser.close(); }
if (failures) process.exitCode = 1;
