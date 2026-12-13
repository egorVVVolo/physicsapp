import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { resultDate } from './resultDate.ts';

test('similar receipts carry a local date and time, including yesterday across a year boundary', () => {
  const now = new Date(2027, 0, 1, 21, 14);
  const at = (year: number, month: number, day: number) => new Date(year, month - 1, day, 9, 3).getTime();
  assert.equal(resultDate(at(2027, 1, 1), now), 'Today, 09:03');
  assert.equal(resultDate(at(2026, 12, 31), now), 'Yesterday, 09:03');
  assert.equal(resultDate(at(2026, 12, 30), now), '30 Dec 2026, 09:03');
  assert.equal(resultDate(at(2026, 12, 24), new Date(2026, 11, 30)), '24 Dec, 09:03');
  assert.equal(resultDate(Number.MAX_SAFE_INTEGER, now), undefined);
});
