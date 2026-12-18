// Exercise measured evidence in the real lesson player. Requires a local Expo web export and Playwright.
// node scripts/qa/material-assessments.cjs http://127.0.0.1:8240
const assert = require('node:assert/strict');
const { chromium, devices } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8240');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(origin.hostname), 'Use a local export; this test seeds disposable progress.');

const questions = [
  { lesson:'hooke', id:'side-by-side', image:/Two identical vertical spring/, forbidden:/1\.5 newton|1\.5 cm/, picks:['1.5 N','100 N m⁻¹'], exam:true },
  { lesson:'strain-energy', id:'band', image:/Force against extension/, forbidden:/triangle|area|three times/, picks:['3 times as much'], radio:true },
  { lesson:'young', id:'halved', image:/Unloaded samples/, forbidden:/stress|strain|extension|modulus/, picks:['The stress, the strain and the Young modulus'], radio:true },
  { lesson:'material-graphs', id:'breaking', image:/End-on view of a circular copper wire/, forbidden:/radius|area|0\.30/, picks:['3.40 × 10⁸ Pa','0.00060 m'] },
  { lesson:'strain-energy', id:'curve', image:/Rubber-band loading graph/, forbidden:/area|shad/, picks:['Counting squares — The area under the curve, by counting squares'], radio:true, reveal:true },
];

const { open, find, press, settle } = require('./material-player.cjs');
const responseTrials = [
  { lesson:'hooke', id:'bumper-test', wrong:'6 N', right:'21 N' },
  { lesson:'young', id:'micrometer', wrong:'50 GPa', right:'200 GPa' },
  { lesson:'material-graphs', id:'failure-stress', wrong:'350 MPa', right:'250 MPa' },
  { lesson:'strain-energy', id:'strip-estimate', wrong:'0.18 J', right:'0.22 J' },
];

async function transfer(page, q) {
  const screen = page.getByTestId('lesson-step-' + q.lesson + '-' + q.id);
  const state = () => page.evaluate(id => JSON.parse(localStorage['progress/v2/' + id]).state, q.lesson);
  const submit = async (value, label) => {
    const field = await find(page, page.getByRole('textbox', { name:'Value and unit' }));
    await field.fill(value);
    await field.blur();
    await settle(page);
    await press(page, label);
  };
  await submit(q.wrong, 'Check answer');
  const before = await state();
  assert.ok(!before.outcomes[q.id]);
  assert.ok(before.picks[q.id]);
  await page.reload();
  await screen.waitFor({ state:'attached' });
  await settle(page);
  assert.deepEqual((await state()).picks, before.picks);
  await submit(q.right, 'Check again');
  assert.equal((await state()).outcomes[q.id], 'assisted');
  await press(page, 'Why?');
  await page.getByTestId('answer-explanation').waitFor();
  await press(page, 'Back to lesson');
  assert.equal((await state()).outcomes[q.id], 'assisted');
}

async function exercise(browser, q, width, height, mode, motion) {
  const ctx=await browser.newContext({...devices['iPhone SE'],viewport:{width,height},colorScheme:mode,reducedMotion:motion,deviceScaleFactor:1});
  try {
    const page=await ctx.newPage(), errors=[];
    page.on('pageerror', e=>errors.push(e.message));
    await open(page, origin, q.lesson, q.id, mode);
    if (q.right) {
      await transfer(page, q);
      assert.deepEqual(errors, []);
      console.log('PASS', width, q.lesson, q.id, 'retry and reload');
      return;
    }
    const diagram=page.getByRole('img',{name:q.image});
    const check=page.getByRole('button',{name:'Check',exact:true});
    await find(page, diagram);
    const b = await diagram.boundingBox(), body = await page.getByTestId('phone-page-body').boundingBox();
    assert.ok(b.width>190 && b.x>=0 && b.x+b.width<=width+1 && b.y>=0 &&
      b.y+b.height<=body.y+body.height+1, JSON.stringify({b,body,width,q:q.id}));
    const description=await diagram.getAttribute('aria-label');
    await find(page,check);
    assert.ok(await check.isDisabled());
    const footer=await check.boundingBox();
    assert.ok(footer.height>=44 && footer.y+footer.height<=height+1);
    assert.doesNotMatch(description,q.forbidden);
    if(q.reveal) {
      assert.match(description,/line is curved/);
      assert.equal(await page.getByText('Each cell: 2 cm × 1 N = 0.02 J').count(),0);
    }
    for(const name of q.picks) await press(page,page.getByRole(q.radio?'radio':'button',{name,exact:true}));
    await press(page, check);
    if(q.exam) {
      await press(page, 'Next part');
      for(const name of ['3.0 N','0.015 m']) await press(page, name);
      await press(page, check);
      await page.waitForFunction(()=>JSON.parse(localStorage.getItem('progress/v2/hooke')).state.marks['side-by-side.b']?.[0]===1);
      const marks=await page.evaluate(()=>JSON.parse(localStorage.getItem('progress/v2/hooke')).state.marks);
      assert.deepEqual(marks['side-by-side.a'],[2,2]); assert.deepEqual(marks['side-by-side.b'],[1,1]);
    } else {
      await page.waitForFunction(({lesson,id})=>JSON.parse(localStorage.getItem('progress/v2/'+lesson)).state.outcomes[id]==='independent',{lesson:q.lesson,id:q.id});
    }
    if(q.reveal) {
      const caption = 'Each cell: 2 cm × 1 N = 0.02 J';
      const cell = page.getByText(caption, { exact:true });
      // Narrow layouts move the checked figure into the explanation. Larger
      // ones show it in the answer page and reserve the modal for the method.
      const arithmetic = /Each cell is 1\sN × 0\.020\sm = 0\.020\sJ/;
      const showedFigure = (await cell.count()) > 0;
      if (showedFigure) {
        await find(page, cell);
        assert.match(await diagram.getAttribute('aria-label'), /is shaded/);
        assert.match(await page.locator('body').innerText(), arithmetic);
      }
      await press(page, 'Why?');
      const why = page.getByTestId('answer-explanation');
      const method = await why.innerText();
      assert.match(method, /Add full and partial cells under the curve/);
      if (!showedFigure) assert.match(method, arithmetic);
      const next = why.getByRole('button', { name:'Next part' });
      if (await next.isVisible()) {
        await press(page, next);
        await why.getByText(caption, { exact:true }).waitFor();
        assert.match(await why.getByRole('img', { name:q.image }).getAttribute('aria-label'), /is shaded/);
      } else {
        assert.ok(showedFigure, 'The checked area should still be available as evidence');
      }
    }
    assert.deepEqual(errors,[]); console.log('PASS',width,q.lesson,q.id);
  } finally { await ctx.close(); }
}

(async()=>{
  const browser=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM?{executablePath:process.env.PLAYWRIGHT_CHROMIUM}:{});
  try {
    for(const profile of [[320,568,'dark','reduce'],[390,844,'light','no-preference']]) {
      for(const q of [...questions, ...responseTrials]) await exercise(browser,q,...profile);
    }
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
