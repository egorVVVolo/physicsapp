import test from 'node:test';
import assert from 'node:assert/strict';
import { readyRefs } from '../session/progress.ts';
import { lessons } from './lessons.ts';
import { lessonRecall } from './recall.ts';
import { motionRecall } from './recall/motion.ts';
import { postMotionRecall } from './recall/post-motion.ts';

test('every live lesson has exactly one observed comparison, not a claim about the learner', () => {
  const keys = [...Object.keys(motionRecall), ...Object.keys(postMotionRecall)];
  assert.deepEqual(keys.sort(), readyRefs.map(({ r }) => r.id).sort());
  const distinct = new Set<string>();
  for (const id of keys) {
    const lesson = lessons[id];
    const { lead, evidence } = lessonRecall(lesson);
    assert.ok(lead.trim() && evidence.trim(), id);
    assert.notEqual(lead, lesson.title, id);
    assert.doesNotMatch(lead + ' ' + evidence, /\b(mastery|mastered|earned|marks?|streak|you scored)\b/i, id);
    assert.match(evidence, /\d/, id);
    assert.ok(!distinct.has(evidence), id);
    distinct.add(evidence);
  }
});
