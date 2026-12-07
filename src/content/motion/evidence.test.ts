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

test('the strobe is post-answer evidence from the very same carriage as the velocity graph', async () => {
  const { carriageStills, strobeTrip } = await import('../../physics/motion-evidence.ts');
  const q = lessons['velocity-graph'].skillCheck.find(s => s.id === 'carriage-acceleration');
  assert.ok(q?.kind === 'choice' && q.fig?.kind === 'graph');
  assert.equal(q.checkedEvidence, 'carriage-strobe');
  assert.equal(q.evidence, undefined);
  assert.deepEqual(q.fig.lines[0].trip, strobeTrip);
  assert.deepEqual(carriageStills.map(s => s.x), [0, -5, -8]);
});

test('both train nose readings use the station origin, not an already-subtracted answer', async () => {
  const { stationFrame, stationTrains } = await import('../../physics/motion-evidence.ts');
  const q = lessons['another-seat'].skillCheck.find(s => s.id === 'camera-speed');
  assert.ok(q?.kind === 'response' && q.evidence === 'station-frames' && 'value' in q.answer);
  assert.deepEqual(stationFrame(0), { ahead: 0, camera: 0 });
  assert.deepEqual(stationFrame(1), stationTrains);
  assert.equal(q.answer.value, stationTrains.ahead - stationTrains.camera);
  assert.doesNotMatch(q.prompt, /6 m\/s/);
});
