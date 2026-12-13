import { test } from 'node:test';
import assert from 'node:assert/strict';
import { daysToExam, examTarget, nextSessions, sessionName } from './exam.ts';

test('the next three sessions after a date, the started ones skipped', () => {
  assert.deepEqual(nextSessions(new Date(2026, 10, 25)).map((s) => s.key), ['2027-01', '2027-05', '2027-10']);
  assert.deepEqual(nextSessions(new Date(2027, 0, 1)).map((s) => s.key), ['2027-05', '2027-10', '2028-01']);
  assert.deepEqual(nextSessions(new Date(2027, 4, 20)).map((s) => s.name), ['October 2027', 'January 2028', 'May–June 2028']);
});

test('labels and the countdown to the first of the month', () => {
  assert.equal(sessionName('2027-05'), 'May–June 2027');
  assert.equal(sessionName('2028-10'), 'October 2028');
  assert.equal(daysToExam('2027-01', new Date(2026, 11, 31)), 1);
  assert.equal(daysToExam('2027-01', new Date(2027, 0, 9)), 0);
  assert.equal(daysToExam('2027-05', new Date(2026, 10, 25)), 157);
});

test('the Me target counts to the named month, never a made-up exam date', () => {
  assert.deepEqual(examTarget('2027-05', new Date(2027, 3, 29, 22)), {
    name: 'May–June 2027', detail: 'May starts in 2 days',
  });
  assert.equal(examTarget('2027-01', new Date(2026, 11, 31, 23))?.detail, 'January starts tomorrow');
  assert.equal(examTarget('2027-10', new Date(2027, 9, 1))?.detail, 'Change session');
  assert.equal(examTarget('2027-05', new Date(2027, 5, 3))?.detail, 'Change session');
  for (const key of [null, '2027-13', '2027-06', 'not-a-session']) {
    assert.equal(examTarget(key, new Date(2026, 11, 31)), null);
  }
});
