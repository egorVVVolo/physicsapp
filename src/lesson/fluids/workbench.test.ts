import assert from 'node:assert/strict';
import test from 'node:test';
import * as bench from './workbench.ts';
const { fluidExperiment, checkExperiment, raftTrial, currentTrial, checkTransfer, samples } = bench;
import { lessons } from '../../content/lessons.ts';

test('only the six Fluids text pages run an experiment; no new graded keys', () => {
  const found: string[] = [];
  for (const lesson of Object.values(lessons)) {
    for (const s of [...lesson.story, ...lesson.skillCheck]) {
      if (!fluidExperiment(lesson.id, s.id)) continue;
      assert.equal(s.kind, 'text');
      found.push(lesson.id + '/' + s.id);
    }
  }
  assert.deepEqual(found.sort(), ['density-upthrust/density', 'density-upthrust/floating',
    'density-upthrust/upthrust', 'viscosity/flow', 'viscosity/stokes', 'viscosity/viscosity']);
  for (const [lesson, id] of [['average-speed', 'density'], ['density-upthrust', 'flow'], ['viscosity', 'floating'],
    ['viscosity', 'constructor'], ['density-upthrust', '__proto__']]) assert.equal(fluidExperiment(lesson, id), false);
});

test('density requires three lengths and a cubic conversion; errors are distinct', () => {
  const rho = 0.032 / (0.05 * 0.04 * 0.02);
  assert.equal(checkExperiment('density', rho.toFixed(2)).status, 'right');
  assert.equal(checkExperiment('density', ' 800,00 ').status, 'right');
  assert.match(checkExperiment('density', '0.8').message, /g cm⁻³/);
  assert.match(checkExperiment('density', '40').message, /volume/);
  for (const bad of ['', 'NaN', '8e', '800-', '80.0.0', '8,00,0', '800 kg', '-800', '800π']) {
    assert.equal(checkExperiment('density', bad).status, 'invalid');
  }
  assert.equal(checkExperiment('density', '801').status, 'retry');
});

test('displacement follows only the wetted portion; draft changes on loading', () => {
  const displaced = 5 * 4 * (6 - 4);
  assert.equal(checkExperiment('upthrust', String(displaced)).status, 'right');
  for (const wrong of ['80', '120']) assert.equal(checkExperiment('upthrust', wrong).status, 'retry');
  const volume = (120 + 60) / 1;
  assert.ok(raftTrial, 'A physical trial is not a forecast');
  const before = raftTrial('empty');
  const after = raftTrial('cargo');
  assert.ok(Math.abs(before.fraction - 120 / 240) < 1e-12);
  assert.ok(Math.abs(after.fraction - volume / 240) < 1e-12);
  assert.equal(after.grams, 60);
  assert.ok(Math.abs(after.volume - before.volume - 60) < 1e-12);
  // A guess never becomes a model configuration or an apparent equilibrium.
  assert.equal(raftTrial('loaded').fraction, before.fraction);
  assert.ok(Math.abs(raftTrial('limit').fraction - 1) < 1e-12);
  assert.equal(checkExperiment('floating', 'loaded').status, 'right');
});

test('flow is instantaneous; relative velocity reverses the intuitive drag direction', () => {
  const relativeDown = 2 - 3;
  assert.equal(checkExperiment('viscosity', relativeDown < 0 ? 'down' : 'up').status, 'right');
  assert.equal(checkExperiment('flow', 'B').status, 'right');
  for (const name of ['flow', 'upthrust', 'viscosity', 'floating'] as const) {
    const choices = samples[name].choices;
    assert.equal(choices.filter(c => checkExperiment(name, c.value).status === 'right').length, 1);
    assert.equal(checkExperiment(name, '').status, 'invalid');
    assert.equal(checkExperiment(name, 'toString').status, 'invalid');
  }
});

test('drag in micronewtons: verify radius, both millimetre conversions and rounding', () => {
  const drag = 3 * Math.PI * 0.90 * 0.0016 * 0.005 * 1e6;
  assert.equal(drag.toFixed(1), '67.9');
  for (const n of [drag.toFixed(1), String(drag), '67,9']) assert.equal(checkExperiment('stokes', n).status, 'right');
  assert.match(checkExperiment('stokes', (2 * drag).toFixed(1)).message, /diameter/);
  assert.match(checkExperiment('stokes', String(drag * 1e-6)).message, /newtons/);
  for (const n of ['67.8', '67.95', '0', '68', '67900']) assert.equal(checkExperiment('stokes', n).status, 'retry');
});

test('depth, density and temperature transfers require consistent paired readings', () => {
  const plain = (s?: string) => s?.replaceAll('\u00a0', ' ') ?? '';
  const depth = lessons['density-upthrust'].story.find(s => s.id === 'deeper');
  const equal = lessons['density-upthrust'].story.find(s => s.id === 'denser');
  const temp = lessons.viscosity.story.find(s => s.id === 'warm');
  assert.ok(depth?.kind === 'explore' && equal?.kind === 'explore' && temp?.kind === 'explore');
  const reading = ((0.78 - 1000 * 0.05 * 0.05 * 0.04) * 9.81).toFixed(2);
  assert.match(plain(depth.question.prompt), /4 cm.*6 cm/);
  const readingLabel = plain(depth.question.options.find(o => o.correct)?.label);
  assert.ok(readingLabel.includes(reading + ' N') && readingLabel.includes('100 cm³'));
  const loadAtWaterDensity = 0.78 * 1000;
  const level = (5920 + 300 + loadAtWaterDensity) / 500;
  assert.ok(plain(equal.question.options.find(o => o.correct)?.label).includes(level.toFixed(2) + ' cm'));
  const speed = 2 * 1e-6 * (7800 - 1260) * 9.81 / (9 * 0.612);
  const duration = (0.100 / speed).toFixed(2);
  assert.notEqual(duration, '9.89');
  assert.match(plain(temp.question.prompt), /30 °C.*10[.]0 cm/);
  assert.ok(plain(temp.question.options.find(o => o.correct)?.label).includes(duration + ' s'));
});

test('flipping the reference frame changes the velocity arrow but never changes drag', () => {
  assert.ok(currentTrial, 'The viewport needs a physical reference frame');
  const standing = currentTrial('bench', false);
  const riding = currentTrial('water', false);
  assert.deepEqual(standing, { bead: 2, water: 3, drag: 'down' });
  assert.deepEqual(riding, { bead: -1, water: 0, drag: 'down' });
});

test('immediately rerun the model with a genuine change to the current', () => {
  assert.equal(typeof currentTrial, 'function', 'The new settings must run a fresh model');
  assert.equal(typeof checkTransfer, 'function');
  assert.deepEqual(currentTrial('water', true, 'up'), { bead: 4, water: 0, drag: 'up' });
  assert.deepEqual(currentTrial('bench', true, 'match'), { bead: 2, water: 2, drag: 'none' });
  assert.equal(checkTransfer('viscosity', 'match').status, 'right');
  assert.match(checkTransfer('viscosity', 'up').message, /opposite/i);
  assert.equal(checkTransfer('viscosity', 'None').status, 'invalid');
});

test('solve for additional load at the full-displacement limit rather than total mass', () => {
  assert.ok(checkTransfer, 'The lab needs a fresh transfer');
  assert.equal(checkTransfer('floating', '120,0').status, 'right');
  assert.match(checkTransfer('floating', '240').message, /box weighs/);
  assert.match(checkTransfer('floating', '60').message, /three quarters/);
  assert.equal(checkTransfer('floating', '120 g').status, 'invalid');
});

test('instrument readings replace repeated givens without hiding them from a screen reader', () => {
  assert.match(samples.density.instrument, /32 grams.*5, 4 and 2 centimetres/);
  assert.match(samples.upthrust.instrument, /6 centimetre.*bottom 2 centimetres/);
  assert.match(samples.stokes.instrument, /diameter of 1.6 millimetres/);
  assert.doesNotMatch(samples.density.instrument, /800|40 cubic/);
  assert.doesNotMatch(samples.upthrust.instrument, /40 cubic/);
  assert.doesNotMatch(samples.stokes.instrument, /0\.8|67\.9/);
});

test('the raft gives both masses without sight or a premature answer', () => {
  const reading = bench.raftReading('empty', false);
  assert.match(reading, /120 grams/);
  assert.match(reading, /60 grams/);
  assert.match(reading, /50 percent/);
  assert.doesNotMatch(reading, /180|75 percent|three quarters/);
  assert.match(bench.raftReading('cargo', false), /60 grams aboard.*75 percent/);
  assert.doesNotMatch(bench.raftReading('empty', true), /60 grams|100 percent/);
  assert.match(bench.raftReading('limit', true), /120 grams aboard.*100 percent/);
});

test('refill the overflow can for each selected depth and grade the measured spill', () => {
  const trial = bench.transfers.upthrust;
  assert.ok(trial, 'spill challenge missing');
  assert.match(trial.prompt, /70 cm³/);
  for (const { value } of trial.choices) {
    const run = bench.submittedTrial('upthrust', value, value);
    assert.ok(run?.kind === 'upthrust');
    const expected = 5 * 4 * Number(value);
    assert.equal(run.volume, expected);
    const verdict = checkTransfer('upthrust', value);
    assert.equal(verdict.status, expected === 70 ? 'right' : 'retry');
    if (expected !== 70) assert.ok(verdict.message.includes(expected + ' cm³'));
  }
  assert.equal(checkTransfer('upthrust', '3.5').status, 'right');
  assert.equal(checkTransfer('upthrust', '70').status, 'invalid');
});

test('steady tow: halve the diameter, then match the original drag rather than the terminal speed', () => {
  const trial = bench.transfers.stokes;
  assert.ok(trial, 'tow challenge missing');
  for (const { value } of trial.choices) {
    const run = bench.submittedTrial('stokes', value, value);
    assert.ok(run?.kind === 'stokes');
    const speed = Number(value);
    const expected = 3 * Math.PI * 0.9 * 0.0008 * (speed / 1000) * 1e6;
    assert.ok(Math.abs(run.force - expected) < 1e-10);
    const verdict = checkTransfer('stokes', value);
    assert.equal(verdict.status, speed === 10 ? 'right' : 'retry');
    if (speed !== 10) assert.ok(verdict.message.includes(expected.toFixed(1) + ' μN'));
  }
  assert.equal(checkTransfer('stokes', '10').status, 'right');
  assert.equal(checkTransfer('stokes', '67.9').status, 'invalid');
});

test('a prediction never moves the instruments; only the checked run or a requested solution can appear', () => {
  for (const name of ['upthrust', 'stokes'] as const) {
    const trial = bench.transfers[name];
    assert.ok(trial);
    const wrong = trial.choices.filter(c => checkTransfer(name, c.value).status === 'retry');
    const right = trial.choices.filter(c => checkTransfer(name, c.value).status === 'right');
    assert.equal(right.length, 1);
    assert.equal(wrong.length, 2);
    const a = wrong[0].value, b = wrong[1].value, correct = right[0].value;
    assert.equal(bench.submittedTrial(name, correct), undefined);
    assert.equal(bench.submittedTrial(name, a, undefined, true), undefined);
    assert.equal(bench.submittedTrial(name, a, 'constructor', true), undefined);
    assert.equal(bench.submittedTrial(name, b, a), undefined);
    assert.equal(bench.submittedTrial(name, correct, a), undefined);
    assert.equal(bench.submittedTrial(name, a, a)?.value, a);
    assert.equal(bench.submittedTrial(name, b, a, true)?.value, correct);
    assert.equal(bench.submittedTrial(name, correct, correct)?.value, correct);
  }
});

test('cutting uniform wax removes mass and volume in the same proportion', () => {
  const full = bench.waxSample(false);
  const piece = bench.waxSample(true);
  assert.deepEqual(full, { grams: 54, cm3: 60 });
  assert.equal(piece.grams * 3, full.grams);
  assert.equal(piece.cm3 * 3, full.cm3);
  const rho = (piece.grams / 1000) / (piece.cm3 / 1e6);
  assert.ok(Math.abs(rho - 900) < 1e-8);
  assert.equal(checkTransfer('density', '900').status, 'right');
  assert.match(checkTransfer('density', '300').message, /volume/i);
  assert.match(checkTransfer('density', '2700').message, /mass/i);
  assert.equal(checkTransfer('density', '800').status, 'invalid');
});

test('a later dye trace can pass the same point without crossing simultaneous streamlines', () => {
  const { east, north } = bench.tracerPaths;
  // North and east are recorded in successive releases, not one velocity field.
  assert.equal(east.from.y, east.to.y);
  assert.ok(east.from.x < north.from.x && east.to.x > north.from.x);
  assert.equal(north.from.x, north.to.x);
  assert.ok(north.from.y > east.from.y && north.to.y < east.from.y);
  assert.equal(checkTransfer('flow', 'later').status, 'right');
  assert.match(checkTransfer('flow', 'never').message, /time|earlier/i);
  assert.match(checkTransfer('flow', 'eddies').message, /smooth|turbulen/i);
  assert.equal(checkTransfer('flow', 'B').status, 'invalid');
});

test('prediction changes do not fire a trial; edits clear the old reading, reveal runs the real case', () => {
  for (const name of ['density', 'flow'] as const) {
    const choices = bench.transfers[name].choices;
    const correct = choices.filter(c => checkTransfer(name, c.value).status === 'right');
    const wrong = choices.filter(c => checkTransfer(name, c.value).status === 'retry');
    assert.equal(correct.length, 1);
    assert.equal(wrong.length, 2);
    const a = wrong[0].value, b = correct[0].value;
    assert.equal(bench.submittedTrial(name, a), undefined);
    assert.equal(bench.submittedTrial(name, a, 'constructor', true), undefined);
    assert.equal(bench.submittedTrial(name, a, a)?.kind, name);
    assert.equal(bench.submittedTrial(name, b, a), undefined);
    assert.equal(bench.submittedTrial(name, b, a, true)?.value, b);
    assert.equal(bench.submittedTrial(name, b, b)?.value, b);
  }
});

test('the drag meter takes an SI radius, calculates Stokes drag and diagnoses the measured diameter', () => {
  const diameterMm = 1.6;
  const radiusM = diameterMm / 2 / 1000;
  const drag = 6 * Math.PI * 0.90 * radiusM * 0.005 * 1e6;
  for (const raw of [String(radiusM), ' ,0008 ', '0.00080']) {
    assert.deepEqual(bench.checkMeterRadius(raw), { status: 'right', message: drag.toFixed(1) + ' μN' });
  }
  assert.equal(bench.dragMeter.unit, 'm');
  assert.match(bench.dragMeter.field, /radius in metres/i);
  assert.match(bench.checkMeterRadius('0.0016').message, /135\.7 μN.*diameter/);
  assert.match(bench.checkMeterRadius('1,6').message, /diameter.*mm/);
  assert.match(bench.checkMeterRadius('0.8').message, /radius.*mm/);
  assert.match(bench.checkMeterRadius('0.0004').message, /33\.9 μN/);
  for (const raw of ['0', '0.000801', '0.008', '67.9']) assert.equal(bench.checkMeterRadius(raw).status, 'retry');
  for (const raw of ['', 'NaN', '0.0008m', '-0.0008', '0,00.08']) assert.equal(bench.checkMeterRadius(raw).status, 'invalid');
  // Manual entry remains a different task. Do not silently accept the wrong quantity.
  assert.equal(checkExperiment('stokes', '0.0008').status, 'retry');
  assert.equal(checkExperiment('stokes', '67.9').status, 'right');
  assert.match(checkExperiment('stokes', '68').message, /decimal place/);
});
