import assert from 'node:assert/strict';
import { test } from 'node:test';
import { collisions } from '../content/collisions.ts';
import { keepingBalance } from '../content/keeping-balance.ts';
import { momentumLesson } from '../content/momentum.ts';
import { turningForces } from '../content/turning-forces.ts';
import type { BuildScreen } from '../content/types.ts';
import { alternateMomentumBoxes, matchingMomentumBuild } from './momentum-build-orders.ts';
import { parseProgress, recordOutcome, runOf, startState } from './logic.ts';
import { boxesOf, checkBuild, firstHint, restoreBuild, solvedFilled, writeBuildDraft, type BuildDraft, type Filled } from './build.ts';

const boards = new Map<string, BuildScreen>();
for (const lesson of [momentumLesson, collisions, turningForces, keepingBalance]) {
  for (const screen of [...lesson.story, ...lesson.skillCheck]) {
    const key = lesson.id + '/' + screen.id;
    if (screen.kind === 'build') boards.set(key, screen);
    if (screen.kind === 'examCard') {
      for (const part of screen.parts) {
        if (part.kind !== 'build') continue;
        boards.set(key + '.' + part.id, { ...part.build, kind: 'build', id: part.id, prompt: part.text, why: part.why });
      }
    }
  }
}

const alsoValid = new Map([
  ['momentum/head-on', 'mC uC mA uA'],
  ['momentum/skaters', 'mB uB mA uA'],
  ['collisions/head-on', 'mD uD mA uA total'],
  ['balance/box', 'box dBox sana dSana bruno'],
  ['balance/painter', 'plank dPlank painter dPainter length'],
  ['balance/trestles.a', 'plank dPlank painter dPainter length'],
  ['balance/trestles.b', 'plank painter right'],
]);

function placed(key: string, ids: string): Filled {
  const values = ids.split(' ');
  return Object.fromEntries(boxesOf(boards.get(key)!.equation).map((box, i) => [box, values[i]]));
}

function grade(key: string, filled: Filled) {
  const screen = matchingMomentumBuild(key, boards.get(key)!, filled);
  return { screen, ...checkBuild(screen, filled) };
}

test('either complete term may come first, with both signs and the original answer intact', () => {
  for (const [key, ids] of alsoValid) {
    const filled = placed(key, ids);
    const { screen, ok, wrongBoxes } = grade(key, filled);
    assert.ok(ok, key + ': ' + ids);
    assert.deepEqual(wrongBoxes, []);
    assert.deepEqual(solvedFilled(screen), filled);
    assert.equal(screen.result, boards.get(key)!.result);
  }
});

test('correct only the missed sign or length in a reversed layout; keep the other product', () => {
  const key = 'momentum/skaters';
  const filled = placed(key, 'mB plusB mA uA');
  const { screen, wrongBoxes } = grade(key, filled);
  assert.deepEqual(wrongBoxes, ['u₁']);
  assert.equal(firstHint(screen, filled), boards.get(key)!.chips.find(c => c.id === 'plusB')!.hint);
  assert.deepEqual(solvedFilled(screen), placed(key, 'mB uB mA uA'));
  const trestles = 'balance/trestles.a';
  assert.deepEqual(grade(trestles, placed(trestles, 'plank dPlank painter dPainter far')).wrongBoxes, ['L']);
});

function* placements(ids: string[], n: number): Generator<string[]> {
  if (n === 0) { yield []; return; }
  for (const id of ids) {
    for (const tail of placements(ids.filter(x => x !== id), n - 1)) yield [id, ...tail];
  }
}

test('all 16 boards: only the seven named whole-summand permutations add a valid placement', () => {
  let total = 0, accepted = 0;
  const differences: string[] = [];
  for (const [key, board] of boards) {
    const boxes = boxesOf(board.equation);
    const expected = new Set([boxes.map(b => board.boxes[b]).join(' ')]);
    const alternate = alsoValid.get(key);
    if (alternate) expected.add(alternate);
    for (const ids of placements(board.chips.map(c => c.id), boxes.length)) {
      const row = ids.join(' ');
      const { ok } = grade(key, placed(key, row));
      total++;
      if (ok) accepted++;
      if (expected.has(row) !== ok) differences.push(key + ': ' + row);
    }
  }
  assert.equal(boards.size, 16);
  assert.equal(total, 11_524);
  assert.deepEqual(differences, []);
  assert.equal(accepted, 23);
});

test('a change of sign, grouping, coefficient or role is not a second answer', () => {
  const key = 'momentum/skaters';
  const base = boards.get(key)!;
  const swapped = placed(key, 'mB uB mA uA');
  for (const otherKey of [undefined, 'skaters', key + '|2026-12-12', 'other/skaters', 'momentum/head-on', 'constructor']) {
    assert.equal(matchingMomentumBuild(otherKey, base, swapped), base);
  }
  for (const other of [
    { ...base, equation: base.equation.replace('+', '−') },
    { ...base, equation: base.equation.replace('{m₁}', '2{m₁}') },
    { ...base, boxes: { ...base.boxes, 'u₂': 'plusB' } },
    { ...base, chips: base.chips.filter(c => c.id !== 'mB') },
    { ...base, chips: [...base.chips, base.chips[0]] },
  ]) assert.equal(alternateMomentumBoxes(key, other), undefined);

  const salted = { ...base, id: 'skaters|2026-12-12', chips: [...base.chips].reverse() };
  assert.deepEqual(matchingMomentumBuild(key, salted, swapped).boxes, swapped);
  assert.deepEqual(base.boxes, placed(key, 'mA uA mB uB'));
  // Crossed velocities are equidistant from both solutions. Do not mix the best slots of each.
  const mixed = grade(key, placed(key, 'mA uB mB uA'));
  assert.equal(mixed.screen, base);
  assert.deepEqual(mixed.wrongBoxes, ['u₁', 'u₂']);
  for (const id of [null, 'missing', 'uA', 'mB', 'plusB']) {
    assert.equal(grade(key, { ...swapped, 'u₁': id }).ok, false);
  }
  assert.equal(grade(key, { ...swapped, extra: 'uB' }).ok, false);
  const left = 'balance/trestles.b';
  assert.equal(grade(left, placed(left, 'plank right painter')).ok, false);
});

test('the chosen target validates the checked order on reload without rewriting saved results', () => {
  const key = 'momentum/skaters';
  const base = boards.get(key)!;
  const filled = placed(key, 'mB uB mA uA');
  const current = matchingMomentumBuild(key, base, filled);
  for (const old of [true, false]) {
    const draft: BuildDraft = {
      equation: 'confirmed', equationMisses: [], filled, boxMisses: old ? 1 : 0, status: old ? 'revealed' : 'right',
    };
    const outcome = old ? 'revealed' : 'independent';
    const state = {
      ...startState, index: 13, picks: { skaters: writeBuildDraft(draft) }, outcomes: { skaters: outcome },
      wrong: old ? { skaters: ['mB', 'uB', 'mA', 'uA'] } : {},
    };
    const saved = parseProgress(JSON.stringify({ v: 2, lessonId: 'momentum', state }), momentumLesson)!.state;
    // The draft reader must choose the original target for a pre-fix checked miss.
    assert.deepEqual(restoreBuild(old ? base : current, 1, saved.picks.skaters, saved.wrong.skaters, outcome), draft);
    assert.deepEqual(runOf(momentumLesson, saved, 0).outcomes, state.outcomes);
    assert.deepEqual(saved.wrong, state.wrong);
    assert.equal(recordOutcome(saved, 'skaters', old ? 'independent' : 'revealed'), saved);
  }
});
