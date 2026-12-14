import { test } from 'node:test';
import assert from 'node:assert/strict';
import { instrumentReading, SCOPE, scopePoint } from './material-print.ts';

test('key values stay at least 18 screen units even on a narrow, height-limited Sheet', () => {
  for (const width of [310, 288, 245]) {
    const scale = width / 340;
    assert.ok(instrumentReading(22,scale) * scale >= 18-1e-8);
  }
  assert.equal(instrumentReading(26,0),26); // compact thumbnail keeps its own proportions
});

test('the full-width scope uses one linear pair of axes with a visible origin and spare gutter', () => {
  assert.ok((SCOPE.right-SCOPE.left)*288/340>=210);
  const a = scopePoint(0,0,12,6);
  const b = scopePoint(8,4,12,6);
  assert.deepEqual(a,{x:SCOPE.left,y:SCOPE.bottom});
  assert.ok(Math.abs((b.x-a.x)/(SCOPE.right-SCOPE.left) - 2/3)<1e-8);
  assert.ok(Math.abs((a.y-b.y)/(SCOPE.bottom-SCOPE.top) - 2/3)<1e-8);
});
