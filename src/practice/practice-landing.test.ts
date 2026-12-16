import { test } from 'node:test';
import assert from 'node:assert/strict';
import { firstMix, mixView, moveMix, readMix, writeMix } from './mixed-review.ts';
import { hasMixedReview, practiceLanding } from './practice-landing.ts';

const two = new Set(['average-speed', 'distance-direction']);
const empty = firstMix(two, new Set(), 'started')!;
const draft = moveMix(empty, { type: 'pick', index: 0 });
const wrong = moveMix(empty, { type: 'pick', index: (mixView(empty).item.method.correct + 1) % 3 });
const hint = moveMix(wrong, { type: 'check' });
const retry = moveMix(hint, { type: 'advance' });
const good = moveMix(empty, { type: 'pick', index: mixView(empty).item.method.correct });
const settled = moveMix(good, { type: 'check' });
const checkedCases = [draft, hint, retry, settled, moveMix(settled, { type: 'advance' })];
let complete = empty;
while (complete.stage !== 'complete') {
  const { item, phase } = mixView(complete);
  const picked = moveMix(complete, { type: 'pick', index: item[phase].correct });
  complete = moveMix(moveMix(picked, { type: 'check' }), { type: 'advance' });
}

const land = (options: Partial<Parameters<typeof practiceLanding>[0]> = {}) => practiceLanding({
  finished: two, stored: null, activeFresh: false, hasFresh: true, ...options,
});

test('Fresh retains priority over an empty, completed, unavailable or retired Mixed record', () => {
  for (const stored of [null, empty, complete, { ...draft, lessonIds: ['retired'] }]) {
    const landing = land({ stored });
    assert.equal(landing.primary, 'fresh');
    assert.equal(landing.resumeMix, false);
  }
  assert.equal(land({ stored: complete }).mix, complete);
  assert.equal(land({ stored: draft, finished: new Set(['average-speed', 'momentum']) }).mix, null);
  assert.equal(land({ stored: draft, finished: new Set(['average-speed', 'retired']) }).primary, 'fresh');
});

test('actual saved selections and checked, retry or settled parts retain precedence without creating credit', () => {
  for (const valid of checkedCases) {
    const stored = readMix(writeMix(valid))!;
    const bytes = writeMix(stored);
    assert.deepEqual(land({ stored }), { primary: 'mixed', mixCount: 2, mix: stored, resumeMix: true });
    assert.equal(land({ stored, activeFresh: true }).primary, 'fresh');
    assert.equal(land({ stored, freshHub: true }).primary, 'fresh');
    assert.equal(land({ stored, freshHub: true, hasFresh: false }).primary, 'mixed');
    assert.equal(writeMix(stored), bytes);
  }
});

test('exhaustion offers Mixed only after two real registered cases and retains prior results', () => {
  for (const finished of [new Set<string>(), new Set(['average-speed']), new Set(['average-speed', 'retired'])]) {
    assert.equal(hasMixedReview(finished), false);
    assert.equal(land({ finished, hasFresh: false }).primary, 'learn');
  }
  assert.equal(hasMixedReview(two), true);
  assert.equal(land({ hasFresh: false }).primary, 'mixed');
  assert.equal(land({ hasFresh: false, stored: empty }).resumeMix, false);
  assert.equal(land({ hasFresh: false, stored: complete }).mix, complete);
  assert.equal(land({ hasFresh: false, activeFresh: true, stored: draft }).primary, 'fresh');
});
