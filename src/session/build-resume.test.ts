import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { forceAndAcceleration } from '../content/force-and-acceleration.ts';
import { emptyBox, emptyFilled, fillBox, restoreBuild, writeBuildDraft } from './build.ts';
import { parseProgress, recordPick, runOf, startState } from './logic.ts';

const screen = forceAndAcceleration.story.find(x => x.id === 'first-a' && x.kind === 'build');
if (!screen || screen.kind !== 'build') throw new Error('Missing representative two-stage build');
const blank = emptyFilled(screen);
const restore = (value: string | undefined, misses: string[] = [], outcome?: 'independent' | 'assisted' | 'revealed') => restoreBuild(screen, 2, value, misses, outcome);

test('versioned build draft survives progress parsing; an old numeric draft does not', () => {
  const draft = writeBuildDraft({ ...restore(undefined), equation: 'retry', equationMisses: ['pull'] });
  for (const [value, expected] of [[draft, draft], ['100', undefined]]) {
    const save = JSON.stringify({ v: 2, lessonId: 'f-ma', state: { ...startState, index: 2, picks: { 'first-a': value } } });
    assert.equal(parseProgress(save, forceAndAcceleration)?.state.picks['first-a'], expected);
  }
});

test('partially placed wrong chips and a later clear restore as edits, never as new attempts or marks', () => {
  const state = { ...startState, index: 2, wrong: { 'first-a': ['pull'] }, marks: {} };
  const confirmed = { ...restore(undefined), equation: 'confirmed' as const, equationMisses: ['pull'] };
  const withDraft = (filled: typeof blank) => {
    // Use the ordinary state writer and reader, as a web reload or a native resume would.
    const recorded = recordPick(state, 'first-a', writeBuildDraft({ ...confirmed, filled }));
    const saved = parseProgress(JSON.stringify({ v: 2, lessonId: 'f-ma', state: recorded }), forceAndAcceleration)?.state;
    assert.ok(saved);
    assert.deepEqual(saved.outcomes, state.outcomes);
    assert.deepEqual(saved.wrong, state.wrong);
    assert.deepEqual(saved.marks, state.marks);
    assert.equal(Object.hasOwn(runOf(forceAndAcceleration, saved, 1), 'picks'), false);
    return restore(saved.picks['first-a'], saved.wrong['first-a']);
  };
  const partial = withDraft(fillBox(blank, 'friction', 'pull'));
  assert.deepEqual(partial.filled, { ...blank, pull: 'friction' });
  assert.equal(partial.status, 'answering');
  assert.equal(partial.boxMisses, 0);
  assert.deepEqual(partial.equationMisses, ['pull']);
  assert.deepEqual(withDraft(emptyBox(partial.filled, 'pull')), confirmed);
});

test('box misses count checks, not wrong chips, and may share choice IDs', () => {
  const draft = { ...restore(undefined), equation: 'confirmed' as const, boxMisses: 1, status: 'retry' as const, filled: { pull: 'friction', friction: 'pull', mass: 'mass' } };
  assert.deepEqual(restore(writeBuildDraft(draft), ['friction', 'pull']), draft);
});

test('an equation-only reveal resumes before the blank substitution even with a stored outcome', () => {
  const draft = { ...restore(undefined), equation: 'reveal' as const, equationMisses: ['pull', 'added'] };
  assert.deepEqual(restore(writeBuildDraft(draft), ['pull', 'added'], 'revealed'), draft);
  assert.deepEqual(restore(undefined, ['pull', 'added'], 'revealed'), draft);
  assert.deepEqual(draft.filled, blank);
});

test('legacy overlapping misses cannot reveal a final answer or manufacture multiple misses', () => {
  const draft = restore('4.0 m/s²', ['pull', 'pull', 'friction']);
  assert.equal(draft.status, 'answering');
  assert.equal(draft.boxMisses, 1);
  assert.deepEqual(draft.filled, blank);
});

test('a malformed draft cannot spend another try or pass substitution', () => {
  const valid = { ...restore(undefined), equation: 'confirmed' as const, boxMisses: 1, status: 'retry' as const, filled: { pull: 'friction', friction: 'pull', mass: 'mass' } };
  const invalid = writeBuildDraft({ ...valid, filled: { pull: 'mass', friction: 'mass', mass: 'mass' } });
  assert.deepEqual(restore(invalid), restore(undefined));
});
