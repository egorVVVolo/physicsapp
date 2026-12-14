import test from 'node:test';
import assert from 'node:assert/strict';
import { applyWire, parseWireDraft, type WireDraft } from './wire-draft.ts';
import { wireQuestion, wireReadings, wireReview, wireWhy } from './wire-teaching.ts';

const confirm = (d: WireDraft, raw: string) => applyWire(applyWire(d, { raw }), 'check');
const pass = (d: WireDraft, raw: string) => applyWire(confirm(d, raw), 'next');
const worked = (d: WireDraft) => JSON.stringify(wireWhy(applyWire(d, 'why'))).replaceAll('\u00a0', ' ').replaceAll('**', '');

test('the first measurement gives a reference, never a return value or an answer', () => {
  let d = parseWireDraft();
  const question = wireQuestion(d);
  assert.match(question.prompt, /gradient/);
  assert.equal(question.options?.length, 4);
  assert.doesNotMatch(JSON.stringify(question), /through 3 only|plastic|200 GPa|35\.0 mJ|0\.80 mm/);
  assert.equal(wireReview(d), undefined);
  assert.deepEqual(wireWhy(d), []);
  assert.deepEqual(wireReadings(d), [[.2,0],[.7,10],[1.2,20],[1.7,26],[2.2,28]]);
  const checked = confirm(d, '3');
  assert.match(worked(checked), /10, 10, 6, 2/);
  assert.doesNotMatch(worked(checked), /200 GPa|0\.60 mm|19\.6/);
  d = pass(d, '3');
  assert.match(wireQuestion(d).detail, /2\.00 m.*0\.200 mm²/);
  assert.match(worked(confirm(d, '200')), /20 N\/mm/);
  assert.match(worked(confirm(d, '200')), /200 GPa/);
  assert.doesNotMatch(worked(confirm(d, '200')), /35\.0 mJ/);
  d = pass(d, '200');
  assert.match(wireQuestion(d).detail, /straight/);
  const win = worked(confirm(d, '35'));
  assert.match(win, /2\.5.*7\.5.*11\.5.*13\.5.*35\.0 mJ/);
  assert.doesNotMatch(win, /19\.6|15\.4|0\.80|0\.60|plastic/);
  d = pass(d, '35');
  assert.doesNotMatch(worked(confirm(d, 'need')), /19\.6|15\.4|0\.80|0\.60|stays longer/);
  d = pass(d, 'need');
  assert.deepEqual(wireReadings(d), []);
  assert.deepEqual(wireReadings(applyWire(d, 'take')), []);
});

test('explanations separate signed machine work from returned work and length from energy', () => {
  let d = parseWireDraft();
  for (const [answers, take, set, work] of [
    [['3', '200', '35', 'need'], 2, '.6', '19.6'],
    [['4', '80', '14.8', 'need'], 4, '0', '14.8'],
  ] as const) {
    for (const raw of answers) d = pass(d, raw);
    for (let i=0; i<take; i++) d = applyWire(d, 'take');
    d = applyWire(d, 'answer');
    assert.equal(wireReadings(d).length, take + 1);
    const setAnswer = confirm(d, set);
    const setWhy = worked(setAnswer);
    if (d.id === 'U') {
      const shown = applyWire(confirm(d, '0.40'), 'show');
      for (const response of [setAnswer, shown]) {
        assert.match(wireReview(response) ?? '', /Residual extension: \*\*0\.00 mm\*\*\. The dial returns to 0\.40 mm\./);
      }
    }
    assert.match(setWhy, d.id === 'T' ? /0\.80 − 0\.20 = 0\.60 mm/ : /0\.40 − 0\.40 = 0\.00 mm/);
    assert.doesNotMatch(setWhy, /19\.6|15\.4|14\.8/);
    d = pass(d, set);
    assert.match(wireQuestion(d).prompt, /wire|machine/);
    assert.equal(wireReview(d), undefined);
    d = confirm(d, work);
    const why = worked(d);
    if (d.id === 'U') {
      assert.match(wireReview(d) ?? '', /14\.8 mJ back.*T.*U.*retrac/);
    }
    assert.match(why, /machine/);
    assert.match(why, d.id === 'T' ? /−19\.6 mJ/ : /−14\.8 mJ/);
    assert.match(why, d.id === 'T' ? /15\.4 mJ.*not.*heat/ : /straight joins.*between/);
    if (d.id === 'T') {
      assert.match(why, /retrac.*35\.0 mJ/);
      assert.doesNotMatch(why, /14\.8|80 GPa|wire U/);
      d = applyWire(d, 'sample');
    }
  }
});

test('both specimens ask for the displayed zero-load difference without hinting which wire returns fully', () => {
  for (const id of ['T', 'U'] as const) {
    const d: WireDraft = { ...parseWireDraft(), id, stage: 'set' };
    const q = wireQuestion(d);
    assert.match(q.detail, /exact difference/i);
    assert.doesNotMatch(q.detail, /0\.00 mm|0\.60 mm|permanent|returns fully/);
  }
});
