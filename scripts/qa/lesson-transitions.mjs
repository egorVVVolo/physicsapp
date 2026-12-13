// The chapter name must not hide an exercise, and the Skill check should
// explain its real parts before Start without moving a learner's checkpoint.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { lessons } from '../../src/content/lessons.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8143');
assert(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const issues = [];
let passed = 0;
async function visit(id, width, chapter) {
  const height = width === 320 ? 568 : 844;
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true,
    colorScheme: width === 320 ? 'dark' : 'light', reducedMotion: width === 320 ? 'reduce' : 'no-preference' });
  page.setDefaultTimeout(7500);
  const scope = [id, width, chapter ? 'chapter' : 'check'].join(' ');
  const note = problem => issues.push(scope + ': ' + problem);
  page.on('pageerror', e => note(e.message));
  const l = lessons[id];
  const index = chapter ? 1 : itemsOf(l).findIndex(it => it.kind === 'checkIntro');
  const current = () => page.evaluate(key => JSON.parse(localStorage[key]).state, 'progress/v2/' + id);
  const step = name => page.getByTestId('lesson-step-' + id + '-' + name);
  const button = name => page.getByRole('button', { name, exact: true });
  const settle = () => page.evaluate(() => document.fonts.ready.then(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))));
  const tap = async el => { await el.tap(); await settle(); };
  const seek = async el => {
    const next = page.getByTestId('phone-page-next').getByRole('button');
    for (let i=0; i<10 && !await el.isVisible() && await next.isVisible(); ++i) await tap(next);
    await el.waitFor();
  };
  try {
    await page.addInitScript(progress => {
      if (sessionStorage.seeded) return;
      sessionStorage.seeded = 'yes';
      localStorage['progress/v2/' + progress.lessonId] = JSON.stringify(progress);
      localStorage['prefs/v1'] = JSON.stringify({ mode: 'system', sound: false, haptics: false });
    }, { v: 2, lessonId: id, revision:l.progressRevision, state:{ ...startState, index }, updatedAt:Date.now() });
    await page.goto(new URL('/lesson/' + id + '?from=home', origin).href);
    await step(chapter ? l.story[1].id : 'check-intro').waitFor();
    await settle();
    const exit = button('Close the lesson');
    if (await exit.count() !== 1) note('number of close controls');
    if (chapter) {
      const firstAnswer = page.getByRole('radio').first();
      await seek(firstAnswer); await tap(firstAnswer);
      await seek(button(l.story[1].after)); await tap(button(l.story[1].after));
      await step(l.chapters[1].from).waitFor();
      const chip = page.getByTestId('chapter-announcement');
      if (!await chip.isVisible()) note('no visible chapter name');
      else {
        const { y, height, x } = await chip.boundingBox();
        const close = await exit.boundingBox();
        const nextStep = await step(l.chapters[1].from).boundingBox();
        if (x < close.x + close.width || y + height > nextStep.y + 1) note('chapter covers the controls');
        if (!(await chip.innerText()).includes(l.chapters[1].title)) note('chapter title missing');
        await chip.waitFor({ state:'detached' });
      }
    } else {
      const title = page.getByRole('heading', { name: 'Skill check', exact: true });
      const action = button('Start');
      await title.waitFor(); await action.waitFor();
      const pre = await current();
      const copy = await page.locator('body').innerText();
      if (!/Why/.test(copy)) note('no way to review work explained');
      if (id === 'motion-workout') {
        if (/10 questions/i.test(copy)) note('repeats the brief');
      } else {
        if (!copy.includes(l.title)) note('cannot identify this lesson');
        if (!copy.includes(l.skillCheck.length + ' questions')) note('wrong number of questions');
        const last = l.skillCheck.at(-1);
        if (last.kind === 'examCard' && !copy.includes(last.parts.length + ' parts')) note('missing split question');
      }
      const c = await exit.boundingBox(), a = await action.boundingBox(), h = await title.boundingBox();
      if (c.width < 44 || c.height < 44 || c.y + c.height > h.y || a.y + a.height > height || h.y + h.height > a.y)
        note('controls outside phone');
      await tap(exit); await tap(button('Keep going'));
      await page.reload(); await step('check-intro').waitFor();
      await tap(button('Start')); await step(l.skillCheck[0].id).waitFor();
      const post = await current();
      assert.equal(post.index, pre.index + 1);
      for (const k of ['picks', 'wrong', 'marks', 'outcomes']) assert.deepEqual(post[k], pre[k]);
    }
    passed++;
  } catch(e) { note(e.message); } finally { await page.close(); }
}
try {
  for (const width of [320,390]) {
    await visit('free-body', width, true);
    for (const id of ['free-body','material-graphs','velocity-graph','motion-workout']) await visit(id, width, false);
  }
} finally { await browser.close(); }
console.log(passed + ' chapter and assessment transitions');
assert.deepEqual(issues, []);
