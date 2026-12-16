import test from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from '../content/lessons.ts';
import { itemsOf, startState } from './logic.ts';
import { hasLessonCheckpoint } from './read-progress.ts';

test('a Home lesson resume needs a real unfinished lesson position', () => {
  for (const lesson of Object.values(lessons)) {
    assert.equal(hasLessonCheckpoint(lesson, startState), false, lesson.id);
    assert.equal(hasLessonCheckpoint(lesson, { ...startState, index: -1 }), false, lesson.id);
    assert.equal(hasLessonCheckpoint(lesson, { ...startState, index: 1.5 }), false, lesson.id);
    assert.equal(hasLessonCheckpoint(lesson, { ...startState, index: itemsOf(lesson).length }), false, lesson.id);
    assert.equal(hasLessonCheckpoint(lesson, { ...startState, index: 1, finished: true }), false, lesson.id);
    if (itemsOf(lesson).length > 1) {
      assert.equal(hasLessonCheckpoint(lesson, { ...startState, index: 1 }), true, lesson.id);
    }
  }
});
