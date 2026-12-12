import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assessTransfer, cartInputs, solveCarts, solveTransfer, transferInputs } from './contact-pair.ts';

test('swapping the carts changes their order, not their labels, masses or the push', () => {
  const given = { mass: { A: 0.60, B: 0.40 }, handN: 1.50 };
  assert.deepEqual(cartInputs(), { rear: 'A', front: 'B', ...given });
  assert.deepEqual(cartInputs('B'), { rear: 'B', front: 'A', ...given });
});

function near(actual: number, expected: number) {
  assert.ok(Math.abs(actual - expected) < 1e-12, `expected ${expected}, got ${actual}`);
}

for (const [rear, front, push, rearNet] of [['A', 'B', 0.60, 0.90], ['B', 'A', 0.90, 0.60]] as const) {
  test(`hand on ${rear}: contact pushes ${front}, pushes back on ${rear} and is internal to A+B`, () => {
    const input = cartInputs(rear);
    const behind = solveCarts(input, rear);
    const ahead = solveCarts(input, front);
    const both = solveCarts(input, 'A+B');
    const hand = { by: 'hand', on: rear, n: 1.50 };
    const contact = { by: rear, on: front, n: ahead.contactN };
    const reaction = { by: front, on: rear, n: -ahead.contactN };

    for (const view of [behind, ahead, both]) {
      near(view.totalMass, 1);
      near(view.a, 1.50);
      near(view.contactN, push);
      assert.deepEqual(view.contacts, [contact, reaction]);
    }
    assert.deepEqual(ahead.external, [contact]);
    assert.deepEqual(behind.external, [hand, reaction]);
    assert.deepEqual(both.external, [hand]);
    near(ahead.netN, push);
    near(behind.netN, rearNet);
    near(both.netN, 1.50);
  });
}

test('for other masses the force sum uses the outlined mass; swapping preserves acceleration', () => {
  for (const [A, B, handN] of [[2.3, 0.7, 4.2], [4, 4, 7], [0.25, 1.75, 12]]) {
    const mass = { A, B };
    const forward = { ...cartInputs('A'), mass, handN };
    const swapped = { ...cartInputs('B'), mass, handN };
    const first = solveCarts(forward, 'A+B');
    const second = solveCarts(swapped, 'A+B');
    near(first.a, second.a);
    near(first.contactN + second.contactN, handN);
    for (const input of [forward, swapped]) {
      for (const boundary of ['A', 'B', 'A+B'] as const) {
        const view = solveCarts(input, boundary);
        near(view.targetMass, boundary === 'A+B' ? A + B : mass[boundary]);
        near(view.netN, view.targetMass * view.a);
        near(view.contacts[0].n + view.contacts[1].n, 0);
        near(view.external.reduce((sum, f) => sum + f.n, 0), view.netN);
      }
    }
  }
});

test('both transfer prompts have only the identities, load mass and signed sensor readings', () => {
  assert.deepEqual(transferInputs, {
    parcel: { body: 'parcel', support: 'tray', mass: 2.5, t0: 0, t1: 2, v0: -0.60, v1: -2.20 },
    suitcase: { body: 'suitcase', support: 'floor', mass: 3, t0: 0, t1: 1, v0: 3, v1: 2.5 },
  });
});

test('westbound parcel: the tray alone supplies the horizontal force and receives the return push', () => {
  const { dt, dv, a, force, partner } = solveTransfer(transferInputs.parcel);
  near(dt, 2);
  near(dv, -1.60);
  near(a, -0.80);
  assert.deepEqual(force, { by: 'tray', on: 'parcel', n: -2 });
  assert.deepEqual(partner, { by: 'parcel', on: 'tray', n: 2 });

  // Independent extension: 5 kg tray; drive on tray alone is 6 N west, not 6 N on the parcel.
  const drive = -6;
  near(drive + partner.n, -4);
  near((drive + partner.n) / 5, a);
  near((drive + partner.n + force.n) / 7.5, a);
});

test('eastbound suitcase still needs westward friction while slowing', () => {
  const { dt, dv, a, force, partner } = solveTransfer(transferInputs.suitcase);
  near(dt, 1);
  near(dv, -0.50);
  near(a, -0.50);
  assert.deepEqual(force, { by: 'floor', on: 'suitcase', n: -1.5 });
  assert.deepEqual(partner, { by: 'suitcase', on: 'floor', n: 1.5 });
});

test('a later sensor interval and a changed mass can reverse the force without reversing travel', () => {
  const input = { ...transferInputs.parcel, mass: 3.2, t0: 4, t1: 6.5, v0: -4, v1: -1 };
  const { dt, dv, a, force, partner } = solveTransfer(input);
  near(dt, 2.5);
  near(dv, 3);
  near(a, 1.2);
  near(force.n, 3.84);
  near(partner.n, -3.84);
  near(force.n * dt, input.mass * dv);
});

const answer = { magnitude: 2, direction: 'west', partnerOn: 'tray', partnerDirection: 'east' } as const;
const { parcel, suitcase } = transferInputs;

test('a number alone cannot complete the diagram; unparsed or signed magnitudes get no physics verdict', () => {
  for (const field of Object.keys(answer)) {
    assert.equal(assessTransfer(parcel, { ...answer, [field]: undefined }), 'incomplete', field);
  }
  for (const magnitude of [NaN, Infinity, -Infinity, -2, 0]) {
    assert.equal(assessTransfer(parcel, { ...answer, magnitude }), 'format');
  }
});

test('both directions and the partner recipient must be correct in the current problem', () => {
  assert.equal(assessTransfer(parcel, answer), 'correct');
  assert.equal(assessTransfer(parcel, { ...answer, direction: 'east' }), 'direction');
  assert.equal(assessTransfer(parcel, { ...answer, partnerOn: 'parcel' }), 'partner-on');
  assert.equal(assessTransfer(parcel, { ...answer, partnerDirection: 'west' }), 'partner-direction');
  assert.equal(assessTransfer(suitcase, { ...answer, magnitude: 1.5 }), 'partner-on');
  assert.equal(assessTransfer(suitcase, { ...answer, magnitude: 1.5, partnerOn: 'floor' }), 'correct');
});

test('a positive slope reverses both answers, not the recipient', () => {
  const eastward = { ...parcel, v0: -2.20, v1: -0.60 };
  assert.equal(assessTransfer(eastward, answer), 'direction');
  assert.equal(assessTransfer(eastward, { ...answer, direction: 'east', partnerDirection: 'west' }), 'correct');
});

test('the 0.001 N window includes both endpoints without accepting adjacent misses', () => {
  for (const magnitude of [1.999, 2.001]) {
    assert.equal(assessTransfer(parcel, { ...answer, magnitude }), 'correct');
  }
  for (const magnitude of [1.99899, 2.00101]) {
    assert.equal(assessTransfer(parcel, { ...answer, magnitude }), 'magnitude');
  }
  // 3.841 - 3.84 is slightly larger than 0.001 in binary floating point.
  const later = { ...parcel, mass: 3.2, t0: 4, t1: 6.5, v0: -1, v1: -4 };
  assert.equal(assessTransfer(later, { ...answer, magnitude: 3.841 }), 'correct');
});

test('only a unique wrong magnitude gets a specific cue, recomputed for the current readings', () => {
  for (const [magnitude, cue] of [[2.75, 'final-velocity'], [0.8, 'acceleration'], [1.6, 'velocity-change']] as const) {
    assert.equal(assessTransfer(parcel, { ...answer, magnitude }), cue);
  }
  // With a 1 s interval, |a| and |Δv| are numerically identical. Do not infer either method.
  const second = { ...answer, partnerOn: 'floor' } as const;
  assert.equal(assessTransfer(suitcase, { ...second, magnitude: 0.5 }), 'magnitude');
  assert.equal(assessTransfer(suitcase, { ...second, magnitude: 2.75 }), 'magnitude');
  assert.equal(assessTransfer(suitcase, { ...second, magnitude: 7.5 }), 'final-velocity');

  // Starting from rest with unit mass, the correct answer can match every distractor.
  const fromRest = { ...parcel, mass: 1, t1: 1, v0: 0, v1: -2 };
  assert.equal(assessTransfer(fromRest, answer), 'correct');
});

test('no slip at constant velocity does not require a nonzero horizontal force', () => {
  const steady = { ...parcel, v1: parcel.v0 };
  const { force, partner } = solveTransfer(steady);
  assert.equal(force.n, 0);
  assert.equal(partner.n, 0);
  // A small positive number within tolerance cannot give a zero vector a direction.
  assert.notEqual(assessTransfer(steady, { ...answer, magnitude: 0.0005, partnerDirection: 'west' }), 'correct');
});
