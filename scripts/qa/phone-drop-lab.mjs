import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { lessons } from '../../src/content/lessons.ts';
import { itemsOf } from '../../src/session/logic.ts';
import { dropLineFor, measureDrop } from '../../src/physics/free-fall-practical.ts';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8493');
assert.ok(['localhost', '127.0.0.1'].includes(origin.hostname));
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const lesson = lessons['measuring-g'];
const index = itemsOf(lesson).findIndex(i => i.kind === 'screen' && i.screen.id === 'experiment');
assert.ok(index >= 0);
try {
  for (const [width, height] of [[320,568], [390,844]]) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
    page.setDefaultTimeout(7500);
    const errors = [];
    page.on('pageerror', e=>errors.push(e.message));
    await page.addInitScript(({ id, revision, index }) => {
      if (sessionStorage.seeded) return;
      sessionStorage.seeded = '1';
      localStorage.setItem('prefs/v1', JSON.stringify({ mode:'system', sound:false, haptics:false }));
      localStorage.setItem('progress/v2/'+id, JSON.stringify({
        v: 2, lessonId:id, revision, updatedAt:1, state:{ index, picks:{}, outcomes:{}, wrong:{}, finished:false, activeMs:1, lastAt:null },
      }));
    }, { id:lesson.id, revision:lesson.progressRevision, index });
    const button = name => page.getByRole('button',{name,exact:true});
    const turn = page.getByTestId('phone-page-next').getByRole('button');
    async function reach(target) {
      await page.getByRole('button',{name:'Close the lesson',exact:true}).waitFor();
      await page.evaluate(() => document.fonts.ready);
      // Frame measures children *after* render. During the first frame a control
      // on a later part can look visible, then disappear while Playwright clicks.
      // Test the real Next/Back navigation, not a stale pre-pagination rectangle.
      const fit = () => page.waitForFunction(() => {
        const node = document.querySelector('[data-testid="phone-page-body"]');
        return node && node.clientHeight > 0 && node.scrollHeight <= node.clientHeight + 3;
      });
      const back = page.getByTestId('phone-page-back');
      for (let attempt=0;attempt<3;attempt++) {
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        if (!await target.isVisible()) {
          for (let i=0;i<10 && await back.isVisible() && await back.isEnabled();i++) await back.click();
        }
        for (let i=0;i<12 && !await target.isVisible();i++) {
          if (await turn.isVisible()) await turn.click(); else await page.waitForTimeout(100);
        }
        await target.waitFor(); await fit();
        if (await target.isVisible()) return;
      }
      assert.fail('control not reachable on a measured phone page');
    }
    const visibleAction = async target=>{
      await reach(target);
      const box = await target.boundingBox();
      assert.ok(box && box.height>=44 && box.y+box.height<=height+1,'an action must remain visible on its page');
      await target.click();
    };
    await page.goto(new URL('/lesson/'+lesson.id,origin).href);
    for (const h of [0.20,0.80,1.30]) {
      await visibleAction(button(h.toFixed(2)+' m'));
      await visibleAction(button('Release the ball'));
      await button('Reading recorded').waitFor();
    }
    await visibleAction(button('Plot readings'));
    await visibleAction(button(measureDrop(1.30).timeSquared.toFixed(4)+' s²'));
    // The plotting instruction now belongs to the plotted evidence, not the pre-drop introduction.
    await reach(page.getByRole('img',{name:/Drop height in metres against time squared in seconds squared/}));
    const g = dropLineFor([0.20,0.80,1.30].map(h=>measureDrop(h)));
    const gradient = page.getByRole('textbox',{name:'Numerical gradient',exact:true});
    await reach(gradient); await gradient.fill(g.gradient.toFixed(3));
    await visibleAction(button('m/s')); // right number, wrong dimension
    await visibleAction(button('Check gradient'));
    await reach(page.getByText(/Divide those units/));
    await reach(button('Show gradient'));
    await visibleAction(button('m/s²'));
    await visibleAction(button('Check gradient'));
    await page.getByRole('textbox',{name:'Numerical estimate of g',exact:true}).waitFor({state:'attached'});
    await page.reload();
    const estimate = page.getByRole('textbox',{name:'Numerical estimate of g',exact:true});
    await reach(estimate); await estimate.fill(g.gradient.toFixed(3));
    await visibleAction(button('m/s²')); await visibleAction(button('Check estimate'));
    await reach(page.getByText(/That is the gradient, not g/));
    // A real miss keeps its explanation. Changing either the text or the unit
    // must not turn a reload into a free check of the next draft.
    await page.reload();
    await reach(page.getByText(/That is the gradient, not g/));
    await reach(button('Show worked estimate'));
    await reach(estimate); await estimate.fill('1,2');
    for (const unit of ['m/s²', 'm/s']) {
      if (unit === 'm/s') await visibleAction(button(unit));
      await page.waitForFunction(unit => {
        const state = JSON.parse(localStorage.getItem('progress/v2/measuring-g')).state;
        const draft = JSON.parse(state.picks.experiment);
        return draft.entry === '1,2' && draft.unit === unit;
      }, unit);
      await page.reload(); await reach(estimate);
      assert.equal(await estimate.inputValue(), '1,2');
      assert.equal(await page.getByText(/Divide those units|That is the gradient|The coefficient of/).count(), 0,
        'An unsubmitted edit was evaluated on reload: ' + unit);
      await reach(button('Show worked estimate'));
    }
    await visibleAction(button('Check estimate'));
    await reach(page.getByText(/Divide those units/));
    await visibleAction(button('m/s²'));
    await reach(estimate); await estimate.fill(g.estimate.toFixed(2));
    await visibleAction(button('Check estimate'));
    await reach(page.getByText('Estimate checked',{exact:true}));
    await visibleAction(button('Continue'));
    assert.deepEqual(errors, []);
    console.log(`PASS ${width} × ${height} CP1: 3 drops, square time, graph, wrong unit, gradient restored, gradient/g retry, Continue`);
    await page.close();
  }
} finally { await browser.close(); }
