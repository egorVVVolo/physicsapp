import { test } from 'node:test';
import assert from 'node:assert/strict';
import { course } from '../content/course.ts';
import { readyRefs } from '../session/progress.ts';
import { mapLessons } from './states.ts';
import { coursePreview } from './coursePreview.ts';

test('course card shows the same next lesson as the live map, including a level boundary and completed course', () => {
  const finished = new Set<string>(['retired-question']);
  for (let n = 0; n <= readyRefs.length; n++) {
    const preview = coursePreview(finished);
    const map = mapLessons(course.levels, { finished, started: new Set(), gold: () => false });
    assert.equal(preview.next?.id ?? '', map.next);
    assert.equal(preview.done, n);
    assert.equal(preview.total, readyRefs.length);
    if (n < readyRefs.length) finished.add(readyRefs[n].r.id);
  }
});

test('out-of-order finishes still preview the real first unfinished map stop', () => {
  const reached = new Set(readyRefs.slice(1).map(({ r }) => r.id));
  reached.add('retired-lesson');
  const preview = coursePreview(reached);
  assert.equal(preview.next?.id, readyRefs[0].r.id);
  assert.equal(preview.next?.levelId, readyRefs[0].levelId);
  assert.equal(preview.done, preview.total - 1);
  const actualMap = mapLessons(course.levels, { finished: reached, started: new Set(), gold: () => false });
  assert.equal(preview.next?.id, actualMap.next);
});
