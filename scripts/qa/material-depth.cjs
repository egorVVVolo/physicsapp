// Run four ungraded measurement decisions, including a wrong answer and a
// return to the apparatus, in the real Expo phone player.
const assert = require('node:assert/strict');
const { chromium, devices } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { open, find, press, settle } = require('./material-player.cjs');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8496');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(origin.hostname));
const trials = [
  {
    id:'hooke', key:'graph', label:'Load on the spring',
    initial:/Optical mark at 8.0 cm.*Not aligned/,
    probes:[['ArrowRight ArrowRight','4',/Aligned after settling/]],
    wrong:'3.0 N', cue:/6.0\s+cm of stretch/, right:'4.0 N', reason:/0.080\s+m beyond the unloaded end/,
  },
  {
    id:'young', key:'press', label:'Original end area',
    initial:/Shortening 0.040 mm.*Too much travel/,
    probes:[['ArrowRight','75',/Shortening 0.027 mm.*Fits/],['ArrowRight','100',/Shortening 0.020 mm.*Fits/]],
    wrong:'100 mm²', cue:/try the next narrower block/i, right:'75 mm²', reason:/the stiffness k doubles/i,
  },
  {
    id:'material-graphs', key:'unload-samples', label:'Peak load on a fresh strip',
    initial:/fresh strip at 3 N.*After unloading the extension is 0.00 mm/,
    probes:[['ArrowRight','3.5',/fresh strip at 3.5 N.*After unloading the extension is 0.00 mm/],
      ['ArrowRight','4',/fresh strip at 4 N.*After unloading the extension is 0.20 mm/]],
    wrong:'Exactly 3.5 N', cue:/any loads between/, right:'3.5 N or above, below 4.0 N',
    reason:/fresh test at 3.75\s+N/,
  },
  {
    id:'strain-energy', key:'graph', label:'Squash of the spring',
    initial:/Total work 0\.180 J.*Last centimetre 0\.100 J/,
    probes:[['ArrowRight ArrowRight','4',/Total work 0\.320 J.*Last centimetre 0\.140 J/],
      ['ArrowRight ArrowRight','5',/Total work 0\.500 J.*Last centimetre 0\.180 J/]],
    prompt:/0\.140\s+J.*0\.180\s+J.*2\s+N/,
    wrong:'They take equal work', cue:/What about the force/, right:'From 4 to 5 cm',
    reason:/0\.07\s+J.*0\.09\s+J/,
  },
  {
    id:'strain-energy', key:'mean-push', label:'Travel from equal push to equal compression',
    initial:/Same final push.*A stores more.*A: 3.0 cm, final push 12 N, work 0.18 J.*B: 1.5 cm, final push 12 N, work 0.090 J/,
    probes:[['End','100',/Same compression.*B stores more.*A: 3.0 cm, final push 12 N, work 0.18 J.*B: 3.0 cm, final push 24 N, work 0.36 J/]],
    wrong:'Only the final push matters.', cue:/compare both triangle widths/i,
    right:'Same push: A compresses farther. Same travel: B needs a bigger push.', reason:/both width and height/,
  },
];

(async () => {
  const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM ? {executablePath:process.env.PLAYWRIGHT_CHROMIUM} : {});
  try {
    for (const [width, height, large] of [[320,568,false],[390,844,false],[320,568,true]]) {
      for (const trial of trials) {
        const {id,key} = trial;
        const context = await browser.newContext({...devices['iPhone SE'],viewport:{width,height},colorScheme:width===320?'dark':'light',reducedMotion:width===320?'reduce':'no-preference',deviceScaleFactor:1});
        try {
          const page = await context.newPage(), errors=[];
          page.on('pageerror', e => errors.push(e.message));
          await open(page, origin, id, key, width===320?'dark':'light');
          if (large) await page.addStyleTag({ content:'div[dir="auto"]{font-size:23px!important;line-height:32px!important}' });
          await settle(page);
          await find(page, page.getByRole('img', {name:trial.initial}));
          const go = page.getByRole('button',{name:'Go to question',exact:true});
          assert.ok(await go.isDisabled());
          const slider = await find(page, page.getByRole('slider', {name:trial.label}));
          for (const [keys,value,result] of trial.probes) {
            for (const key of keys.split(' ')) await slider.press(key);
            assert.equal(await slider.getAttribute('aria-valuenow'),value);
            const figure = page.getByRole('img',{name:result});
            // These named readings update in place as the apparatus settles.
            try { await figure.waitFor({state:'visible', timeout:5000}); }
            catch { await find(page, figure); }
            const box = await figure.boundingBox();
            assert.ok(box.width>=170 && box.x>=-1 && box.x+box.width<=width+1,id+'/'+key+' diagram');
            if (process.env.MATERIAL_SHOTS) {
              await page.screenshot({path:process.env.MATERIAL_SHOTS+'/'+id+'-'+width+(large?'-large':'')+'-'+value+'.png'});
            }
            await find(page, slider);
          }
          await press(page,go);
          if (id === 'strain-energy' && key === 'graph') {
            // Transfer to the new 2 N/cm spring; selections aren't checked until Check strip.
            await find(page, page.getByRole('img', { name: /from 6 to 8 newtons.*8 to 10 newtons/ }));
            const check = page.getByRole('button', { name:'Check strip', exact:true });
            assert.ok(await check.isDisabled());
            await press(page,'Equal'); await press(page,check);
            assert.equal(await page.getByTestId('button-verdict').innerText(),'Not quite');
            await press(page,'Back to the model'); await find(page,slider);
            assert.equal(await slider.getAttribute('aria-valuenow'),'5');
            await press(page,go); await press(page,'4–5 cm'); await press(page,check);
            assert.equal(await page.getByTestId('button-verdict').innerText(),'Correct');
            await press(page,'Why?'); await find(page,page.getByText(trial.reason));
            assert.equal(await page.evaluate(()=>JSON.parse(localStorage['progress/v2/strain-energy']).state.outcomes.graph), undefined);
            await press(page,'Continue'); assert.deepEqual(errors,[]);
            console.log('PASS',id,key,width,large?'large':'regular'); continue;
          }
          if (trial.prompt) await find(page, page.getByText(trial.prompt));
          const option = name => page.getByRole('radio',{name,exact:true});
          const next = page.getByRole('button',{name:'Continue',exact:true});
          assert.ok(await (await find(page,next)).isDisabled());
          await press(page, option(trial.wrong));
          await find(page, page.getByText(trial.cue));
          if (id === 'hooke' && key === 'graph') {
            // Wrong predictions can now be tested directly with the stamped footer.
            const retry = await find(page,'Back to the model');
            assert.ok(await retry.isEnabled());
            assert.equal(await retry.getByTestId('button-verdict').innerText(),'Not quite');
          } else {
            assert.ok(await (await find(page,next)).isDisabled());
          }
          await press(page, 'Back to the model');
          await find(page, slider);
          assert.equal(await slider.getAttribute('aria-valuenow'),trial.probes.at(-1)[1]);
          await press(page,go);
          await press(page, option(trial.right));
          await find(page, page.getByText(trial.reason));
          assert.ok(await (await find(page,next)).isEnabled());
          const completed = await page.evaluate(id=>JSON.parse(localStorage['progress/v2/'+id]).state.outcomes,id);
          assert.equal(completed[key],undefined,'Trial feedback must not create a grade');
          assert.deepEqual(errors,[]);
          await press(page,next);
          console.log('PASS',id,key,width,large?'large':'regular');
        } finally { await context.close(); }
      }
    }
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
