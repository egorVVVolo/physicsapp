import assert from 'node:assert/strict';
import test from 'node:test';
import { lessons } from './lessons.ts';
import { checkPlotPoint, positionAt, positionInterval, risingTrace, stoppingTrace } from '../physics/position-time.ts';
import { tripPosition, tripVelocity } from '../physics/kinematics.ts';
import { describeMotionGraph } from '../figures/motion-graph-description.ts';
import { answerExplanation } from '../ui/answer-explanation.ts';
import { isGold } from '../session/levels.ts';
import { stampOf } from '../session/progress.ts';
import { type Run, itemsOf, runOf, parseProgress, recordMarks, recordOutcome, recordPick, startState } from '../session/logic.ts';

const lesson = lessons['position-graph'];

test('position graphs start with plotting, then teach intervals before the tangent exam', () => {
  assert.deepEqual(lesson.story.map(screen => screen.id), ['plot-positions', 'read-slope', 'turn', 'match-tangent', 'same-height-log', 'westbound-reader']);
  assert.deepEqual(lesson.skillCheck.map(screen => screen.id), ['stop-at-seven', 'sled-tangent', 'turn-or-cross']);
  assert.equal(lesson.challenge?.kind, 'challenge');
});

test('the Notebook distinguishes an interval velocity from an instantaneous one', () => {
  assert.equal(lesson.card.formula, 'Average velocity = Δx / Δt');
  assert.match(lesson.card.idea, /secant.*average velocity.*tangent.*instantaneous velocity/i);
});

test('an unfinished run from before the redesign starts on the new first screen', () => {
  const saved = { v: 2, lessonId: lesson.id, state: { ...startState, index: 2 }, updatedAt: 1 };
  assert.equal(parseProgress(JSON.stringify(saved), lesson), null);
  assert.equal(parseProgress(JSON.stringify({ ...saved, revision: lesson.progressRevision }), lesson)?.state.index, 2);
});

test('a fresh trace checks height versus gradient before the exam', () => {
  const recall = lesson.story.find(step => step.id === 'same-height-log');
  assert.equal(recall?.id, 'same-height-log');
  assert.equal(recall?.kind, 'spotError');
  assert.deepEqual(recall.lines.filter(line => line.wrong).map(line => line.id), ['velocity']);
  assert.match(recall.lines.find(line => line.wrong)?.fix?.replaceAll('\u00a0', ' ') ?? '', /\+1 m\/s.*−2 m\/s/);
});

test('revision one keeps an existing tangent draft at the same question', () => {
  const draft = JSON.stringify({ slope: 3, entry: '4' });
  const state = recordPick({ ...startState, index: 6 }, 'sled-tangent', draft);
  const old = { v: 2, lessonId: lesson.id, revision: 1, state, updatedAt: 1 };
  const migrated = parseProgress(JSON.stringify(old), lesson);
  assert.equal(migrated?.state.index, 8);
  assert.equal(migrated?.state.picks['sled-tangent'], draft);
  const finished = parseProgress(JSON.stringify({ ...old, state: { ...state, index: 8, finished: true } }), lesson);
  assert.equal(finished?.state.finished, true);
  assert.equal(finished?.state.index, 11);
});

test('the rail and its trace share the same positions, including a stop and a reversal', () => {
  assert.deepEqual([0, 1, 2, 3, 4].map(time => positionAt(risingTrace, time)), [2, 4, 6, 8, 10]);
  assert.deepEqual([2, 3, 4, 5, 6].map(time => positionAt(stoppingTrace, time)), [6, 6, 6, 4, 2]);
  assert.deepEqual(positionInterval(stoppingTrace[2], stoppingTrace[3]), { displacement: -4, elapsed: 2, velocity: -2 });
});

test('a point can have the right position at the wrong time, or the right time at the wrong position', () => {
  const observation = risingTrace[1];
  assert.deepEqual(checkPlotPoint(observation, { time: 4, position: 6 }), { time: false, position: true });
  assert.deepEqual(checkPlotPoint(observation, { time: 2, position: 10 }), { time: true, position: false });
  assert.deepEqual(checkPlotPoint(observation, observation), { time: true, position: true });
});

test('the tangent draft and a partial mark survive resuming the exam', () => {
  const id = 'sled-tangent';
  const index = lesson.story.length + 2;
  const draft = JSON.stringify({ slope: 3, entry: '4' });
  const pending = recordPick({ ...startState, index }, id, draft);
  const finished = recordMarks(recordOutcome(pending, id, 'assisted'), id, [1, 2]);
  const restored = parseProgress(JSON.stringify({ v: 2, lessonId: lesson.id, revision: lesson.progressRevision, state: finished, updatedAt: 1 }), lesson);
  assert.equal(restored?.state.index, index);
  assert.equal(restored?.state.picks[id], draft);
  assert.equal(restored?.state.outcomes[id], 'assisted');
  assert.deepEqual(restored?.state.marks?.[id], [1, 2]);
});

test('the bridge reveals the sign change on a different velocity trace from the exam', () => {
  const bridge = lesson.story.find(s => s.id === 'westbound-reader');
  assert.ok(bridge?.kind === 'worked' && bridge.fig?.kind === 'graph');
  assert.equal(bridge.fig.y, 'v');
  const trip = bridge.fig.lines[0].trip;
  assert.deepEqual([0, 1, 2, 3].map(t => tripVelocity(t, trip)), [-4, -2, 0, 2]);
  assert.equal(bridge.steps.length, 3);
  assert.equal(bridge.last?.options.filter(o => o.correct).length, 1);
  assert.ok(bridge.last?.options.find(o => o.correct)?.label.includes('rises'));
});

test('same-scale graphs distinguish copying velocity slope and bouncing at the origin', () => {
  const q = lesson.skillCheck.at(-1);
  assert.ok(q?.kind === 'graphPick');
  const [copy, actual, bounce] = q.graphs.map(item => {
    assert.ok(item.fig.kind === 'graph');
    assert.deepEqual([item.fig.y, item.fig.tMax, item.fig.tTick, item.fig.yMin, item.fig.yMax, item.fig.yTick], ['s', 7, 1, -8, 12, 4]);
    assert.doesNotMatch(item.fig.header + describeMotionGraph(item.fig), /correct|incorrect|wrong|right|turn|reverse|bounce/i);
    assert.equal(item.fig.colors, 'motion-lab');
    return item.fig.lines[0].trip;
  });
  assert.equal(q.graphs.find(g => g.correct)?.id, 'B');
  const feedback = answerExplanation(q.why);
  assert.equal(feedback.reason?.replaceAll(' ', ' '), 'It turns at 3 s.');
  assert.match([feedback.reason, feedback.detail].join(' ').replaceAll(' ', ' '), /turns at 3 s.*velocity changes sign.*6 s.*passes the post/);
  assert.match(feedback.detail?.replaceAll(' ', ' ') ?? '', /3 s.*\+9 m.*6 s.*−6 m\/s/);
  assert.deepEqual([0, 3, 6, 7].map(t => tripPosition(t, actual)), [0, 9, 0, -7]);
  for (const t of [0, 1, 2.9, 3, 3.1, 4, 5, 6, 7]) assert.ok(Math.abs(tripVelocity(t, actual) - (6 - 2 * t)) < 1e-8);
  assert.ok(tripPosition(1, copy) < tripPosition(0, copy));
  assert.deepEqual([0, 3, 6, 7].map(t => tripPosition(t, bounce)), [0, 9, 0, 2]);
  assert.equal(tripVelocity(6, bounce), 0);
  assert.ok(tripVelocity(5.99, bounce) < 0);
  assert.ok(tripVelocity(6.01, bounce) > 0 && tripVelocity(6.01, actual) < 0);
});

test('both historical layouts map saved answers, pending transfer and true completion without assigning new credit', () => {
  const current = itemsOf(lesson);
  const currentIdAt = (index: number) => {
    const item = current[index];
    return !item ? 'finished' : item.kind === 'screen' ? item.screen.id : 'checkIntro';
  };
  const rev2 = [
    'plot-positions', 'read-slope', 'turn', 'match-tangent', 'same-height-log',
    'checkIntro', 'stop-at-seven', 'sled-tangent', 'turn-or-cross', 'finished',
  ];
  const rev1 = rev2.filter(id => id !== 'same-height-log');
  for (const [revision, expected] of [[1, rev1], [2, rev2]] as const) {
    for (const [index, screen] of expected.entries()) {
      const state = {
        ...startState, index, finished: screen === 'finished',
        picks: { 'sled-tangent': '{"slope":1}' }, outcomes: { 'stop-at-seven': 'independent' },
        marks: { 'sled-tangent': [1, 2] }, wrong: { 'sled-tangent': ['underestimate'] },
      };
      const save = { v: 2, lessonId: lesson.id, revision, state, updatedAt: 1 };
      const migrated = parseProgress(JSON.stringify(save), lesson);
      assert.ok(migrated, `revision ${revision}, index ${index}`);
      assert.equal(currentIdAt(migrated.state.index), screen);
      assert.equal(migrated.state.finished, state.finished);
      for (const field of ['picks', 'outcomes', 'marks', 'wrong'] as const) {
        assert.deepEqual(migrated.state[field], state[field]);
      }
      assert.deepEqual(parseProgress(JSON.stringify(migrated), lesson), migrated);
    }
  }
});

test('historic two-question runs keep their own stamp; explicit new evidence is never ignored', () => {
  const old = runOf(lesson, {
    ...startState, finished: true, outcomes: { 'stop-at-seven': 'independent', 'sled-tangent': 'independent' },
  }, 123);
  assert.ok(isGold(lesson.id, old));
  assert.equal(stampOf(lesson.id, old), 'independent');
  const incomplete: Run[] = [
    { ...old, wrong: { 'turn-or-cross': ['C'] } },
    { ...old, marks: { 'turn-or-cross': [0, 1] } },
    { ...old, outcomes: { ...old.outcomes, 'turn-or-cross': 'revealed' } },
    { ...old, outcomes: { 'sled-tangent': 'independent' } },
  ];
  for (const run of incomplete) assert.equal(isGold(lesson.id, run), false);
  assert.ok(isGold(lesson.id, { ...old, outcomes: { ...old.outcomes, 'turn-or-cross': 'independent' } }));
});
