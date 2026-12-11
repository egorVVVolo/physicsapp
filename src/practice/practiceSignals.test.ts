import test from 'node:test';
import assert from 'node:assert/strict';
import { practiceSignals } from './practiceSignals.ts';

test('practice recommendation counts each genuinely independent item once and ignores starter work', () => {
  const record = (finishedAt: number, itemId: string, outcome: 'independent' | 'incorrect', starter = false) => ({
    skillId: 'average-speed' as const, starter, finishedAt,
    attempts: [{ itemId, outcome }],
  });
  const result = practiceSignals([
    record(250, 'same-one', 'independent'),
    record(50, 'same-one', 'independent'),
    record(100, 'other-one', 'independent'),
    record(200, 'miss', 'incorrect'),
    record(300, 'starter', 'independent', true),
  ]);
  assert.deepEqual(result, {
    independentAt: { 'average-speed': [100, 250] },
    lastMissAt: { 'average-speed': 200 },
    lastPractised: { 'average-speed': 250 },
  });
});
