const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const url = new URL(process.argv[2] || 'http://localhost:8117/pilot/routes');
assert(['localhost', '127.0.0.1'].includes(url.hostname));
async function run(browser, mode, width) {
  const context = await browser.newContext({
    viewport: { width, height: width === 320 ? 568 : 844 },
    hasTouch: true,
    reducedMotion: 'reduce',
  });
  try {
    const p = await context.newPage(),
      errors = [];
    p.setDefaultTimeout(7500);
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 200));
    });
    const label = (text) => p.getByText(text, { exact: true }).filter({ visible: true }).first();
    const tap = async (text) => {
      await label(text).tap();
    };
    const answer = async (s) => {
      await p.getByRole('textbox').fill(s);
      await tap('Check');
    };
    await p.goto(url.href);
    await tap('The rebound');
    await tap(mode === 'Support' ? 'They tie' : 'The one that bounces');
    await tap(mode);
    await tap('Compare the exits');
    await tap(mode === 'Challenge' ? 'Try the check' : 'Try it');
    if (mode === 'Support') {
      await answer('+4');
      await tap('Initial minus final');
      await answer('−4');
      await label('Corrected with help').waitFor();
      await tap('New example');
      await answer('8');
    } else if (mode === 'Full') await answer('-4');
    if (mode !== 'Challenge') await tap('Next check');
    const input = p.getByRole('textbox');
    await input.fill('-5.');
    await tap('Practice preferences');
    await tap('A few minutes');
    await tap('Forget predictions');
    await p.waitForFunction(
      () => JSON.parse(localStorage.getItem('pilot/routes/v1')).runs.momentum.prediction === undefined,
    );
    await p.reload();
    await input.waitFor();
    assert.equal(await input.inputValue(), '-5.');
    await answer('-5,2');
    await tap('Results');
    await label('Correct independently').waitFor();
    assert.equal(await label('New check').count(), 0);
    await p.clock.setFixedTime(new Date(Date.now() + 8 * 86400000));
    await p.reload();
    await tap('New check');
    await answer('+3.9');
    await tap('Results');
    await tap('All practice');
    await tap('A moving cart');
    await tap('Skip prediction');
    await tap('Challenge');
    await tap('Try the check');
    await answer('-3');
    await tap('Results');
    await label('Correct independently').waitFor();
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.deepEqual(errors, []);
    console.log(mode, width, 'passed');
  } finally {
    await context.close();
  }
}
async function sweep(browser, mode) {
  const { blocks } = await import('../../src/content/route-lab.ts');
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    colorScheme: mode === 'Support' ? 'dark' : 'light',
    reducedMotion: 'reduce',
  });
  try {
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.setDefaultTimeout(9000);
    const text = (s) => p.getByText(s, { exact: true }).filter({ visible: true }).last();
    const go = async (s) => {
      const el = p.getByRole('button', { name: s, exact: true }).last();
      await el.waitFor();
      await el.focus();
      await p.keyboard.press('Enter');
    };
    const answer = async (task) => {
      await p.getByRole('textbox').fill(String(Number(task[2].toPrecision(12))));
      await go('Check');
      await text('Correct on the first attempt').waitFor();
    };
    await p.goto(new URL('../revise', url).href);
    await text('Try a prediction').click();
    await text('The rebound').waitFor();
    if (mode === 'Support') await p.addStyleTag({ content: 'div[dir="auto"],input{font-size:26px!important}' });
    for (const b of blocks) {
      await go(b.title);
      await go('Skip prediction');
      await go(mode);
      if (mode !== 'Challenge') {
        await go('Try it');
        await answer(b.practice);
        await go('Next check');
      } else await go('Try the check');
      await answer(b.final);
      await go('Results');
      await text('Correct independently').waitFor();
      await go('All practice');
    }
    assert.deepEqual(errors, []);
    console.log(mode, '28 routes passed');
  } catch (e) {
    console.error(mode, (await p.locator('body').innerText()).slice(0, 200));
    throw e;
  } finally {
    await p.close();
  }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME });
  try {
    if (process.env.SWEEP)
      return await Promise.all(['Full', 'Support', 'Challenge'].map((m) => sweep(browser, m)));
    await Promise.all(['Support', 'Full', 'Challenge'].map((m, i) => run(browser, m, [320, 390, 1240][i])));
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
