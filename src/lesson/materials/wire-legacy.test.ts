import assert from 'node:assert/strict';
import test from 'node:test';
import { lessons } from '../../content/lessons.ts';
import { questionIds } from '../../content/types.ts';
import { bankOf, examCardsOf } from '../../practice/bank.ts';
import { entriesOf, ribbonOf, skillCheckScore, trippedUp } from '../../session/breakdown.ts';
import {
  itemsOf, next, parseProgress, progressOf, recordPick, runOf, startState, type LessonState,
} from '../../session/logic.ts';
import { applyWire, parseWireDraft, writeWireDraft, type WireAction } from './wire-draft.ts';

const lesson = lessons['strain-energy'];
const old: LessonState = {
  ...startState, index: 18, activeMs: 3000, lastAt: 100,
  outcomes: { stretch: 'independent', 'wire-error': 'revealed', band: 'independent', 'ball-up.a': 'assisted', 'ball-up.b': 'independent' },
  marks: { 'ball-up.a': [1,2], 'ball-up.b': [2,2] },
  picks: { hook: 'twice' }, wrong: { 'ball-up.a': ['cm'] },
};
const restore = (state: LessonState) => parseProgress(JSON.stringify({ v: 2, lessonId: lesson.id, revision: lesson.progressRevision, state }), lesson)?.state;

test('an unversioned challenge at 17 migrates to 19, never to a sixth key, grade or compulsory run', () => {
  const ids = ['hooke','young','material-graphs','strain-energy'];
  assert.deepEqual(ids.map(id => itemsOf(lessons[id]).length), [19,20,20,20]);
  assert.equal(bankOf(ids).length, 41);
  assert.equal(examCardsOf(ids).length, 4);
  assert.equal(ids.flatMap(id => entriesOf(lessons[id])).length, 53);
  assert.deepEqual(lesson.skillCheck.flatMap(questionIds), ['stretch','wire-error','band','ball-up.a','ball-up.b']);
  assert.deepEqual(itemsOf(lesson)[18], { kind:'screen', phase:'check', screen:lesson.skillCheck.at(-1) });
  assert.equal(lesson.challenge?.id, 'wire-test');
  assert.deepEqual(itemsOf(lesson)[19], { kind:'screen', phase:'story', screen:lesson.challenge });
  const fromLegacy = (index: number, finished = false) => parseProgress(JSON.stringify({
    v: 2, lessonId: lesson.id, state: {...old, index, finished},
  }), lesson)?.state;
  assert.equal(fromLegacy(16)?.index, 18);
  assert.equal(fromLegacy(17)?.index, 19);
  assert.equal(fromLegacy(17, true)?.finished, true);
  assert.equal(fromLegacy(18, true)?.index, 20);
  const exam = lesson.skillCheck.at(-1);
  assert.ok(exam?.kind === 'examCard');
  assert.deepEqual(exam.parts.map(part => old.marks?.[exam.id + '.' + part.id]?.[1]), exam.parts.map(part => part.marks));
  assert.deepEqual(skillCheckScore(lesson, old), { earned: 5, available: 7, partial: 1 });
  const optional = next(old, lesson, 100);
  assert.equal(optional.index, 19);
  assert.equal(optional.finished, false);
  assert.equal(restore(optional)?.finished, false);
  const skipped = next(optional, lesson, 100);
  assert.equal(skipped.index, 20);
  assert.equal(skipped.finished, true);
  assert.deepEqual(runOf(lesson, skipped, 100), runOf(lesson, old, 100));
  assert.equal(restore({...optional, outcomes:{...old.outcomes, 'wire-test':'independent'}}), undefined);
  assert.equal(restore(recordPick(optional, 'wire-test/U', '{}')), undefined);
});

test('both records, retries and malformed drafts preserve the real partial mark, prediction and elapsed time', () => {
  const optional = next(old, lesson, 100);
  let live = optional;
  let d = parseWireDraft();
  const inputs: WireAction[] = [
    {raw:'3'}, 'check', 'next', {raw:'200'}, 'check', 'next',
    {raw:'28'}, 'check', 'show', 'close', 'next', {raw:'need'}, 'check', 'next',
    'take', 'take', 'answer', {raw:'.6'}, 'check', 'next', {raw:'19.6'}, 'check', 'sample',
    {raw:'4'}, 'check', 'next', {raw:'80'}, 'check', 'next', {raw:'14,8'}, 'check', 'next',
    {raw:'need'}, 'check', 'next', 'take', 'take', 'take', 'take', 'answer', {raw:'0'}, 'check', 'next',
    {raw:'−14.8'}, 'check', {raw:'14.8'}, 'check', 'why', 'close',
  ];
  for (const action of inputs) {
    const changed = applyWire(d, action);
    assert.notEqual(changed, d);
    const saved = restore(recordPick(live, 'wire-test', writeWireDraft(changed)));
    assert.ok(saved);
    d = parseWireDraft(saved.picks['wire-test']);
    assert.deepEqual(d, changed);
    assert.deepEqual(runOf(lesson, saved, 100), runOf(lesson, old, 100));
    assert.deepEqual(progressOf(saved, lesson), progressOf(old, lesson));
    assert.deepEqual(skillCheckScore(lesson, saved), skillCheckScore(lesson, old));
    assert.deepEqual(ribbonOf(lesson, saved), ribbonOf(lesson, old));
    assert.deepEqual(trippedUp(lesson, saved), trippedUp(lesson, old));
    live = saved;
  }
  assert.equal(d.id, 'U');
  const malformed = restore(recordPick(live, 'wire-test', '{"v":7}'));
  assert.ok(malformed);
  assert.deepEqual(parseWireDraft(malformed.picks['wire-test']), parseWireDraft());
  assert.deepEqual(runOf(lesson, malformed, 100), runOf(lesson, old, 100));
  assert.deepEqual(runOf(lesson, next(live,lesson,850), 900), {...runOf(lesson, old, 900), ms:3750});
});

test('a shared wrong id cannot attribute a specific formula or chip to a historical pick', () => {
  const stiffness = entriesOf(lessons.hooke).find(e => e.id === 'stiffness');
  assert.ok(stiffness);
  const issue = stiffness.picked('length');
  assert.match(issue.text, /loaded length/i);
  assert.doesNotMatch(issue.text, /16|ΔF/);
  assert.match(issue.hint ?? '', /unloaded|starting length/i);
});
