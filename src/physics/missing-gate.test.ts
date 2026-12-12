import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  gateRuns, gateExample, gateVelocity, gateCheck, gatePrediction, gateObservation,
} from './missing-gate.ts';

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-10, a + ' ≠ ' + b);

test('the flag, not the gap or contact time, sets the speed; the video supplies its sign', () => {
  const {flagMm, reading} = gateExample;
  assert.equal(flagMm, 35);
  assert.deepEqual(reading, { ms: 50, dir: 'left' });
  near(gateVelocity(flagMm, reading), -0.035 / 0.050);
  near(gateVelocity(flagMm, { ...reading, dir: 'right' }), 0.70);
});

for (const [id, values] of [
  ['light', [48, 0.25, 0.40, 2.40, -0.60, -0.48, 1.20, 40, 0.36, 0.72, 0.168]],
  ['trail', [60, 0.20, 0.50, 1.50, -2.00, -2.50, -0.40, 150, -0.70, 0.80, 0.210]],
] as const) {
  test(id + ': predict with three readings; measure with the fourth and verify by changes', () => {
    const [flag, a, b, uA, uB, vA, vB, ms, total, change, gap] = values;
    const run = gateRuns[id];
    assert.deepEqual(Object.keys(run).sort(), ['aKg', 'afterA', 'bKg', 'beforeA', 'beforeB', 'flagMm']);
    assert.deepEqual([run.flagMm, run.aKg, run.bKg], [flag, a, b]);
    const pred = gatePrediction(run);
    near(pred.uA, uA); near(pred.uB, uB); near(pred.vA, vA);
    near(pred.total, total);
    near(pred.vB, vB);
    near(pred.vB, uB - a * (vA - uA) / b);
    const measured = gateObservation(id);
    assert.deepEqual(measured.afterB, { ms, dir: vB > 0 ? 'right' : 'left' });
    near(measured.vB, vB);
    near(measured.total, total);
    near(measured.changeA, -change);
    near(measured.changeB, change);
    near((measured.vB - pred.vA) * 0.1, gap);
    // Altering a hypothetical input changes the prediction, never the recorded fourth field.
    assert.notEqual(gatePrediction({...run, afterA: { ...run.afterA, ms: 120 }}).vB, pred.vB);
    assert.deepEqual(gateObservation(id), measured);
  });
}

test('a signed field labelled m/s accepts numeric equivalents and explicit velocity units only', () => {
  for (const raw of ['+1.20','1.2','1.200 m/s','1,2', ' 1.2 m s⁻¹ '])
    assert.equal(gateCheck('light', raw).kind, 'match', raw);
  for (const raw of ['−0.40','-0,4','-.4','−.40 m/s', '-0.4 m s^-1'])
    assert.equal(gateCheck('trail', raw).kind, 'match', raw);
  for (const raw of ['','−', '1.2 s', '1.2 kg m/s', '120 cm/s','1.20 ms','1.2 m/s²',
    '1.20 m/s!!!','1..2','+-1.2','NaN','Infinity','0x1','1,2,0','2 − 0.8', '0'.repeat(40)+'1.2'])
    assert.equal(gateCheck('light', raw).kind, 'invalid', raw);
});

test('exact simulated values use an inclusive, local ±0.001 m/s, not a rounded display', () => {
  for (const raw of ['1.199','1.201','1.20001']) assert.equal(gateCheck('light', raw).kind, 'match', raw);
  for (const raw of ['1.198999','1.201001','-1.2','0']) assert.equal(gateCheck('light', raw).kind, 'miss', raw);
  for (const raw of ['−0.399','-0.401']) assert.equal(gateCheck('trail', raw).kind, 'match', raw);
  for (const raw of ['−0.398999','-0.401001','0.4']) assert.equal(gateCheck('trail', raw).kind, 'miss', raw);
});

test('wrong-number cues are next checks, not a diagnosis or the missing observation', () => {
  for (const [id, raw, pattern] of [
    ['light','0.60',/A.*(?:after|leave)/i], ['light','2.40',/(incoming|before)/i],
    ['light','1.80',/change/i], ['light','0.90',/A.*momentum/i],
    ['light','0.554',/(stick|join|together)/i], ['light','0.48',/unit/i],
    ['trail','0.4',/(turn|reverse)/i], ['trail','1.60',/change/i],
    ['trail','-1.40',/A.*momentum/i], ['trail','-1.00',/(stick|join|together)/i],
  ] as const) {
    const verdict = gateCheck(id, raw);
    assert.equal(verdict.kind, 'miss', raw);
    assert.match(verdict.cue, pattern);
    assert.doesNotMatch(verdict.cue, /you (?:forgot|used|ignored|added|took|dropped)|40 ms|150 ms|1\.2|0\.4/i);
  }
});
