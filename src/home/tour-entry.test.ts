import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { isNewLearner, studyChanged } from './tour-entry.ts';
import type { CourseState } from '../session/useCourseState.ts';

const blank = { loaded: true, finished: new Set(), saved: {}, profile: {}, streak: { days: [] }, lastRuns: {} } as unknown as CourseState;
test('only a clean, loaded course may launch lesson one from the first tour', () => {
  assert.ok(isNewLearner(blank));
  for (const change of [{ loaded: false }, { finished: new Set(['average-speed']) }, { saved: { example: {} } },
    { profile: { onboarded: true } }, { profile: { exam: '2027-01-01' } }, { streak: { days: ['2026-12-19'] } },
    { lastRuns: { example: {} } }]) assert.ok(!isNewLearner({ ...blank, ...change } as CourseState));
});
test('only study writes or a clear elsewhere invalidate the first-run handoff', () => {
  for (const key of [null, 'progress/v2/a', 'progress/fresh/v1', 'progress/mixed-review/v1', 'runs/v2/a', 'finished/v1', 'profile/v1', 'streak/v1', 'memory/v1']) assert.ok(studyChanged(key));
  for (const key of ['prefs/v1', 'app-tour/v2', 'irrelevant']) assert.ok(!studyChanged(key));
});
