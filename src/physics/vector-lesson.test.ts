import assert from 'node:assert/strict';
import test from 'node:test';
import { buildVectorRoute, describeVector, forceExample, routeDrawing, routeExample, routeTransfer, vectorFromAngle } from './vector-lesson.ts';

const near = (value: number, expected: number) => assert.ok(Math.abs(value - expected) < 1e-10, `${value} != ${expected}`);

test('moving an arrow from the common tail to the first head preserves its vector and length', () => {
  const { start, join, end, ghostEnd, first, second } = routeExample;
  assert.equal(routeExample.unit, 'm');
  assert.deepEqual(first, { east: 4, north: 0 });
  for (const axis of ['east', 'north'] as const) {
    near(ghostEnd[axis] - start[axis], second[axis]);
    near(end[axis] - join[axis], second[axis]);
  }
  near(describeVector(second).magnitude, 3);
  near(describeVector(second).headingDegrees ?? -1, 60);
  near(routeExample.magnitude, Math.sqrt(37));
  near(routeExample.headingDegrees ?? -1, Math.atan2(3 * Math.sqrt(3) / 2, 5.5) * 180 / Math.PI);
});

test('changing the origin shifts the grid points, not the route or resultant', () => {
  const offset = { east: -5, north: 3 };
  const moved = buildVectorRoute(routeExample.first, routeExample.second, offset);
  assert.deepEqual(moved.start, offset);
  near(moved.end.east, routeExample.end.east + offset.east);
  near(moved.end.north, routeExample.end.north + offset.north);
  assert.deepEqual(moved.resultant, routeExample.resultant);
  assert.equal(moved.magnitude, routeExample.magnitude);
});

test('either reference axis reconstructs the same force: 30 degrees from east or 60 from north', () => {
  assert.equal(forceExample.unit, 'N');
  const [east, north] = forceExample.references;
  assert.deepEqual(east, { degrees: 30, from: 'east' });
  assert.deepEqual(north, { degrees: 60, from: 'north' });
  for (const reference of forceExample.references) {
    const vector = vectorFromAngle(forceExample.magnitude, reference.degrees, reference.from);
    near(vector.east, 6 * Math.sqrt(3));
    near(vector.north, 6);
    near(vector.east, forceExample.components.east);
    near(vector.north, forceExample.components.north);
    near(describeVector(vector).magnitude, 12);
  }
});

test('compass quadrant is preserved and a zero resultant has no heading', () => {
  assert.deepEqual(vectorFromAngle(3, 180), { east: -3, north: 0 });
  assert.deepEqual(vectorFromAngle(3, 180, 'north'), { east: 0, north: -3 });
  assert.deepEqual(describeVector({ east: 0, north: -3 }), { magnitude: 3, headingDegrees: 270 });
  near(describeVector({ east: 1, north: -1 }).headingDegrees ?? -1, 315);
  assert.deepEqual(describeVector({ east: 0, north: 0 }), { magnitude: 0, headingDegrees: null });
});

test('unseen route crosses quadrants and ends north of west', () => {
  near(routeTransfer.resultant.east, -2 * Math.sqrt(3));
  near(routeTransfer.resultant.north, 3);
  near(routeTransfer.magnitude, Math.sqrt(21));
  near(routeTransfer.headingDegrees ?? -1, 180 - Math.atan2(3, 2 * Math.sqrt(3)) * 180 / Math.PI);
});

test('changing only the map scale shrinks both paper legs, not the physical distance or heading', () => {
  for (const metresPerCm of [1, 2] as const) {
    const drawing = routeDrawing(metresPerCm);
    near(drawing.first.north, 5 / metresPerCm);
    near(drawing.second.east, -2 * Math.sqrt(3) / metresPerCm);
    near(drawing.second.north, -2 / metresPerCm);
    near(drawing.magnitude * metresPerCm, Math.sqrt(21));
    near(drawing.headingDegrees!, 180 - Math.atan2(3, 2 * Math.sqrt(3)) * 180 / Math.PI);
  }
  assert.equal(routeDrawing(2).magnitude.toFixed(2), '2.29');
});
