import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { forceAndAcceleration } from '../content/force-and-acceleration.ts';
import { emptyFilled, restoreBuild, writeBuildDraft } from './build.ts';
import { parseProgress, startState } from './logic.ts';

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
