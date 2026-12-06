import test from 'node:test';
import assert from 'node:assert/strict';
import { accelerationGraphPilot as lesson } from './motion/acceleration-graph-pilot.ts';
import { course } from './course.ts';
import { lessons } from './lessons.ts';
import { describeMotionGraph } from '../figures/motion-graph-description.ts';
import { readAccelerationGraphDraft, reversalFrame, turnInsidePhase } from '../physics/acceleration-graph.ts';
import { tripDuration, tripVelocity } from '../physics/kinematics.ts';
import { bankOf } from '../practice/bank.ts';
import { skillCheckScore } from '../session/breakdown.ts';
import { itemsOf, parseProgress, startState } from '../session/logic.ts';

test('one shared clock gives east motion, a stop and west motion under the same acceleration', () => {
  assert.deepEqual([0, 1, 2, 3].map(reversalFrame), [
    { position: 0, velocity: 4, acceleration: -2, change: 0, direction: 'east' },
    { position: 3, velocity: 2, acceleration: -2, change: -2, direction: 'east' },
    { position: 4, velocity: 0, acceleration: -2, change: -4, direction: 'stopped' },
    { position: 3, velocity: -2, acceleration: -2, change: -6, direction: 'west' },
  ]);
});

test('the fresh graphs contain input data and model-checked answers, not worked values', () => {
  const [turn, final] = lesson.skillCheck;
  if (turn.kind !== 'response' || final.kind !== 'response' || turn.fig?.kind !== 'graph' || final.fig?.kind !== 'graph') assert.fail('Missing number checks with graphs');
  if (!('value' in turn.answer) || !('value' in final.answer)) assert.fail('Missing numeric answers');
  const rover = turn.fig.lines[0].trip;
  assert.equal(turnInsidePhase(rover), 6.5);
  assert.equal(turn.answer.value, 6.5);
  assert.ok(tripVelocity(6.4, rover) > 0);
  assert.ok(tripVelocity(6.6, rover) < 0);
  assert.ok(!turn.prompt.includes('6.5'));
  assert.ok(!describeMotionGraph(turn.fig).includes('6.5'));
  assert.equal(tripVelocity(3, rover), 5); // a = 0 is not a stop
  const shuttle = final.fig.lines[0].trip;
  assert.equal(final.answer.value, -2);
  assert.equal(tripVelocity(tripDuration(shuttle), shuttle) - shuttle.u, -4);
  assert.ok(!final.prompt.includes('signed area'));
  assert.match(describeMotionGraph(turn.fig), /Acceleration in metres per second squared/);
});

test('a stopped clock and its prediction persist, while malformed data do not unlock an advance', () => {
  const draft = { prediction: 'east', time: 2, completed: false };
  assert.deepEqual(readAccelerationGraphDraft(JSON.stringify(draft)), draft);
  assert.deepEqual(readAccelerationGraphDraft('{broken'), { time: 0, completed: false });
  assert.deepEqual(readAccelerationGraphDraft('{"prediction":"east","time":4,"completed":true}'), { time: 0, completed: false });
  const state = { ...startState, picks: { 'same-clock': JSON.stringify(draft) } };
  const saved = JSON.stringify({ v: 2, lessonId: lesson.id, state, updatedAt: 1 });
  assert.deepEqual(readAccelerationGraphDraft(parseProgress(saved, lesson)?.state.picks['same-clock']), draft);
  assert.equal(parseProgress(saved, lessons['velocity-graph']), null);
});

test('the pilot does not become a required lesson or a review candidate', () => {
  assert.ok(course.levels.every(level => !level.lessons.some(ref => ref.id === lesson.id)));
  assert.equal(lessons[lesson.id], undefined);
  assert.deepEqual(bankOf([lesson.id]), []);
  assert.equal(course.levels[0].lessons.length, 10);
  const ids = itemsOf(lesson).flatMap(item => item.kind === 'screen' ? [item.screen.id] : []);
  assert.equal(ids.length, new Set(ids).size);
  const state = { ...startState, outcomes: { coast: 'independent' as const, 'turn-time': 'revealed' as const, 'final-velocity': 'independent' as const } };
  assert.deepEqual(skillCheckScore(lesson, state), { earned: 1, available: 2, partial: 0 });
});
