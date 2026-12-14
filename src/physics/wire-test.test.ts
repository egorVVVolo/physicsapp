import assert from 'node:assert/strict';
import test from 'node:test';
import { wireLoads, unloadWire, wireInput, wireReturn, checkWire, wireStrips } from './wire-test.ts';

test('loading evidence ends at the peak; use changes from the first reading, not the dial origin', () => {
  for (const [id, lengthM, areaMm2, reading, force, k, E, work, strips] of [
    ['T', 2, .2, [.2, .7, 1.2, 1.7, 2.2], [0, 10, 20, 26, 28], 20, 200, 35, [2.5, 7.5, 11.5, 13.5]],
    ['U', 1.6, .25, [.4, .8, 1.2, 1.6, 2], [0, 5, 10, 14, 16], 12.5, 80, 14.8, [1, 3, 4.8, 6]],
  ] as const) {
    const load = wireLoads[id];
    assert.deepEqual(load, { lengthM, areaMm2, points: reading.map((x, i) => [x, force[i]]) });
    const input = wireInput(load);
    assert.equal(input.lastLinear, 3); // one-based reading number
    assert.equal(input.k, k);
    assert.equal(input.E, E);
    assert.equal(input.win, work);
    assert.deepEqual(input.strips, strips);
    assert.notEqual(input.win, .5 * force[4] * (reading[4] - reading[0]));
    assert.equal(checkWire(id, 'span', id === 'T' ? '3' : '4').kind, 'match');
    assert.equal(checkWire(id, 'span', '2').kind, 'miss');
    assert.equal(checkWire(id, 'decision', 'same').kind, 'miss');
    assert.equal(checkWire(id, 'decision', 'longer').kind, 'miss');
    assert.equal(checkWire(id, 'decision', 'need').kind, 'match');
    assert.equal(checkWire(id, 'decision', '3').kind, 'invalid');
  }
});

test('one shared peak, negative work by the machine on return, positive work back to it', () => {
  for (const [id, points, set, strips, wout, net] of [
    ['T', [[2.2, 28], [1.5, 14], [.8, 0]], .6, [-14.7, -4.9], 19.6, 15.4],
    ['U', [[2, 16], [1.6, 14], [1.2, 10], [.8, 5], [.4, 0]], 0, [-6, -4.8, -3, -1], 14.8, 0],
  ] as const) {
    const path = unloadWire(id);
    assert.deepEqual(path, points);
    assert.deepEqual(path[0], wireLoads[id].points.at(-1));
    const result = wireReturn(wireLoads[id], path);
    assert.deepEqual(result, { set, strips, wout, net });
    assert.equal(checkWire(id, 'wout', '−' + wout).kind, 'miss');
    assert.match(checkWire(id, 'wout', '−' + wout).cue, /machine/);
    assert.equal(checkWire(id, 'wout', String(wout)).kind, 'match');
  }
});

test('unequal dial increments need their own widths; a recovered length need not return all the work', () => {
  const v = { lengthM: 1.5, areaMm2: .3, points: [[.3, 0], [.55, 6], [1.05, 18], [3.05, 24], [7.05, 30]] } as const;
  const input = wireInput(v);
  assert.deepEqual(input.strips, [.75, 6, 42, 108]);
  assert.equal(input.win, 156.75);
  assert.equal(input.lastLinear, 3);
  assert.equal(input.E, 120);
  assert.deepEqual(wireStrips([[7.05, 30], [6.3, 12], [5.8, 0]]), [-15.75, -3]);
  const h = { lengthM: .4, areaMm2: .8, points: [[.3, 0], [.55, 2], [1.05, 6], [1.55, 8], [2.3, 10]] } as const;
  const result = wireReturn(h, [[2.3, 10], [1.55, 4], [1.05, 2], [.55, 1.2], [.3, 0]]);
  assert.deepEqual(result, { set: 0, wout: 7.7, net: 4.8, strips: [-5.25, -1.5, -.8, -.15] });
});

test('compare submitted decimals half-up without binary rounding across a tie', () => {
  for (const [id, field, below, lower, nearUpper, upper] of [
    ['T', 'E', '199.49999999999999999999', '199.5', '200.49999999999999999999', '200.5'],
    ['T', 'win', '34.94999999999999999999', '34.95', '35.04999999999999999999', '35.05'],
    ['T', 'set', '.59499999999999999999', '0.595', '.60499999999999999999', '0.605'],
    ['T', 'wout', '19.54999999999999999999', '19.55', '19.64999999999999999999', '19.65'],
    ['U', 'E', '79.49999999999999999999', '79.5', '80.49999999999999999999', '80.5'],
    ['U', 'win', '14.74999999999999999999', '14.75', '14.84999999999999999999', '14.85'],
  ] as const) {
    assert.equal(checkWire(id, field, below).kind, 'miss');
    assert.equal(checkWire(id, field, lower).kind, 'match');
    assert.equal(checkWire(id, field, nearUpper).kind, 'match');
    assert.equal(checkWire(id, field, upper).kind, 'miss');
  }
  for (const raw of ['+0', '−0.000', '0,00 mm', '.0']) assert.equal(checkWire('U', 'set', raw).kind, 'match');
  for (const raw of ['−.004', '.00000000000000000000001', '.001 mm']) assert.equal(checkWire('U', 'set', raw).kind, 'miss');
});

test('fixed units permit one exact suffix; invalid notation and oversized pastes are not physics errors', () => {
  for (const raw of ['35', ' +35,0 mJ ', '35mJ', '35\u202fmJ', '35' + ' '.repeat(22)]) {
    assert.equal(checkWire('T', 'win', raw).kind, 'match');
  }
  for (const raw of ['', ' ', '35 MJ', '.035 J', '35 m J', '35 m^J', '35.', '３５', '1e-500', 'NaN',
    '35 mJ/s', '35,0.0', '3 5', '35' + ' '.repeat(22) + '8', '35' + ' '.repeat(23), '28+7']) {
    assert.equal(checkWire('T', 'win', raw).kind, 'invalid', raw);
  }
  assert.equal(checkWire('T', 'set', '+,600 mm').kind, 'match');
  assert.equal(checkWire('T', 'E', '200 Gpa').kind, 'invalid');
  assert.equal(checkWire('T', 'E', '200 GPa').kind, 'match');
});

test('hints ask about the evidence, not an inferred wrong method or a later reading', () => {
  const ambiguous = checkWire('T', 'win', '28');
  assert.equal(ambiguous.kind, 'miss');
  assert.match(ambiguous.cue, /both|two/);
  assert.doesNotMatch(ambiguous.cue, /triangle|19\.6|15\.4|return|plastic/);
  assert.doesNotMatch(checkWire('T', 'win', '19.6').cue, /19\.6|15\.4|return|plastic/);
  assert.match(checkWire('T', 'set', '0.8').cue, /zero/);
  assert.match(checkWire('T', 'set', '1.4').cue, /back|recovered/);
});

test('wire retries distinguish dial position, input work and the difference between paths', () => {
  for (const [id, raw] of [['T', '0.80'], ['U', '0.40']] as const) {
    const result = checkWire(id, 'set', raw);
    assert.equal(result.kind, 'miss');
    assert.match(result.cue, /final dial/i);
    assert.doesNotMatch(result.cue, /0\.60|0\.00|returns fully/);
  }
  const input = checkWire('T', 'wout', '35').cue;
  const difference = checkWire('T', 'wout', '15.4').cue;
  assert.match(input, /loading area/);
  assert.match(difference, /between the (two )?paths/);
  assert.doesNotMatch(input + difference, /19\.6/);
});

test('energy-unit slips get the same scale cue on loading as on unloading', () => {
  for (const [id, field, entry] of [
    ['T', 'win', '.035'], ['T', 'win', '35000'], ['T', 'wout', '0.0196'],
    ['U', 'win', '0.0148'], ['U', 'wout', '14800'],
  ] as const) {
    const feedback = checkWire(id, field, entry);
    assert.equal(feedback.kind, 'miss');
    assert.match(feedback.cue, /millijoule/);
    assert.doesNotMatch(feedback.cue, /19\.6|14\.8|35\.0|15\.4/);
  }
  for (const raw of ['0', '.031', '.039', '1']) {
    assert.doesNotMatch(checkWire('T', 'win', raw).cue, /millijoule/);
  }
});
