// Start Expo with EXPO_PUBLIC_REBOUND_PILOT=1. Resume before the last exam card.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { lessons } from '../../src/content/lessons.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2]);
assert(['127.0.0.1', 'localhost'].includes(origin.hostname));
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
const p = await ctx.newPage();
const card = p.getByTestId('rebound-practice');
const tap = async name => {
  await p.waitForTimeout(300);
  await p.getByRole('button', { name, exact: typeof name === 'string' }).filter({visible:true}).first().tap();
};
const shot = async name => {
  await card.scrollIntoViewIfNeeded();
  await p.waitForTimeout(250);
  if (process.env.QA_SHOTS) await p.screenshot({path: process.env.QA_SHOTS + '/' + name + '.png'});
};
p.setDefaultTimeout(6500);
try {
  const index = itemsOf(lessons.momentum).findIndex(i => i.screen?.id === 'rebound');
  assert(index > 0);
  await p.addInitScript(state => {
    if (sessionStorage.started) return;
    sessionStorage.started = 'yes';
    localStorage.setItem('app-tour/v2','done');
    localStorage.setItem('profile/v1',JSON.stringify({exam:'2027-05',onboarded:true}));
    localStorage.setItem('prefs/v1',JSON.stringify({mode:'system', sound:false,haptics:false}));
    localStorage.setItem('progress/v2/momentum',JSON.stringify({v:2, lessonId:'momentum',state,updatedAt:Date.now()}));
  }, {...startState, index, outcomes:{skaters:'independent','drop-error':'independent',tennis:'independent'}});
  await p.goto(new URL('/lesson/momentum?from=learn', origin).href, {timeout:60000});
  for (const name of [/^0.50 kg/, /^\+0.6 m/, /^\+1.4 m/, 'Check', 'Next part',
    /Before, p/, /After, it/, /Δp = final/, /The size,/, 'Check', 'Continue', 'View results']) await tap(name);
  await card.getByText('Direction after impact').waitFor();
  await shot('review');
  await tap('Explain the sign');
  await card.getByText(/still 0.6/).waitFor();
  await tap('Try another rebound');
  await shot('retry');
  const before = await p.evaluate(() => localStorage['runs/v1/momentum']);
  assert.deepEqual(JSON.parse(before).at(-1).wrong['rebound.a'], ['plus']);
  await p.setViewportSize({ width: 320, height: 640 });
  await p.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await p.goto(new URL('/me',origin).href);
  await p.getByTestId('me-topic-label-momentum-moments').tap();
  await p.getByTestId('me-result-momentum').tap();
  await card.getByText('Ball at a wall').waitFor();
  await p.reload();
  await p.addStyleTag({ content: '*{-webkit-text-size-adjust:150%!important;text-size-adjust:150%!important}' });
  await card.getByText('−4', {exact:true}).waitFor();
  await shot('narrow');
  assert(await card.evaluate(node => node.scrollWidth <= node.clientWidth + 1));
  for (const radio of await card.getByRole('radio').all()) {
    const box = await radio.boundingBox();
    assert(box.width >= 44 && box.height >= 44);
  }
  await card.getByText('−4', {exact:true}).tap();
  await card.getByText('Check',{exact:true}).tap();
  await card.getByText(/On your own/).waitFor();
  await shot('result');
  await p.clock.setFixedTime(new Date(Date.now()+604801000));
  await p.reload();
  await tap('Try the weekly check');
  await shot('transfer');
  await card.getByText('−1',{exact:true}).tap();
  await tap('Check');
  await card.getByText('A vertical catch · On your own').waitFor();
  assert.equal(await p.evaluate(() => localStorage['runs/v1/momentum']),before);
  // A separate learner state after opting out of guided practice, with no pilot history.
  await p.evaluate(() => {
    const at = JSON.parse(localStorage['runs/v1/momentum']).at(-1).at;
    localStorage.removeItem('progress/wph11/rebound/v1');
    localStorage['progress/second-look/v1'] = JSON.stringify({
      v: 2, reviewed: { 'momentum/rebound.a': at }, closed: {}, attempts: {}, used: {},
    });
  });
  await p.reload();
  await p.getByText('Review formula card', { exact: true }).waitFor();
  assert.equal(await card.count(), 0);
  assert.equal(await p.evaluate(() => localStorage['runs/v1/momentum']), before);
  console.log('Rebound, Me, reload, weekly transfer and dismissal passed');
} catch (error) {
  console.error((await p.locator('body').innerText()).slice(-550));
  throw error;
} finally { await browser.close(); }
