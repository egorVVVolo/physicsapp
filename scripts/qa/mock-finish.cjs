// Real clicks on ten graded questions + a three-part card. No injected marks,
// no source/answer data in the browser fixture, no real learner data.
const assert = require('node:assert/strict');
const { join } = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { bankOf, examCardsOf } = require('../../src/practice/bank.ts');
const { addDays } = require('../../src/session/streak.ts');
const { emptyMemory, recordAnswers, pickWeighted } = require('../../src/practice/memory.ts');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8833');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(origin.hostname));

const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Nicosia' }).format(new Date());
const previous = addDays(today, -1);
const done = ['average-speed', 'distance-direction', 'position-graph', 'velocity-graph', 'motion-workout'];
const bank = bankOf(done);
const weak = bank.filter(it => it.screen.kind === 'choice' ||
  ['motion-workout/inspection', 'average-speed/photo-speed-si', 'motion-workout/cp1-raw-g'].includes(it.key));
const memory = recordAnswers(emptyMemory(), weak.map(it => ({ key: it.key, outcome: 'revealed' })), [], addDays(today, -100));
const items = [...pickWeighted(memory, bank, today, 10), ...examCardsOf(done)];
assert.equal(weak.length, 10);
assert.equal(items.length, 11);
const seed = { 'finished/v1': done, 'memory/v1': memory, 'streak/v1': { days: [previous] } };

async function run(browser, width, height, colorScheme, early) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true, colorScheme,
    reducedMotion: colorScheme === 'dark' ? 'reduce' : 'no-preference', timezoneId: 'Europe/Nicosia' });
  page.setDefaultTimeout(5800);
  const errors = [], flags = [];
  page.on('pageerror', e => errors.push(e.message));
  const shot = async label => {
    if (process.env.QA_SHOTS) await page.screenshot({path:join(process.env.QA_SHOTS, (process.env.SLUG || 'mock')+'-'+width+'-'+label+'.png')});
  };
  const button = name => page.getByRole('button', { name, exact: typeof name === 'string' }).filter({ visible: true });
  const read = key => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
  const draft = () => page.evaluate(() => JSON.parse(sessionStorage.getItem('practice-tab/v1')));
  let seen = 0, flips = 0, label = 'start';
  const fit = async () => {
    await page.waitForTimeout(110);
    const overset = await page.evaluate(() => Array.from(document.querySelectorAll('div'))
      .filter(el => el.clientHeight && el.scrollHeight > el.clientHeight + 3 && /scroll|auto/.test(getComputedStyle(el).overflowY)
        && getComputedStyle(el).visibility === 'visible')
      .map(el => [el.getAttribute('data-testid'), el.scrollHeight - el.clientHeight, el.innerText.slice(0,35)]));
    if (overset.length) {
      await shot('overflow-'+label.replaceAll('/', '-')+'-'+seen);
      flags.push([label, ...overset]);
    }
    seen++;
  };
  const visit = async target => {
    for(let i=0; i<10; i++) {
      await fit();
      if(await target.isVisible()) return;
      const next = page.getByTestId('phone-page-next').getByRole('button');
      if(await next.isVisible() && await next.isEnabled()) { await next.tap(); flips++; }
    }
    await target.waitFor();
  };
  const tap = async target => { await visit(target); await target.tap(); };
  const why = async () => {
    await tap(button('Why?'));
    const dialog = page.getByRole('dialog');
    await dialog.waitFor();
    const more = dialog.getByRole('button', { name: 'Next part' });
    for (let i=0; i<10 && await more.isVisible(); i++) await more.tap();
    assert.equal(await dialog.getByRole('button', { name: 'Back to lesson' }).count(), 0, 'a mock is not a lesson');
    await dialog.getByRole('button', { name: 'Back to answer' }).tap();
    await dialog.waitFor({ state: 'hidden' });
  };
  const checkChoice = async (option, right) => {
    const answer = option.options.find(o => !!o.correct === right);
    await tap(page.getByRole('radio', { name: answer.label, exact: true }));
    await tap(button('Check'));
  };
  try {
    await page.addInitScript(data => {
      if (sessionStorage.seeded) return;
      for (const [k,v] of Object.entries(data)) localStorage.setItem(k, JSON.stringify(v));
      sessionStorage.seeded = 'yes';
    }, seed);
    await page.goto(new URL('/revise', origin).href);
    await button('Review past work').tap();
    await button('More').tap();
    await button(/^Mock set. 10 questions \+ 1 exam card/).tap();
    await page.waitForURL(/\/practice\/mock/);
    for (let i=0; i < (early ? 2 : 10); i++) {
      const { key, screen } = items[i];
      label = key;
      await page.getByText((i + 1) + ' of 11', { exact: true }).waitFor();
      if (screen.kind === 'response') {
        const input = page.getByRole('textbox').last();
        await visit(input);
        await input.fill(screen.id === 'cp1-raw-g' ? '9.8 m/s²' : screen.answer.value + ' ' + screen.answer.unit);
        await tap(button('Check answer'));
      } else {
        assert.equal(screen.kind, 'choice');
        await checkChoice(screen, i !== 1);
      }
      await visit(button('Continue'));
      const checkpoint = await draft();
      assert.equal(checkpoint.checked.length, i + 1);
      assert.equal(checkpoint.checked.at(-1).key, key);
      assert.equal(checkpoint.checked.at(-1).o, i === 1 ? 'revealed' : 'independent');
      if (i === 1) await why();
      assert.deepEqual(await read('memory/v1'), memory);
      await button('Continue').tap();
    }

    if (early) {
      label = 'finish early';
      await button('Leave the practice').tap();
      await button('Keep going').tap();
      await page.getByRole('dialog').waitFor({ state: 'hidden' });
      await button('Leave the practice').tap();
      await button('End set').tap();
    } else {
      label = 'exam gradient';
      const [a, b, c] = items[10].screen.parts;
      await checkChoice(a, true);
      await visit(button('Next part'));
      assert.deepEqual((await draft()).checked.at(-1).mark, [1,1]);
      await page.reload();
      await button('Continue practice').tap();
      label = 'exam signed areas';
      await tap(button(b.build.chips.find(x => x.id === 'east-area').label));
      await tap(button(b.build.chips.find(x => x.id === 'negative-sign').label));
      await tap(button('Check'));
      await visit(button('Next part'));
      assert.deepEqual((await draft()).checked.at(-1).mark, [1,2]);
      await why();
      await button('Next part').tap();
      label = 'exam distance';
      await checkChoice(c, true);
      await visit(button('Continue'));
      assert.deepEqual((await draft()).checked.at(-1).mark, [1,1]);
      await page.reload();
      await button('See result').tap();
    }
    label = 'summary';
    await page.getByRole('heading', { name: early ? '1 of 2 right first time' : '11 of 13 right first time' }).waitFor();
    if (early) await page.getByText(/11 unanswered/).waitFor();
    else {
      await page.getByText(/6 of 7 marks/).waitFor();
      await page.getByText('on scored items', { exact: true }).waitFor();
      await page.getByText('10 questions + 3 exam parts', { exact: true }).waitFor();
      await page.getByText(/1 partial/).waitFor();
    }
    await fit();
    await shot(early ? 'early' : 'complete');
    const changed = await read('memory/v1');
    assert.equal(Object.keys(changed.cards).length, 10, 'exam parts do not add practice cards');
    for (let i=0; i<10; i++) {
      assert.equal(changed.cards[items[i].key].n, early && i >= 2 ? 1 : 2);
    }
    assert.deepEqual(await read('streak/v1'), early ? seed['streak/v1'] : {days:[previous,today]});
    assert.deepEqual(await read('finished/v1'), done);
    assert.equal(await draft(), null);
    await button('Done').tap();
    if (early) await page.getByRole('heading', { name: 'More past work' }).waitFor();
    else await page.getByRole('heading', { name: 'Practice', exact: true }).waitFor();
    assert.deepEqual(errors, []);
    assert.deepEqual(flags, []);
    console.log('PASS', width, colorScheme, early ? '2 checked, stayed then ended early' : '10 + 3 exam parts, Why twice, partial credit, two reloads', seen, 'measurements', flips, 'page turns');
  } catch (e) {
    await shot('issue');
    console.error(label, flags, errors, (await page.locator('body').innerText()).slice(0,410));
    throw e;
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM || undefined});
  try {
    for (const early of [false,true]) await run(browser, 320, 568, 'dark', early);
    for (const early of [false,true]) await run(browser, 390, 844, 'light', early);
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
