import test from 'node:test';
import assert from 'node:assert/strict';
import { routeTransfer } from '../physics/vector-lesson.ts';
import { vectors } from './motion/flight.ts';
import { itemsOf, parseProgress, startState } from '../session/logic.ts';

const clean = (text: string) => text.replace(/\s/g, ' ');

test('the route predicts first, then teaches an explicitly scaled oblique construction', () => {
  const opening = vectors.story[0];
  assert.ok(opening.kind === 'lab' && opening.experiment === 'map');
  assert.match(clean(opening.body), /4 m east.*3 m at 60° north of east/);
  assert.doesNotMatch(clean(opening.body), /6\.1 m|25°/);
  const worked = vectors.story[1];
  assert.ok(worked.kind === 'text');
  assert.equal(worked.body.length, 2);
  assert.match(clean(worked.body[0]), /1 cm.*1 m/);
  assert.match(clean(worked.body[1]), /6\.1 m.*25° north of east/);
});

test('both component labs refer to one unchanged pull and the alternate view does not give the result away', () => {
  const first = vectors.story.find(screen => screen.id === 'project');
  const second = vectors.story.find(screen => screen.id === 'relabel');
  assert.ok(first?.kind === 'lab' && first.experiment === 'components');
  assert.ok(second?.kind === 'lab' && second.experiment === 'components');
  assert.match(clean(first.body), /12 N at 30° north of east/);
  assert.match(second.body, /unchanged/);
  assert.doesNotMatch(second.body, /60°|cos|sin|6 N/);
});

test('a fresh construction checks a scale drawing, magnitude and direction without borrowing old grades', () => {
  const construction = vectors.skillCheck.at(-1);
  assert.ok(construction?.kind === 'response' && 'criterion' in construction.answer);
  assert.equal(construction.id, 'scaled-route');
  assert.match(clean(construction.prompt), /1 cm.*1 m/);
  assert.match(construction.prompt, /draw/i);
  assert.match(construction.answer.criterion, /stated scale.*tip to tail.*resultant.*angle from east/);
  assert.match(construction.prompt, /magnitude in metres.*direction in degrees anticlockwise from east/);
  assert.match(clean(construction.why), new RegExp(
    routeTransfer.magnitude.toFixed(1) + ' m.*' + Math.round(routeTransfer.headingDegrees!) + '° anticlockwise from east',
  ));
  assert.deepEqual(vectors.story.map(screen => screen.id), ['path', 'geometry', 'base', 'project', 'turn', 'relabel', 'challenge']);
  assert.deepEqual(vectors.skillCheck.map(screen => screen.id), ['north-ref', 'result', 'oblique', 'scaled-route']);
  const old = { v: 2, lessonId: 'adding-vectors', state: {
    ...startState, index: 10, picks: { oblique: 'I placed the arrows tip to tail.' }, outcomes: { oblique: 'independent' },
  } };
  const restored = parseProgress(JSON.stringify(old), vectors);
  assert.equal(restored?.state.index, 10);
  assert.equal(restored?.state.picks.oblique, 'I placed the arrows tip to tail.');
  assert.equal(restored?.state.outcomes.oblique, 'independent');
  assert.equal(restored?.state.outcomes['scaled-route'], undefined);
  const item = itemsOf(vectors)[10];
  assert.ok(item.kind === 'screen' && item.screen.id === 'oblique');
});
