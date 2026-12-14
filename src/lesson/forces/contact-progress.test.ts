import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalReaction as lesson } from '../../content/normal-reaction.ts';
import { questionIds } from '../../content/types.ts';
import {
  coverButtonLabel, itemsOf, next, parseProgress, progressOf, recordPick, runOf, startState, type LessonState,
} from '../../session/logic.ts';
import { contactResult, parseContactDraft } from './contact-draft.ts';

const last: LessonState = {
  ...startState, index: 19, activeMs: 1800, lastAt: 100,
  picks: { hook: 'more' }, wrong: { 'passenger.a': ['up'] },
  marks: { 'passenger.a': [0, 1], 'passenger.b': [1, 2] },
  outcomes: { 'at-rest': 'independent', 'passenger.a': 'revealed', 'passenger.b': 'assisted' },
};
const restore = (state: LessonState, legacy = false) => parseProgress(
  JSON.stringify({ v: 2, lessonId: 'normal-reaction', revision: legacy ? undefined : lesson.progressRevision, state, updatedAt: 100 }), lesson,
)?.state;

test('Whose force is it? extends only the end of the lesson; historical saves stay at the same checkpoint', () => {
  const prior = [
    'intro', 'hook', 'at-rest', 'weight', 'spring', 'slider', 'what-scales-read', 'slowing', 'second-law',
    'calc', 'reading', 'hook-again', 'pairs', 'pair-sort', 'checkIntro', 'down-slow', 'scales-sort', 'free-fall', 'passenger',
  ];
  assert.deepEqual(itemsOf(lesson).map(x => x.kind === 'screen' ? x.screen.id : x.kind), [...prior.slice(0, 14), 'lift-log', ...prior.slice(14), 'contact-pair']);
  assert.deepEqual(lesson.story.flatMap(questionIds), ['at-rest', 'slowing', 'calc', 'reading', 'hook-again', 'pair-sort', 'lift-log']);
  assert.deepEqual(lesson.skillCheck.flatMap(questionIds), ['down-slow', 'scales-sort', 'free-fall', 'passenger.a', 'passenger.b']);
  assert.deepEqual(questionIds(lesson.challenge!), []);
  for (let index = 0; index <= prior.length; index++) {
    const saved = { ...last, index, finished: index === prior.length };
    assert.deepEqual(restore(saved, true), { ...saved, index: index < 14 ? index : index + 1 });
  }
  assert.equal(coverButtonLabel(lesson, 19), 'Continue · Skill check');
  assert.equal(coverButtonLabel(lesson, 20), 'Continue · Optional challenge');
});

test('wrong, revealed, corrected and skipped extra work leave all scored evidence unchanged', () => {
  const open = next(last, lesson, 100);
  assert.equal(open.index, 20);
  assert.equal(open.finished, false);
  const miss = { v: 1, stage: 'parcel', view: 'checked', size: '2,0 N', direction: 'west', partnerOn: 'parcel', partnerDirection: 'east' };
  const skipped = next(open, lesson, 150);
  assert.equal(skipped.index, 21);
  assert.equal(skipped.finished, true);
  assert.equal(skipped.activeMs, 1850);
  for (const [draft, verdict] of [[miss, 'partner-on'], [{ ...miss, view: 'why' }, 'partner-on'],
    [{ ...miss, partnerOn: 'tray' }, 'correct'], [{ ...miss, v: 8 }, undefined]] as const) {
    const written = recordPick(open, 'contact-pair', JSON.stringify(draft));
    const resumed = restore(written)!;
    assert.deepEqual(resumed, written);
    assert.equal(contactResult(parseContactDraft(resumed.picks['contact-pair'])), verdict);
    assert.deepEqual(runOf(lesson, resumed, 100), runOf(lesson, last, 100));
    assert.deepEqual(progressOf(resumed, lesson), progressOf(last, lesson));
    const finished = next(resumed, lesson, 150);
    assert.deepEqual(restore(finished), finished);
    assert.deepEqual(runOf(lesson, finished, 150), runOf(lesson, skipped, 150));
  }
});
