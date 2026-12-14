import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lessons } from './lessons.ts';
import { checkMeasurement, responseMissCue } from '../session/measurement.ts';
import { itemsOf, parseProgress, startState } from '../session/logic.ts';
import { questionIds } from './types.ts';
import { bankOf } from '../practice/bank.ts';

// Recalculate using the givens on screen, not the implementation's helpers.
const transfers = [
  ['free-body', 'sign-cables', 84 / (2 * 0.6 / 1), 'N', 42],
  ['f-ma', 'mars-lift', (22.5 - (11.1 / 3) * 5) / 5, 'm/s²', 4.5],
  ['normal-reaction', 'lift-log', 3 / ((565.5 - 50 * 9.81) / 50), 's', -2],
  ['terminal-velocity', 'drag-load', 8 * Math.sqrt(9 / (2 * 2)), 'm/s', 18],
] as const;
for (const [id, key, answer, unit, pitfall] of transfers) {
  test(id + ': an unprompted measurement before the check, with a specific second try', () => {
    const lesson = lessons[id];
    const step = lesson.story.at(-1);
    assert.ok(step?.kind === 'response' && step.id === key, 'ask for a fresh numerical answer, without chips');
    assert.ok('value' in step.answer);
    assert.ok(step.fig?.kind === 'particle' && step.fig.study === key, 'draw the new apparatus');
    assert.ok(checkMeasurement(answer.toFixed(2) + ' ' + unit, step.answer));
    assert.ok(!checkMeasurement(String(answer), step.answer), 'unit is required');
    assert.ok(!checkMeasurement(pitfall + ' ' + unit, step.answer));
    const miss = responseMissCue(step, pitfall + ' ' + unit);
    assert.ok(miss && miss !== step.hint);
    assert.equal(responseMissCue(step, answer.toFixed(2) + ' ' + unit), undefined);
    assert.ok(!step.prompt.includes(' = ' + answer.toFixed(2)), 'no visible solution');
    assert.ok(bankOf([id]).some(item => item.screen.id === key), 'standalone in Practice');
    assert.equal(lesson.progressRevision, 1);
    const old = lesson.resumeFrom;
    assert.ok(old && old.revision === undefined);
    const i = lesson.story.length - 1;
    const tail = old.indices.at(-1);
    assert.equal(tail, itemsOf(lesson).length);
    assert.equal(old.indices.includes(i), false, 'no previous index stands for the new question');
    const graded = lesson.skillCheck.flatMap(questionIds);
    const state = { ...startState, index: old.indices.length - 1, finished: true, outcomes: Object.fromEntries(graded.map(q => [q, 'assisted'])) };
    const migrated = parseProgress(JSON.stringify({ v: 2, lessonId: id, state }), lesson);
    assert.ok(migrated && migrated.state.finished);
    assert.deepEqual(migrated.state.outcomes, state.outcomes);
    assert.equal(migrated.state.outcomes[key], undefined);
    const draft = { ...startState, index: i, picks: { [key]: 'partial' }, wrong: { [key]: ['first miss'] } };
    assert.deepEqual(parseProgress(JSON.stringify({ v: 2, lessonId: id, revision: 1, state: draft }), lesson)?.state, draft);
  });
}

test('force predictions remain unspoiled; the playback of the landing and canopy follows the graph choices', () => {
  const towing = lessons['f-ma'].story;
  const coupling = towing.find(s => s.id === 'coupled');
  assert.ok(coupling?.kind === 'text' && coupling.fig?.kind === 'pulley' && coupling.fig.forces && !coupling.fig.accel);
  assert.ok(towing.indexOf(coupling) < towing.findIndex(s=>s.id==='lab-a'));
  const check = towing.find(s=>s.id==='coast');
  assert.ok(check?.kind === 'text' && check.fig?.kind === 'pulley' && check.fig.at === 'landed' && check.fig.play);
  assert.ok(towing.indexOf(check)>towing.findIndex(s=>s.id==='lab-graph'));
  const falling = lessons['terminal-velocity'].story;
  const comparison = falling.find(s=>s.id==='opening-run');
  assert.ok(comparison?.kind === 'text' && comparison.fig?.kind === 'fall' && comparison.fig.graph && comparison.fig.play);
  assert.ok(falling.indexOf(comparison)>falling.findIndex(s=>s.id==='chute-graph'));
});
