import test from 'node:test';
import assert from 'node:assert/strict';
import { courses, MECHANICS_ID } from '../content/courses.ts';
import { course } from '../content/course.ts';
import { readyRefs } from '../session/progress.ts';
import { courseTopics } from './courseTopics.ts';

const ids = readyRefs.map(({ r }) => r.id);
const motion = readyRefs.filter(({ levelId }) => levelId === 'motion').map(({ r }) => r.id);
const topics = (finished: string[] = [], started: string[] = []) => courseTopics(new Set(finished), new Set(started));

test('one live course with six topics, only finished lessons affect the cover', () => {
  assert.deepEqual(courses.filter(c => c.ready).map(c => c.id), [MECHANICS_ID]);
  const fresh = topics(['obsolete'], [ids[0]]);
  assert.equal(fresh.summary, '6 topics · 28 lessons');
  assert.deepEqual(fresh.rows.map(row => row.title), course.levels.map(l => l.title));
  assert.equal(fresh.rows[0].status, '10 lessons');
  assert.ok(fresh.rows.slice(1).every(row => row.status === 'Locked' && row.unlockBy === 'Motion'));
  const partial = topics([...ids.slice(0, 4), ids[1], 'obsolete'], [ids[4]]);
  assert.equal(partial.summary, '4 of 28 lessons complete');
  assert.equal(partial.compactSummary, '4 of 28 lessons done');
  assert.equal(partial.rows[0].status, '4 of 10 lessons complete');
  const complete = topics([...ids, 'obsolete']);
  assert.equal(complete.summary, '28 of 28 lessons complete');
  assert.ok(complete.rows.every(row => !row.unlockBy && row.done === row.total));
});

test('the first blocking topic, not the previous one, explains unavailable map stops', () => {
  const { rows } = topics(motion);
  assert.equal(rows[1].status, '4 lessons');
  assert.ok(rows.slice(2).every(row => row.status === 'Locked' && row.unlockBy === 'Forces'));
  const outOfOrder = topics(['balance'], ['terminal-velocity']);
  assert.equal(outOfOrder.rows[1].status, '1 of 4 available');
  assert.equal(outOfOrder.rows[2].status, '1 of 4 lessons complete');
  assert.equal(outOfOrder.rows[5].unlockBy, 'Motion');
});
