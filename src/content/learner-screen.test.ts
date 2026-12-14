import test from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from './lessons.ts';
import { course } from './course.ts';
import { isQuestion } from './types.ts';
import { entriesOf } from '../session/breakdown.ts';
import { learnerScreen } from './learner-screen.ts';

test('Learn and recap use the same visible content, without touching raw Practice evidence', () => {
  for (const section of course.levels) {
    for (const { id, ready } of section.lessons) {
      if (!ready) continue;
      const lesson = lessons[id];
      const before = JSON.stringify(lesson);
      const entries = new Map(entriesOf(lesson).map(e => [e.id, e]));
      for (const raw of [...lesson.story, ...lesson.skillCheck]) {
        const s = learnerScreen(id, raw);
        const key = id + '/' + raw.id;
        assert.equal(s.kind, raw.kind, key);
        assert.equal(s.id, raw.id, key);
        assert.equal(learnerScreen(id, raw), s, key + ' creates a new diagram for each render');
        if (section.id === 'motion') assert.equal(s, raw, key);
        if (isQuestion(s)) {
          assert.equal(entries.get(s.id)?.prompt, s.prompt, key);
          assert.equal(entries.get(s.id)?.why, s.why, key);
        } else if (s.kind === 'examCard') {
          for (const part of s.parts) {
            const entry = entries.get(s.id + '.' + part.id);
            assert.equal(entry?.prompt, part.command + ' ' + part.text, key);
            assert.equal(entry?.why, part.why, key);
          }
        }
      }
      assert.ok(JSON.stringify(lesson) === before, id + ' mutated the bank');
    }
  }
});
