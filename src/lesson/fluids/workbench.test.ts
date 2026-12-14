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
