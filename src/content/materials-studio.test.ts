import { test } from 'node:test';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { lessons } from './lessons.ts';
import { materialsDisplay } from './materials-display.ts';
import { bankOf } from '../practice/bank.ts';
import { itemsOf, parseProgress, startState } from '../session/logic.ts';
import { checkMeasurement, responseMissCue } from '../session/measurement.ts';
import { skillCheckScore } from '../session/breakdown.ts';
import { questionIds } from './types.ts';

// Independent snapshots of the unversioned app, before the studio trials.
// An empty slot is the Skill check break, not an item to remove.
const legacy: Record<string, string> = {
  hooke: 'intro hook stiffness law graph pull error object half hook-again lines transfer / launcher pair-error coils side-by-side',
  young: 'intro hook strain law stress graph material young error cp2 long-thin gradient hook-again / extension elastic-why halved steel-wire',
  'material-graphs': 'intro hook elastic-sort elastic points elastic-limit uts ductile brittle load release left-strain hook-again / breaking unloading describe copper-wire',
  'strain-energy': 'intro hook energy work graph formula curve softer times hook-again error chain / stretch wire-error band ball-up wire-test',
};
for (const [id, old] of Object.entries(legacy)) {
  test(id + ': every unversioned v2 screen, end marker, retry, exam mark and draft still restores its own evidence', () => {
    const lesson = lessons[id];
    assert.equal(lesson.progressRevision, 1);
    const items = itemsOf(lesson);
    const before = [...old.split(' '), 'end'];
    const now = [...items.map(item => item.kind === 'screen' ? item.screen.id : '/'), 'end'];
    assert.equal(lesson.resumeFrom?.indices.length, before.length);
    const exam = lesson.skillCheck.at(-1)!;
    assert.ok(exam.kind === 'examCard');
    const key = exam.id + '.a';
    for (const [index, screen] of before.entries()) {
      const state = { ...startState, index, activeMs: 45678, finished: screen === 'end',
        outcomes: { [key]: 'assisted' as const }, marks: { [key]: [1,2] as [number,number] },
        wrong: { [key]: ['old-chip'] }, picks: { hook: 'unsure', ...(screen === 'wire-test' ? { 'wire-test': '{"v":1}' } : {}) } };
      const resume = parseProgress(JSON.stringify({ v: 2, lessonId: id, updatedAt: 12, state }), lesson);
      assert.ok(resume, screen);
      assert.equal(now[resume.state.index], screen);
      assert.equal(resume.revision, 1);
      assert.deepEqual(resume.state, { ...state, index: now.indexOf(screen) });
      assert.deepEqual(skillCheckScore(lesson, resume.state), skillCheckScore(lesson, state));
      assert.deepEqual(Object.keys(resume.state.outcomes), [key]);
      assert.deepEqual(parseProgress(JSON.stringify(resume), lesson), resume);
    }
    assert.equal(parseProgress(JSON.stringify({ v: 2, revision: 99, lessonId: id, state: startState }), lesson), null);
  });
}
const trials = [
  ['hooke', 'zero-mark', 'bumper-test', 15 + (15 - 6) * (90 - 80) / (105 - 90), 'N', 6],
  ['young', 'press', 'micrometer', 19600 * 2 / (Math.PI * (0.25e-3) ** 2) / 1e9, 'GPa', 50],
  ['material-graphs', 'unload-samples', 'failure-stress', 150 / 0.6, 'MPa', 350],
  ['strain-energy', 'mean-push', 'strip-estimate', 0.02 * (1.5 + 4 + 5.5), 'J', 0.18],
] as const;
for (const [id, trial, task, expected, unit, mistake] of trials) {
  test(id + ': handle real evidence, then enter an independent measurement with units, not an option', () => {
    const lesson = lessons[id];
    const lab = lesson.story.find(s => s.id === trial);
    const question = lesson.story.find(s => s.id === task);
    assert.ok(lab?.kind === 'explore' && question?.kind === 'response');
    assert.ok(lesson.story.indexOf(lab) < lesson.story.indexOf(question));
    assert.deepEqual(questionIds(lab), []);
    assert.deepEqual(questionIds(question), [task]);
    assert.ok(question.fig && 'unit' in question.answer);
    assert.equal(question.answer.unit, unit);
    assert.ok(Math.abs(question.answer.value - expected) < 1e-8);
    assert.ok(checkMeasurement(expected + ' ' + unit, question.answer));
    assert.equal(checkMeasurement(String(expected), question.answer), false);
    assert.equal(checkMeasurement(mistake + ' ' + unit, question.answer), false);
    assert.notEqual(responseMissCue(question, mistake + ' ' + unit), question.hint);
    assert.ok(bankOf([id]).find(i => i.key === id + '/' + task));
  });
}
test('Young: the radius reference lets a learner estimate the modulus without evaluating π in their head', () => {
  const raw = lessons.young.story.find(q => q.id === 'micrometer');
  assert.ok(raw?.kind === 'response' && 'unit' in raw.answer);
  // Practice hashes even punctuation. Keep the existing bank item intact.
  assert.equal(createHash('sha256').update(JSON.stringify(raw)).digest('hex'),
    '4b0613801512a1cf33c326937ea1e602a82e6dc81e2e9bf6fa882a4c540224e7');
  const s = materialsDisplay('young', raw);
  assert.ok('unit' in s.answer);
  assert.equal(s.answer, raw.answer);
  assert.equal(s.fig, raw.fig);
  assert.doesNotMatch(s.prompt, /0\.49|0\.51|200/);
  const ref = s.prompt.replaceAll('\u00a0', ' ').match(/0\.25 mm.*?(\d\.\d+) × 10⁻⁷ m²/);
  assert.ok(ref);
  const area = Number(ref[1]) * 1e-7;
  assert.ok(Math.abs(Number((Math.PI * (0.25e-3) ** 2).toPrecision(3)) - area) < 1e-15);
  const estimate = Math.round(19600 * 2 / area / 1e9);
  assert.ok(checkMeasurement(estimate + ' GPa', s.answer));
  assert.ok(!checkMeasurement('50 GPa', s.answer));
  assert.match(s.why.replaceAll('\u00a0', ' '), /19 600 ÷ 1\.96/);
});
test('Materials: every reference plate, problem and explanation carries the evidence it uses', () => {
  for (const id of Object.keys(legacy)) {
    const lesson = lessons[id];
    for (const raw of [...lesson.story, ...lesson.skillCheck]) {
      const s = materialsDisplay(id, raw);
      if (s.kind === 'graphPick') continue;
      assert.ok('fig' in s && s.fig, id + '/' + s.id);
    }
  }
});
