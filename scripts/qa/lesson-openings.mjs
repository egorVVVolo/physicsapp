// Device-shaped web smoke: ungraded, reversible observations in every lab.
// PLAYWRIGHT_MODULE=/path/to/playwright PLAYWRIGHT_CHROMIUM=/path/to/chrome \
// node scripts/qa/lesson-openings.mjs http://127.0.0.1:8143
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { course } from '../../src/content/course.ts';
import { lessons } from '../../src/content/lessons.ts';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8143');
assert(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));
const ids = course.levels.filter(l => l.id !== 'motion').flatMap(l => l.lessons.filter(t => t.ready).map(t => t.id));
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const issues = [];
let tapped = 0;
async function see(id, width, height) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true,
    colorScheme: width === 320 ? 'dark' : 'light', reducedMotion: width === 320 ? 'reduce' : 'no-preference' });
  page.setDefaultTimeout(5000);
  const scope = [id, width].join(' ');
  const note = problem => issues.push(scope + ': ' + problem);
  page.on('pageerror', e => note(e.message));
  const lesson = lessons[id];
  const button = name => page.getByRole('button', { name, exact: true });
  const control = page.getByTestId('opening-observation');
  const advance = button('Make a prediction');
  const scene = page.getByTestId('opening-instrument');
  const caption = page.getByTestId('opening-caption');
  const title = page.getByRole('heading', { name: lesson.story[0].title, exact: true });
  const progress = () => page.evaluate(key => JSON.parse(localStorage[key] || 'null')?.state, 'progress/v2/' + id);
  const settle = async () => {
    await page.evaluate(() => document.fonts.ready.then(() => new Promise(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))));
  };
  async function check(label) {
    await settle();
    if (!await title.isVisible()) note(label + ': title not on first page');
    if (await button('Start').isVisible()) note(label + ': second Start after entering a lesson');
    if (!await advance.isVisible()) note(label + ': prediction on another page');
    const [heading, diagram, interaction, lead, action] = await Promise.all(
      [title, scene, control, caption, advance].map(el => el.boundingBox()));
    if (!heading || !diagram || !interaction || !lead || !action || heading.y + heading.height > diagram.y + 1
        || diagram.y + diagram.height > interaction.y + 1 || interaction.y + interaction.height > lead.y + 1
        || lead.y + lead.height > action.y + 1) note(label + ': expected title, apparatus, observation, caption, prediction');
    const d = await page.getByTestId('phone-page-body').evaluate(el => el.scrollHeight - el.clientHeight);
    if (d > 1) note(label + ': +' + d + 'px overflow');
    for (const [name, el] of [['advance', advance], ['inspect', control], ['replay', button('Replay')], ['pause', button('Pause the animation')]]) {
      if (!await el.isVisible()) continue;
      const b = await el.boundingBox();
      if (b.height < 44 || b.width < 44 || b.y < 0 || b.y + b.height > height) note(label + ': ' + name + ' target');
    }
  }
  try {
    await page.goto(new URL('/lesson/' + id + '?from=home', origin).href);
    await page.getByTestId('lesson-step-' + id + '-intro').waitFor();
    await page.waitForTimeout(width === 320 ? 120 : 540);
    await check('opening');
    if (!await control.isVisible()) return note('no hands-on observation');
    const before = await progress();
    const first = await scene.getAttribute('aria-label');
    const setup = await caption.innerText();
    assert(first);
    assert.notEqual(first, lesson.story[0].body);
    await control.tap();
    await check('comparison');
    assert.notEqual(await scene.getAttribute('aria-label'), first);
    assert.notEqual(await caption.innerText(), setup);
    if (id === 'hooke') {
      // Reading the difference must not make either endpoint disappear.
      assert.match(await scene.textContent(), /10\.0 cm/);
      assert.match(await scene.textContent(), /16\.0 cm/);
      assert.match(await scene.textContent(), /\+6\.0 cm/);
      const interval = await scene.getByTestId('spring-extension').evaluate(p => {
        const { y, height } = p.getBBox();
        return [y, y + height];
      });
      assert.deepEqual(interval, [100, 136], 'extension runs between the two hooks, not from the clamp');
    }
    // Compare the visible drawing, not only the screen reader description.
    if (id === 'material-graphs') {
      assert.match(first, /0\.0015.*180 MPa/);
      assert.match(await scene.getAttribute('aria-label'), /0\.0015.*180 MPa/);
      assert.match(await scene.textContent(), /180 MPa/);
      assert.doesNotMatch(await scene.textContent(), /Recovered|Released/);
    }
    if (id === 'strain-energy') {
      const readings = await scene.textContent();
      assert.match(readings, /12 N/);
      assert.match(readings, /3\.0 cm/);
      assert.doesNotMatch(readings, /½F|[\d.]+\s*J\b|Last cm|Total|Mean/);
    }
    if (id === 'normal-reaction') {
      const clipped = await scene.evaluate(node => {
        const bounds = node.getBoundingClientRect();
        return Array.from(node.querySelectorAll('svg text')).filter(t =>
          t.getBoundingClientRect().right > bounds.right + 1).map(t => t.textContent);
      });
      assert.deepEqual(clipped, []);
    }
    assert.equal(await control.getAttribute('aria-pressed'), 'true');
    await control.tap();
    await check('original');
    assert.equal(await scene.getAttribute('aria-label'), first);
    assert.equal(await caption.innerText(), setup);
    if (id === 'hooke') assert.equal(await scene.getByTestId('spring-extension').count(), 0);
    const after = await progress();
    for (const k of ['index', 'outcomes', 'wrong', 'picks', 'marks']) assert.deepEqual(after?.[k], before?.[k], k);
    await advance.tap();
    await page.getByTestId('lesson-step-' + id + '-' + lesson.story[1].id).waitFor();
    assert.equal((await progress()).index, 1);
    tapped++;
  } catch (e) { note(e.message); } finally { await page.close(); }
}
try {
  for (const [width, height] of [[320, 568], [390, 844]]) {
    for (const id of ids) await see(id, width, height);
  }
} finally { await browser.close(); }
console.log(tapped + ' complete setup → observation → reset → prediction visits');
assert.deepEqual(issues, []);
