import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MISTAKE_NAMES, slipsOfRun } from '../practice/memory.ts';
import { bankOf } from '../practice/bank.ts';
import { lessons } from './lessons.ts';
import { MISTAKES, pickables, questionOf } from './mistakes.ts';

const framework = readFileSync(new URL('../../docs/LESSON_FRAMEWORK.md', import.meta.url), 'utf8');
const pairs = (line: string) => line.split(' ').map((p) => p.split(':') as [string, string]);

test('every tagged answer exists and is a wrong one', () => {
  for (const [key, line] of Object.entries(MISTAKES)) {
    const [lessonId, qid] = key.split('/');
    const q = questionOf(lessons[lessonId], qid) as any;
    assert.ok(q, `${key}: no such question`);
    const seen = new Set<string>();
    for (const [pick, tag] of pairs(line)) {
      assert.ok(!seen.has(pick), `${key}: ${pick} twice`);
      seen.add(pick);
      const hits = pickables(q).filter((p) => p.id === pick) as any[];
      assert.ok(hits.length > 0, `${key}: no wrong answer "${pick}"`);
      for (const h of hits) assert.equal(h.mistake, tag, `${key}: ${pick} got its tag`);
    }
  }
});

test('the right answers carry no tag', () => {
  // "pull" is both the wrong formula and a right chip on this screen: only the formula is tagged
  const q = questionOf(lessons['f-ma'], 'first-a') as any;
  assert.equal(q.choose.options.find((o: any) => o.id === 'pull').mistake, 'F-APPLIED-NOT-RESULTANT');
  assert.equal(q.chips.find((c: any) => c.id === 'pull').mistake, undefined);
});

test('every mistake id is in a bank of the framework and has a name for the reason line', () => {
  const ids = new Set(Object.values(MISTAKES).flatMap((line) => pairs(line).map(([, t]) => t)));
  for (const id of ids) {
    assert.ok(framework.includes(`| ${id} |`), `${id} is not in docs/LESSON_FRAMEWORK.md`);
    assert.ok(MISTAKE_NAMES[id], `${id} has no name in MISTAKE_NAMES`);
  }
});

test('every lesson has tags, and the common slips can show up across lessons in the practice bank', () => {
  for (const id of Object.keys(lessons).filter(id => !lessons[id].edition)) assert.ok(Object.keys(MISTAKES).some((k) => k.startsWith(`${id}/`)), `${id} has no tags`);
  const bank = bankOf(Object.keys(lessons));
  for (const tag of ['X-TRIG', 'X-RADIUS', 'X-UNITS', 'K-SIGN-CONV', 'F-MASS-WEIGHT']) {
    const where = new Set(bank.filter((it) => JSON.stringify(it.screen).includes(`"mistake":"${tag}"`)).map((it) => it.lessonId));
    assert.ok(where.size >= 2, `${tag}: only ${where.size} lesson(s)`);
  }
});

test('slips from a real run: a tagged option, any wrong line of find-the-mistake, an exam part', () => {
  const day = '2026-12-01';
  const lesson = lessons['vectors-signs'];
  const slips = slipsOfRun(lesson, { working: ['not-the-wrong-line', 'another'], flip: ['speed'], 'half-lap.b': ['radius'], 'half-lap.a': ['half'] }, day);
  assert.deepEqual(slips.map((s) => [s.key, s.mistake]), [
    ['vectors-signs/working', 'K-DIST-DISP'],
    ['vectors-signs/flip', 'K-SPEED-VEL'],
    ['vectors-signs/half-lap.b', 'X-RADIUS'],
  ]);
});
