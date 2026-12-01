import test from 'node:test';
import assert from 'node:assert/strict';
import { course } from './course.ts';
import { lessons } from './lessons.ts';
import { bankOf } from '../practice/bank.ts';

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
      assert.ok(l.story.some(s => s.id === 'challenge'));
    }
  }
});
