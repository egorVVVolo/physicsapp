import test from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from '../lessons.ts';
import { inspectionClock } from './evidence.ts';
import { recallTrip } from '../../physics/displacement.ts';

test('the inspection clock includes the rest period without supplying the written criterion', () => {
  const item = lessons['average-speed'].skillCheck.find(s => s.id === 'inspection-window');
  assert.ok(item?.kind === 'response' && item.evidence === 'inspection-clock' && 'criterion' in item.answer);
  assert.deepEqual(inspectionClock.map(x => x.to - x.from), [4, 3, 3]);
  assert.match(item.answer.criterion, /same distance.*less time/);
  assert.doesNotMatch(item.prompt, /less time|same distance/);
});

test('the survey map supplies signed positions, not displacement or distance', () => {
  const item = lessons['distance-direction'].story.find(s => s.id === 'recall-crossing');
  assert.ok(item?.kind === 'choice' && item.evidence === 'survey-turn');
  assert.deepEqual([recallTrip.start, recallTrip.turn, recallTrip.finish], [-6, 9, 2]);
  assert.equal(item.options.find(x => x.correct)?.label, '8 m east');
  assert.doesNotMatch(item.prompt, /8|22|7/);
});
