// This optional lesson has its own entry route and must never write a course grade.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { accelerationGraphPilot as lesson } from '../../src/content/motion/acceleration-graph-pilot.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8240');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const key = 'progress/v2/' + lesson.id;
const url = new URL('/pilot/acceleration-graph', origin).href;
const courseSeed = {
  'finished/v1': '["velocity-graph"]', 'runs/v1/velocity-graph': '[]',
  'memory/v1': '{}', 'streak/v1': '{"run":5}',
};
const issues = [];
try {
  for (const [width, height] of [[320,568], [390,844]]) {
    for (const scenario of ['clean', 'read', 'finish']) {
      const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true,
        reducedMotion: 'reduce', colorScheme: width === 320 ? 'dark' : 'light' });
      page.setDefaultTimeout(4000);
      const note = width + '/' + scenario;
      const btn = name => page.getByRole('button', { name, exact: true });
      const heading = name => page.getByRole('heading', { name, exact: true });
      const settle = () => page.evaluate(() => document.fonts.ready.then(() => new Promise(resolve =>
        requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve))))));
      const fit = async state => {
        await settle();
        const body = page.getByTestId('phone-page-body');
        const by = await body.evaluate(el => el.scrollHeight - el.clientHeight);
        if (by > 2 || await page.getByTestId('phone-page-fallback').count()) issues.push([note, state, by]);
      };
      const tap = async label => {
        for (let i=0; i<6; i++) {
          await settle();
          if (await btn(label).isVisible()) return btn(label).tap();
          if (await btn('Next part').isVisible()) await btn('Next part').tap();
        }
        assert.fail('unreachable ' + label);
      };
      const saved = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), key);
      const enable = () => page.evaluate(() => { window.blockPilot = false; });
      const seed = { v: 2, lessonId: lesson.id, revision: lesson.progressRevision, updatedAt: 12345,
        state: scenario === 'finish' ? {
          ...startState, index: itemsOf(lesson).length - 1,
          outcomes: { coast: 'independent', 'turn-time': 'independent', 'final-velocity': 'independent' },
          marks: { 'turn-time': [1,1], 'final-velocity': [1,1] },
        } : {
          ...startState, picks: { 'same-clock': JSON.stringify({ prediction: 'east', time: 2, completed: false }) },
        },
      };
      page.on('pageerror', e => issues.push([note, e.message]));
      await page.addInitScript(({key, seed, scenario, courseSeed}) => {
        if (sessionStorage.seeded) return;
        sessionStorage.seeded = '1';
        localStorage.setItem('prefs/v1', JSON.stringify({ mode: 'system', sound: false, haptics: false }));
        for (const [k,v] of Object.entries(courseSeed)) localStorage.setItem(k,v);
        if (scenario !== 'clean') localStorage.setItem(key, JSON.stringify(seed));
        const get = Storage.prototype.getItem, set = Storage.prototype.setItem;
        window.blockPilot = true;
        Storage.prototype.getItem = function(k) {
          if (window.blockPilot && scenario === 'read' && k === key) throw new Error('test denied read');
          return get.call(this, k);
        };
        Storage.prototype.setItem = function(k, v) {
          if (window.blockPilot && scenario === 'finish' && k === key && JSON.parse(v).state.finished)
            throw new Error('test denied finish');
          return set.call(this, k, v);
        };
      }, { key, seed, scenario, courseSeed });
      try {
        await page.goto(url, { waitUntil: 'domcontentloaded' });
        if (scenario === 'clean') {
          await btn('Start pilot').waitFor();
          await fit('landing'); await tap('Start pilot');
          await btn('East').waitFor(); await fit('prediction');
          assert.ok(!await btn('Advance 1 s').isEnabled());
          await tap('East');
          for (let second=1; second<=3; second++) {
            await tap('Advance 1 s'); await fit('time '+second);
            await page.waitForFunction(({key,second}) => {
              const draft = JSON.parse(localStorage.getItem(key))?.state.picks['same-clock'];
              return draft && JSON.parse(draft).time === second;
            }, {key,second});
          }
          await tap('Back 1 s'); await fit('rewind');
          await tap('Finish experiment');
          await page.getByTestId('lesson-step-' + lesson.id + '-coast').waitFor();
          assert.deepEqual((await saved()).state.outcomes, {});
        } else if (scenario === 'read') {
          await heading("Couldn't load progress").or(btn('Start pilot')).waitFor();
          assert.equal(await btn('Start pilot').count(),0,'read denial looked like a new lesson');
          await enable();
          assert.deepEqual((await saved()).state, seed.state);
          await tap('Try again');
          await btn('Back 1 s').waitFor(); await fit('resume');
          assert.equal(JSON.parse((await saved()).state.picks['same-clock']).time, 2);
        } else {
          await btn('One hint').waitFor();
          await tap('One hint'); await tap('Show reasoning'); await tap('Continue');
          await heading("Couldn't save all progress").or(heading('Pilot complete')).waitFor();
          assert.equal(await heading('Pilot complete').count(),0,'reported success after denied write');
          assert.ok(!(await saved()).state.finished);
          await enable(); await tap('Try again');
          await heading('Pilot complete').waitFor(); await fit('receipt');
          assert.deepEqual((await saved()).state.marks, seed.state.marks);
          assert.equal((await saved()).state.finished, true);
          await page.reload(); await heading('Pilot complete').waitFor();
          await tap('Try the pilot again'); await btn('East').waitFor();
          assert.equal((await saved()).state.index, 0);
        }
        const snapshot = await page.evaluate(keys =>
          Object.fromEntries(keys.map(k => [k,localStorage.getItem(k)])), Object.keys(courseSeed));
        assert.deepEqual(snapshot, courseSeed);
      } catch (e) { issues.push([note, e.message.slice(0,240)]); }
      await page.close();
    }
  }
} finally { await browser.close(); }
console.log({ issues });
assert.deepEqual(issues, []);
