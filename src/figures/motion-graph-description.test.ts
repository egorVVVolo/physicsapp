import test from 'node:test';
import assert from 'node:assert/strict';
import { velocityAssessment } from '../content/motion/velocity-assessment.ts';
import { describeMotionGraph } from './motion-graph-description.ts';

test('hoist alternatives expose only the distinct plotted vertices and time intervals', () => {
  const question = velocityAssessment[0];
  assert.ok(question.kind === 'graphPick');
  const descriptions = question.graphs.map(option => {
    assert.ok(option.fig.kind === 'graph');
    return describeMotionGraph(option.fig);
  });
  assert.match(descriptions[0], /From 0 to 2 seconds: 4 to 4 metres per second.*From 2 to 4 seconds: 4 to minus 4 metres per second/);
  assert.match(descriptions[1], /From 0 to 2 seconds: 4 to 0 metres per second.*From 2 to 4 seconds: 0 to 4 metres per second/);
  assert.match(descriptions[2], /From 0 to 4 seconds: 4 to minus 4 metres per second/);
  assert.ok(descriptions.every(description => !/correct|incorrect|revers|accelerat/i.test(description)));
});

test('carriage accessibility label includes signed graph values, not the gradient answer', () => {
  const question = velocityAssessment[1];
  assert.ok(question.kind === 'choice' && question.fig?.kind === 'graph');
  assert.match(describeMotionGraph(question.fig), /From 0 to 2 seconds: minus 6 to minus 2 metres per second/);
  assert.doesNotMatch(describeMotionGraph(question.fig), /slows down|gradient|seconds squared/);
});

test('description stops at the visible time limit and preserves step endpoints', () => {
  const description = describeMotionGraph({
    kind: 'graph', colors: 'motion-lab', header: '', y: 'v', tMax: 3, yMax: 10, tTick: 1, yTick: 2,
    lines: [{ id: 'W', until: 2.5, trip: { u: 1, phases: [{ dt: 2, a: 2 }, { dt: 2, v: 8, a: -2 }] } }],
  });
  assert.match(description, /Line W.*From 0 to 2 seconds: 1 to 5 metres per second.*From 2 to 2.5 seconds: 8 to 7 metres per second/);
  assert.doesNotMatch(description, /3 seconds/);
});
