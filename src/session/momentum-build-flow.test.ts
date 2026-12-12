import { test } from 'node:test';
import assert from 'node:assert/strict';
import { collisions } from '../content/collisions.ts';
import { keepingBalance } from '../content/keeping-balance.ts';
import { momentumLesson } from '../content/momentum.ts';
import type { BuildScreen } from '../content/types.ts';
import {
  checkBuild, emptyFilled, firstHint, restoreBuild, solvedFilled, writeBuildDraft, type BuildDraft, type Filled,
} from './build.ts';
import { matchingExamBuild } from './exam-build.ts';
import { alternateMomentumBoxes } from './momentum-build-orders.ts';
import { examScores, outcomeOf, recordMarks, recordOutcome, startState } from './logic.ts';
import { shuffledChips } from './shuffle.ts';

const skaters = momentumLesson.skillCheck.find(s => s.id === 'skaters') as BuildScreen;
const head = collisions.story.find(s => s.id === 'head-on') as BuildScreen;
const trestles = keepingBalance.skillCheck.find(s => s.id === 'trestles');
const skey = 'momentum/skaters', hkey = 'collisions/head-on';
const swapped = { 'm₁':'mB', 'u₁':'uB', 'm₂':'mA', 'u₂':'uA' };
const headSwap = { ...swapped, 'm₁':'mD', 'u₁':'uD', M:'total' };
function draft(filled: Filled, delta: Partial<BuildDraft> = {}): BuildDraft {
  return { filled, equation: 'confirmed', equationMisses: [], boxMisses: 0, status: 'answering', ...delta };
}

test('unsalted identities choose the same signs, wrong boxes and cues on lesson and salted practice screens', () => {
  for (const screen of [skaters, { ...skaters, id: 'skaters|2026-02-13' }]) {
    assert.ok(checkBuild(screen, swapped, skey).ok);
    for (const key of [undefined, screen.id, skey + '|2026-02-13', 'collisions/skaters']) {
      assert.equal(checkBuild(screen, swapped, key).ok, false);
    }
    const sign = { ...swapped, 'u₁':'plusB' };
    assert.deepEqual(checkBuild(screen, sign, skey).wrongBoxes, ['u₁']);
    assert.equal(firstHint(screen, sign, skey), screen.chips.find(c => c.id === 'plusB')?.hint);
    const mixed = { ...swapped, 'm₁':'mA', 'm₂':'mB' };
    assert.deepEqual(checkBuild(screen, mixed, skey).wrongBoxes, ['u₁', 'u₂']);
  }
});

test('legacy revealed remains locked; a previous retry can confirm the same layout only with help', () => {
  const prior = draft(swapped, { status: 'revealed', boxMisses: 1 });
  const state = { ...startState, outcomes: {skaters: 'revealed' as const}, wrong: {skaters: Object.values(swapped)} };
  assert.deepEqual(restoreBuild(skaters, 1, writeBuildDraft(prior), state.wrong.skaters, 'revealed', skey), prior);
  assert.equal(recordOutcome(state, 'skaters', 'independent'), state);
  const retry = draft(headSwap, { status:'retry', boxMisses:1, equationMisses:['average'] });
  const reopened = restoreBuild(head, 2, writeBuildDraft(retry), ['average', 'mD', 'uD', 'mA', 'uA'], undefined, hkey);
  assert.deepEqual(reopened, { ...retry, status:'answering' });
  assert.equal(outcomeOf(reopened.boxMisses, 'story'), 'assisted');
  const confirmed: BuildDraft = { ...reopened, status: 'right' };
  assert.deepEqual(restoreBuild(head, 2, writeBuildDraft(confirmed, hkey), ['average'], 'assisted', hkey), confirmed);
});

test('validate new swapped checks against the exact board; retain formula-only reveals and partial edits', () => {
  const right = draft(swapped, { status:'right' });
  const accepted = writeBuildDraft(right, skey);
  const restore = (saved: string) => restoreBuild(skaters, 1, saved, [], undefined, skey);
  assert.deepEqual(restore(accepted), right);
  const blank = draft(emptyFilled(skaters));
  for (const bad of [writeBuildDraft(right), writeBuildDraft(right, hkey),
    writeBuildDraft({...right, filled:{...swapped, 'm₂':'mB'}}, skey),
    writeBuildDraft({...right, status:'revealed', boxMisses:1}, skey),
    writeBuildDraft({...right, filled:{...swapped, 'm₂':null}}, skey)])
    assert.deepEqual(restore(bad), blank);
  for (const payload of [
    draft({...swapped, 'u₁':null}),
    draft({...swapped, 'u₁':'plusB'}, {status:'revealed', boxMisses:1}),
    draft(skaters.boxes, {status:'right'}),
  ]) assert.deepEqual(restore(writeBuildDraft(payload, skey)), payload);
  const formula = draft(emptyFilled(head), {equation:'reveal', equationMisses:['average','one']});
  for (const saved of [writeBuildDraft(formula, hkey), writeBuildDraft(formula), '0.5 m/s'])
    assert.deepEqual(restoreBuild(head, 2, saved, formula.equationMisses, 'revealed', hkey), formula);
});

test('trestles checks follow one whole pairing; a wrong length loses just one mark, an old score never changes', () => {
  assert.ok(trestles?.kind === 'examCard');
  const [a,b] = trestles.parts;
  assert.ok(a.kind === 'build' && b.kind === 'build');
  const first = { 'W₁':'plank', 'd₁':'dPlank', 'W₂':'painter', 'd₂':'dPainter', L:'length' };
  const last = { 'W₁':'plank', 'W₂':'painter', R:'right' };
  for (const [part, filled] of [[a,first], [b,last]] as const) {
    const screen = matchingExamBuild('balance/trestles', part, filled);
    assert.deepEqual(solvedFilled(screen), filled);
    assert.equal(checkBuild(screen, filled).ok, true);
    assert.equal(checkBuild(matchingExamBuild('other/trestles', part, filled), filled).ok, false);
  }
  const missed = { ...first, L:'far' };
  const corrected = matchingExamBuild('balance/trestles', a, missed);
  assert.deepEqual(checkBuild(corrected, missed).wrongBoxes, ['L']);
  assert.deepEqual(solvedFilled(corrected), first);
  const old = recordMarks(startState, 'trestles.a', [0,2]);
  assert.equal(recordMarks(old, 'trestles.a', [2,2]), old);
  assert.deepEqual(examScores(trestles, old.marks), [0]);
});

test('change no shuffle unless the entire alternative solution would lead the values row', () => {
  const alternate = alternateMomentumBoxes(skey, skaters)!;
  let protectedRows = 0;
  for (const id of ['skaters|2026-02-13', ...Array.from({length: 1000}, (_, i) => 'skaters|' + i)]) {
    const before = shuffledChips(skaters.chips, skaters.boxes, id);
    const after = shuffledChips(skaters.chips, skaters.boxes, id, alternate);
    const leads = (row: typeof before, boxes: BuildScreen['boxes']) => Object.values(boxes).every((x,i) => row[i].id === x);
    if (!leads(before, alternate)) assert.deepEqual(after, before);
    else protectedRows++;
    for (const order of [skaters.boxes, alternate]) assert.equal(leads(after, order), false);
    assert.deepEqual(after.map(c => c.id).sort(), before.map(c => c.id).sort());
  }
  assert.ok(protectedRows > 0);
});
