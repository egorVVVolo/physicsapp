import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fitMixedQuestion, repeatedMixedNavigation } from './mixed-question-fit.ts';

const standard = {
  room: 520, top: 8, footer: 74, caseRows: [28, 42, 63], caseGap: 6,
  questionRows: [24, 44, 44, 44], questionTop: 10, questionBottom: 8,
  promptGap: 6, choiceGap: 6, phone: true,
};

test('a whole ordinary question does not add a rail or count the footer twice', () => {
  const normal = fitMixedQuestion(standard);
  assert.equal(normal.full, 419);
  assert.equal(normal.split, false);
  assert.equal(fitMixedQuestion({ ...standard, room:419 }).split, false);
  assert.equal(fitMixedQuestion({ ...standard, room:417 }).split, true);
  assert.equal(fitMixedQuestion({ ...standard, room:200, phone:false }).split, false);
});

test('enlarged radio rows move into explicit inner parts without discarding a choice', () => {
  const layout = fitMixedQuestion({
    ...standard, caseRows: [37, 148, 111], questionRows: [148, 92, 92, 92], footer: 94,
  });
  assert.equal(layout.split, true);
  assert.deepEqual(layout.casePages.map(({ from, to }) => [from, to]), [[0, 3]]);
  assert.deepEqual(layout.questionPages.map(({ from, to }) => [from, to]), [[0, 3], [3, 4]]);
  assert.equal(layout.caseRoom - layout.questionRoom, 102, 'Case readings should not pay for Check');
});

test('a tight feedback pane cannot take away space from honest Case readings', () => {
  const first = fitMixedQuestion({ ...standard, room:350, footer:178, questionRows:[156, 74] });
  assert.ok(first.questionPages.length > 1);
  assert.equal(first.casePages.length, 1);
  assert.ok(first.questionPages.every(p => p.height <= first.questionRoom || p.to === p.from + 1));
});

test('only rapid same-point pointers crossing the part/page boundary are ignored', () => {
  const part = { kind: 'part', x: 282, y: 70, at: 400 } as const;
  const page = { ...part, kind: 'page', x: 286, at: 502 } as const;
  assert.equal(repeatedMixedNavigation(part, page), true);
  assert.equal(repeatedMixedNavigation(page, { ...part, at: 550 }), true);
  assert.equal(repeatedMixedNavigation(part, { ...page, x: 250 }), false);
  assert.equal(repeatedMixedNavigation(part, { ...page, y: 82 }), false);
  assert.equal(repeatedMixedNavigation(part, { ...page, at: 670 }), false);
  assert.equal(repeatedMixedNavigation(part, undefined), false);
  assert.equal(repeatedMixedNavigation(part, { ...part, at: 502 }), false);
});
