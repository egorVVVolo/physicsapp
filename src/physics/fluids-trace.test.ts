import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  analyseSample, assessEta, compareDrag, estimate, gapModel, passesTiming, trace,
} from './fluids-trace.ts';

function close(value: number, expected: number) {
  assert.ok(Math.abs(value - expected) < 1e-10, `${value} vs ${expected}`);
}

test('the finish clock cannot tell the runs apart; equal distances and the full split range can', () => {
  for (const log of [trace.R, trace.S]) assert.equal(log.reduce<number>((a, b) => a + b, 0), 12);
  assert.equal(passesTiming(trace.R), false);
  assert.equal(passesTiming(trace.S), true);
  assert.equal(passesTiming(trace.repeatS), true, 'the repeat is right on the inclusive 0.02 s boundary');
  assert.equal(passesTiming([4, 4.01, 4.02]), true);
  assert.equal(passesTiming([4.011, 4, 3.99]), false, 'adjacent differences alone are not enough');
  assert.equal(passesTiming([4, 4, 3.90]), false);
  assert.equal(passesTiming([0, 0, 0]), false);
  assert.equal(passesTiming([NaN, 4, 4]), false);
});

test('one radius, three gaps and S alone give the SI estimate', () => {
  assert.equal(trace.diameterMm, 3);
  assert.equal(trace.gapCm, 4);
  close(estimate.radiusM, 0.0015);
  close(estimate.speed, 0.0100);
  close(estimate.eta, 0.981);
});

test('read complete Pa s decimals; a malformed value is not a physics attempt', () => {
  for (const s of ['0.98', '0,981', ' .981 ', '+.981', '0.981 Pa s', '0.981Pa·s', '0.976', '0.986']) {
    assert.equal(assessEta(s), 'right', s);
  }
  for (const s of ['0.975999', '0.986001', '1', '0', '−0.981', '-0.98']) {
    assert.equal(assessEta(s), 'other', s);
  }
  for (const s of ['', ' ', '.', '+', '1.', '1e-', '1e9999', 'NaN', '∞', '0.981 cm/s', '0.981 Pa',
    '0.981 pA s', '981 mPa s', '0.981.0', '0.981 0', '0,98,1', '1/2', '1'.repeat(500)]) {
    assert.equal(assessEta(s), 'invalid', s);
  }
});

test('possible slips elicit different questions, not a diagnosis or automatic reveal', () => {
  const cases = {
    '0.00981': 'cm', '.327': 'gates', '2.94': 'gates', '3.924': 'squared', '.49': 'linear',
    '1.57': 'weight', '2.1582': 'sum', '0.785': 'log', '1.1772': 'log', '42': 'other',
  };
  for (const [s, cue] of Object.entries(cases)) assert.equal(assessEta(s), cue, s);
});

test('use the same viscosity, the observed speed and one force in mN, not a refit or a rounded subtraction', () => {
  const large = analyseSample('large');
  close(large.speed, 0.125);
  close(large.modelSpeed, 0.160);
  close(large.requiredMilliN, 1000 * (4 / 3) * Math.PI * 0.006 ** 3 * 2000 * 9.81);
  close(large.predictedMilliN, 1000 * 6 * Math.PI * 0.981 * 0.006 * 0.125);
  close(large.predictedMilliN / large.requiredMilliN, 0.78125);
  assert.equal(large.verdict, 'low');

  const control = analyseSample('control');
  close(control.speed, 0.015625);
  close(control.modelSpeed, control.speed);
  close(control.requiredMilliN, 1000 * (4 / 3) * Math.PI * 0.001875 ** 3 * 2000 * 9.81);
  close(control.predictedMilliN, control.requiredMilliN);
  assert.equal(control.verdict, 'fits');
});

test('5% of the required force is inclusive on either side, not 5% of the prediction', () => {
  assert.equal(compareDrag(9.5, 10), 'fits');
  assert.equal(compareDrag(10.5, 10), 'fits');
  assert.equal(compareDrag(9.499, 10), 'low');
  assert.equal(compareDrag(10.501, 10), 'high');
});

test('three positive measurements are required and invalid forces are never a fit', () => {
  for (const times of [[], [4], [4, 4], [4, 4, 4, 4]]) assert.equal(passesTiming(times), false);
  for (const [predicted, required] of [[NaN, 10], [4, NaN], [0, 0], [Infinity, Infinity], [-1, 5]]) {
    assert.equal(compareDrag(predicted, required), 'invalid');
  }
  assert.equal(compareDrag(0, 10), 'low');
});

test('decimal thresholds survive binary round-off without rounding a real miss into a match', () => {
  // 4.01 + 0.02 can land one representable number below 4.03.
  assert.equal(passesTiming([4.01, 4.02, 4.03]), true);
  assert.equal(passesTiming([4.01, 4.02, 4.0300000001]), false);
  assert.equal(compareDrag(0.09595, 0.101), 'fits');
  assert.equal(compareDrag(0.04515, 0.043), 'fits');
  assert.equal(compareDrag(0.0959499999, 0.101), 'low');
  assert.equal(compareDrag(0.0451500001, 0.043), 'high');
});

test('the mental shortcut gives the same drag ratio as the full force balance, using the same liquid', () => {
  for (const id of ['large', 'control'] as const) {
    const { scale, predictedTime, observedTime } = gapModel(id);
    const { predictedMilliN, requiredMilliN, verdict } = analyseSample(id);
    close(scale, id === 'large' ? 4 : 1.25);
    close(predictedTime, id === 'large' ? 0.25 : 2.56);
    close(observedTime, id === 'large' ? 0.32 : 2.56);
    close(predictedTime / observedTime, predictedMilliN / requiredMilliN);
    assert.equal(compareDrag(predictedTime, observedTime), verdict);
  }
  close(estimate.densityTerm, 0.009);
  close(estimate.densityTerm / (9 * estimate.speed) * trace.g, estimate.eta);
});
