import test from 'node:test';
import assert from 'node:assert/strict';
import { course } from './course.ts';
import { lessons } from './lessons.ts';
import { bankOf } from '../practice/bank.ts';
import { examScores, itemsOf, next, parseProgress, startState } from '../session/logic.ts';
import { curvedVelocity, signedJourney } from '../physics/motion-lab.ts';

test('Motion opens with the cyclist experiment, then nine lessons lead into a mixed workout', () => {
  const refs = course.levels[0].lessons;
  assert.equal(refs.length, 10);
  assert.equal(refs[0].title, 'Average speed');
  assert.equal(refs.at(-1)?.id, 'motion-workout');
  for (const r of refs) {
    const l = lessons[r.id];
    assert.equal(l.title, r.title);
    assert.ok(l.skillCheck.length >= 2);
    assert.ok(bankOf([l.id]).length >= 2);
    const ids = [...l.story, ...l.skillCheck].map(s => s.id);
    assert.equal(new Set(ids).size, ids.length);
    if (r.id !== 'motion-workout') {
      assert.equal(l.story[0].kind, 'lab');
      assert.ok(l.story.some(s => s.id === 'turn'));
      assert.ok(l.challenge || l.story.some(s => s.id === 'challenge'));
    }
  }
});

test('the velocity lesson opens with the track and ends with a marked exam and an ungraded challenge', () => {
  const lesson = lessons['velocity-graph'];
  const items = itemsOf(lesson);
  const end = items.at(-1);
  const exam = lesson.skillCheck.at(-1);
  assert.equal(lesson.story[0].kind, 'lab');
  assert.deepEqual(lesson.story.filter(s => s.kind === 'lab').map(s => s.experiment), ['velocityGlide', 'velocitySlope', 'velocitySketch', 'velocityJourney']);
  assert.equal(exam?.kind, 'examCard');
  assert.ok(exam?.kind === 'examCard' && exam.parts.reduce((marks, part) => marks + part.marks, 0) >= 4);
  const [gradient, net, distance] = exam.parts;
  assert.ok(gradient.kind === 'choice' && net.kind === 'build' && distance.kind === 'choice');
  assert.equal(gradient.options.find(o => o.correct)?.label.replaceAll('\u00a0', ' '), '−1 m/s²');
  assert.equal(net.build.result.value, -2);
  assert.equal(distance.options.find(o => o.correct)?.label.replaceAll('\u00a0', ' '), '22 m');
  assert.ok(end?.kind === 'screen' && end.screen.kind === 'challenge');
  assert.ok(next({ ...startState, index: items.length - 1 }, lesson).finished);
});

test('the velocity lesson starts its revised sequence without reusing an old numeric index', () => {
  const lesson = lessons['velocity-graph'];
  const data = { v: 2, lessonId: lesson.id, state: { ...startState, index: 1 }, updatedAt: 1 };
  assert.equal(parseProgress(JSON.stringify(data), lesson), null);
  assert.equal(parseProgress(JSON.stringify({ ...data, revision: lesson.progressRevision }), lesson)?.state.index, 1);
});

test('the two velocity experiments agree with their model at the turn and on a curved trace', () => {
  assert.deepEqual(signedJourney(4), { velocity: 0, acceleration: -2, displacement: 12, distance: 12 });
  assert.deepEqual(signedJourney(8), { velocity: -2, acceleration: 0, displacement: 5, distance: 19 });
  assert.deepEqual(curvedVelocity(2), { velocity: 2, acceleration: 2 });
  assert.deepEqual(curvedVelocity(4), { velocity: 8, acceleration: 4 });
});

test('resuming a Motion exam keeps zero and partial marks as answered parts', () => {
  const exam = lessons['velocity-graph'].skillCheck.at(-1);
  assert.ok(exam?.kind === 'examCard');
  const marks: Record<string, [number, number]> = {
    [`${exam.id}.${exam.parts[0].id}`]: [0, 1],
    [`${exam.id}.${exam.parts[1].id}`]: [1, 2],
  };
  assert.deepEqual(examScores(exam, marks), [0, 1]);
});
