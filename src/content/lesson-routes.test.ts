import { test } from 'node:test';
import assert from 'node:assert/strict';
import { course } from './course.ts';
import { lessons, originalLessons } from './lessons.ts';
import { lessonForRoute, lessonStartHref, opensPlayer } from './lesson-routes.ts';

const current = course.levels.flatMap(level => level.lessons.filter(row => row.ready).map(row => row.id));

test('each registered lesson opens exactly its own current edition from an in-app action', () => {
  for (const id of current) {
    const lesson = lessons[id];
    assert.equal(lessonForRoute(id), lesson);
    for (const from of ['home', 'learn', 'lesson', 'me', 'notebook'] as const) {
      assert.equal(opensPlayer(lesson, from), true);
      assert.deepEqual(lessonStartHref(id, from), lesson.edition === 'motion'
        ? '/lesson/' + id : { pathname: '/lesson/[id]', params: { id, from } });
    }
    for (const from of [undefined, 'external', 'constructor', ['learn'], '']) {
      assert.equal(opensPlayer(lesson, from), lesson.edition === 'motion');
    }
  }
});

test('retired links use the current course, without replacing the registry used to read past runs', () => {
  const aliases = {
    'vectors-signs': 'distance-direction', 'motion-graphs': 'velocity-graph', suvat: 'constant-acceleration',
    'up-stop-down': 'measuring-g', resolving: 'adding-vectors', projectiles: 'one-clock',
  };
  assert.deepEqual(Object.keys(lessons).filter(id => !current.includes(id)).sort(), Object.keys(aliases).sort());
  for (const [old, id] of Object.entries(aliases)) {
    assert.equal(lessonForRoute(old), lessons[id]);
    assert.equal(lessons[old], originalLessons[old]);
    assert.equal(lessons[old].id, old);
    assert.equal(lessonStartHref(old, 'lesson'), '/lesson/' + id);
  }
});

test('invalid or ambiguous deep-link parameters never resolve to a prototype or another lesson', () => {
  for (const value of ['constructor', 'toString', '__proto__', 'not-a-lesson', 'unknown', '', ['work'], undefined, {}, null]) {
    assert.equal(lessonForRoute(value), undefined);
  }
});
