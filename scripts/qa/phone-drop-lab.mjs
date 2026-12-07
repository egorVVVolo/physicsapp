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
    page.on('pageerror', e=>console.error(e));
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
      for (let i=0;i<8;i++) {
        if (await target.isVisible()) return;
        if (await turn.isVisible()) await turn.click();
        else await page.waitForTimeout(100);
      }
      await target.waitFor();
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
    const g = dropLineFor([0.20,0.80,1.30].map(h=>measureDrop(h)));
    const gradient = page.getByRole('textbox',{name:'Numerical gradient',exact:true});
    await reach(gradient); await gradient.fill(g.gradient.toFixed(3));
    await visibleAction(button('m/s²'));
    await visibleAction(button('Check gradient'));
    await page.getByText('Estimate g from the gradient',{exact:true}).waitFor({state:'attached'});
    await page.reload();
    const estimate = page.getByRole('textbox',{name:'Numerical estimate of g',exact:true});
    await reach(estimate);await estimate.fill(g.estimate.toFixed(2));
    await visibleAction(button('m/s²'));await visibleAction(button('Check estimate'));
    await reach(page.getByText('Estimate checked',{exact:true}));
    await visibleAction(button('Continue'));
    console.log(`PASS ${width} × ${height} CP1: 3 drops, square time, graph, gradient restored, estimate, Continue`);
    await page.close();
  }
} finally { await browser.close(); }
