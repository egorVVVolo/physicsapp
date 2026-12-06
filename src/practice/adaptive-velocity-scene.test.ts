import test from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from '../content/lessons.ts';
import { velocityAdaptiveEntry, velocityAdaptiveRetry } from '../content/motion/adaptive-velocity-cases.ts';
import { itemsOf, next, parseProgress, startState } from '../session/logic.ts';
import { hintAdaptiveVelocity, startAdaptiveVelocity, submitAdaptiveVelocity, type VelocityAreaCase } from './adaptive-velocity-policy.ts';
import { writeAdaptiveVelocityResume } from './adaptive-velocity-resume.ts';
import { mayOfferCompactVelocityAreas } from './adaptive-velocity-scene.ts';
import { bankOf } from './bank.ts';

const empty = { positive: '', negative: '', net: '' };
const draftFor = ({ expected }: VelocityAreaCase) => ({ positive: String(expected.positive), negative: String(expected.negative), net: String(expected.net) });
const entryDraft = draftFor(velocityAdaptiveEntry);
const checkpoint = submitAdaptiveVelocity(startAdaptiveVelocity(velocityAdaptiveEntry), velocityAdaptiveEntry, entryDraft).state;
const offer = { step: 'offer' as const, checkpoint, entryDraft, followupDraft: empty };

test('only revalidated independent pilot evidence can offer the reversible scene choice', () => {
  assert.ok(mayOfferCompactVelocityAreas(writeAdaptiveVelocityResume(offer)));
  assert.equal(mayOfferCompactVelocityAreas(null), false);
  assert.equal(mayOfferCompactVelocityAreas('{broken'), false);
  assert.equal(mayOfferCompactVelocityAreas(JSON.stringify({ gold: true, activeMs: 200 })), false);
  assert.equal(mayOfferCompactVelocityAreas(writeAdaptiveVelocityResume({ ...offer, entryDraft: { ...entryDraft, negative: '8' } })), false);
  assert.equal(mayOfferCompactVelocityAreas(writeAdaptiveVelocityResume({ ...offer, checkpoint: { ...checkpoint, caseId: 'earlier-graph' } })), false);
  assert.equal(mayOfferCompactVelocityAreas(writeAdaptiveVelocityResume({ ...offer, checkpoint: { ...checkpoint, hintUsed: true } })), false);
});

test('using a hint on the entry does not qualify, even after a correct fresh retry', () => {
  const hinted = hintAdaptiveVelocity(startAdaptiveVelocity(velocityAdaptiveEntry));
  const supported = submitAdaptiveVelocity(hinted, velocityAdaptiveEntry, entryDraft).state;
  assert.equal(supported.checkpoint, 'support');
  const tryDraft = draftFor(velocityAdaptiveRetry);
  const followup = submitAdaptiveVelocity(startAdaptiveVelocity(velocityAdaptiveRetry), velocityAdaptiveRetry, tryDraft).state;
  assert.equal(followup.checkpoint, 'ready');
  assert.equal(mayOfferCompactVelocityAreas(writeAdaptiveVelocityResume({
    step: 'retry-result', checkpoint: supported, entryDraft, followup, followupDraft: tryDraft,
  })), false);
});

test('both historic saves enter the same ungraded turn and ordinary Continue retains the graded next step', () => {
  const lesson = lessons['velocity-graph'];
  for (const [revision, index] of [[5, 2], [6, 3]]) {
    const saved = JSON.stringify({ v: 2, lessonId: lesson.id, revision, state: { ...startState, index }, updatedAt: 1 });
    const loaded = parseProgress(saved, lesson);
    assert.ok(loaded);
    assert.equal(loaded.state.index, 3);
    const scenes = itemsOf(lesson);
    const turn = scenes[loaded.state.index];
    assert.ok(turn.kind === 'screen' && turn.screen.id === 'turn' && turn.screen.kind === 'lab');
    const continued = next(loaded.state, lesson, 2);
    const graded = scenes[continued.index];
    assert.ok(graded.kind === 'screen' && graded.screen.id === 'area-reasoning' && graded.screen.kind === 'spotError');
    assert.deepEqual(continued.outcomes, loaded.state.outcomes);
    assert.deepEqual(continued.marks, loaded.state.marks);
    assert.equal(continued.finished, false);
  }
  const bank = bankOf([lesson.id]);
  assert.ok(!bank.some(item => item.screen.id === 'turn'));
  assert.ok(bank.some(item => item.screen.id === 'area-reasoning'));
});
