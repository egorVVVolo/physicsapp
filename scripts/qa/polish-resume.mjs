// Verify the immediately previous release's checkpoints and marks, not only
// the older fixed fixtures in the unit suite. Pass two distinct checkouts.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [before, after = '.'] = process.argv.slice(2);
assert.ok(before && resolve(before) !== resolve(after), 'Pass a distinct baseline checkout.');
async function load(root) {
  const part = name => import(pathToFileURL(resolve(root, 'src', name + '.ts')).href);
  const [course, lessons, types, logic, readers] = await Promise.all([
    part('content/course'), part('content/lessons'), part('content/types'), part('session/logic'), part('session/read-progress'),
  ]);
  return { ...course, ...lessons, ...types, ...logic, ...readers };
}
const [prior, next] = await Promise.all([load(before), load(after)]);
const ids = course => course.levels.flatMap(level => level.lessons.filter(r => r.ready).map(r => r.id));
assert.deepEqual(ids(prior.course), ids(next.course), 'release availability');
const label = item => item?.kind === 'screen' ? item.screen.id : item ? '|check|' : '|done|';
let active = 0, finished = 0, marks = 0;
for (const id of ids(prior.course)) {
  const old = prior.lessons[id], lesson = next.lessons[id];
  const oldSteps = prior.itemsOf(old), newSteps = next.itemsOf(lesson);
  const answered = {};
  const scored = {};
  for (let index = 0; index <= oldSteps.length; index++) {
    const complete = index === oldSteps.length;
    const screen = oldSteps[index]?.screen;
    if (screen) for (const [i, key] of prior.questionIds(screen).entries()) {
      answered[key] = ['independent', 'assisted', 'revealed'][i % 3];
    }
    if (screen?.kind === 'examCard') {
      // Preserve timing and a partly marked card with both full and partial marks across the test set.
      const [part] = screen.parts;
      if (part) scored[screen.id + '.' + part.id] = [Math.max(0, part.marks - 1), part.marks];
    }
    const state = { ...prior.startState, index, activeMs: 54321, lastAt: 12345,
      finished: complete, outcomes: { ...answered }, ...(Object.keys(scored).length ? { marks: { ...scored } } : {}) };
    const packet = JSON.stringify({ v: 2, lessonId: id, revision: old.progressRevision, state, updatedAt: 12345 });
    const parsed = next.readProgressPacket(packet, lesson, true);
    assert.ok(parsed, id + '/' + index + ' historical save unreadable');
    const where = id + '/' + index + '/' + label(oldSteps[index]);
    assert.deepEqual(parsed.state, { ...state, index: parsed.state.index }, where + ' changed progress or marks');
    assert.equal(parsed.revision, lesson.progressRevision, where + ' unexpected revision');
    assert.equal(label(newSteps[parsed.state.index]), label(oldSteps[index]), where + ' reopened a different activity');
    if (complete) finished++; else active++;
    marks += Object.keys(scored).length;
  }
}
console.log({ lessons: ids(prior.course).length, active, finished, markedPartRoundTrips: marks });
