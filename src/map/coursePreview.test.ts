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
