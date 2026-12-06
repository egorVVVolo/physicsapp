import assert from 'node:assert/strict';
import test from 'node:test';
import { lessons } from './lessons.ts';
import { checkPlotPoint, positionAt, positionInterval, risingTrace, stoppingTrace } from '../physics/position-time.ts';
import { parseProgress, recordMarks, recordOutcome, recordPick, startState } from '../session/logic.ts';

const lesson = lessons['position-graph'];

test('position graphs start with plotting, then teach intervals before the tangent exam', () => {
  assert.deepEqual(lesson.story.map(screen => screen.id), ['plot-positions', 'read-slope', 'turn', 'match-tangent', 'same-height-log']);
  assert.equal(lesson.skillCheck.at(-1)?.id, 'sled-tangent');
  assert.equal(lesson.challenge?.kind, 'challenge');
});

test('an unfinished run from before the redesign starts on the new first screen', () => {
  const saved = { v: 2, lessonId: lesson.id, state: { ...startState, index: 2 }, updatedAt: 1 };
  assert.equal(parseProgress(JSON.stringify(saved), lesson), null);
  assert.equal(parseProgress(JSON.stringify({ ...saved, revision: lesson.progressRevision }), lesson)?.state.index, 2);
});

test('a fresh trace checks height versus gradient before the exam', () => {
  const recall = lesson.story.at(-1);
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
  assert.equal(migrated?.state.index, 7);
  assert.equal(migrated?.state.picks['sled-tangent'], draft);
  const finished = parseProgress(JSON.stringify({ ...old, state: { ...state, index: 8, finished: true } }), lesson);
  assert.equal(finished?.state.finished, true);
  assert.equal(finished?.state.index, 9);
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
