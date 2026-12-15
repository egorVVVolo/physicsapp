import assert from 'node:assert/strict';
import { test } from 'node:test';
import { elasticEnergy } from '../../physics/elastic.ts';
import { floatingDisplacement, massOf } from '../../physics/fluids.ts';
import { extensionFor, stiffness } from '../../physics/springs.ts';
import { viscosityFromFall } from '../../physics/viscosity.ts';
import { circleArea } from '../../physics/young.ts';
import { matterCases } from './matter.ts';

function check(id: string, readings: string[], principle: string, answer: string) {
  const item = matterCases.find(q => q.lessonId === id);
  assert.ok(item, id);
  assert.deepEqual(item.readings, readings, id);
  assert.equal(item.method.options[item.method.correct].label, principle, id);
  assert.equal(item.solve.options[item.solve.correct].label, answer, id);
  assert.ok(!JSON.stringify([item.readings, item.method]).includes(answer), id + ' gives away the answer');
}

test('Mixed fluids: the loaded raft displaces its entire mass, not just the crate', () => {
  const totalKg = massOf(1200, 0.008) + 6;
  const litres = floatingDisplacement(totalKg, 1200) * 1000;
  check('density-upthrust', ['Before: 8 L', 'Crate: 6 kg', 'Lake: 1.2 kg/L'],
    'The raft and crate together', litres + ' L');
});

test('Mixed fluids: infer both viscosities with one sphere and equal oil densities', () => {
  // The actual radius and densities cancel in the ratio.
  const a = viscosityFromFall(0.0005, 7800, 900, 0.006);
  const b = viscosityFromFall(0.0005, 7800, 900, 0.002);
  assert.ok(Math.abs(b / a - 3) < 1e-10);
  check('viscosity', ['A: 6 mm/s', 'B: 2 mm/s'],
    'Weight minus upthrust', 'Three times as high');
});

test('Mixed materials: isolate one support before changing the load', () => {
  const singleK = stiffness(12 / 2, 0.03);
  check('hooke', ['Rig: 12 N', 'Each: +3 cm', 'Camera: 8 N'],
    'Half the rig’s weight', extensionFor(8, singleK) * 100 + ' cm');
});

test('Mixed materials: equal lengths and loads leave an inverse area ratio', () => {
  const stretch = 12 * (circleArea(0.001) / circleArea(0.002));
  check('young', ['A: 1 mm across', 'B: 2 mm across', 'A grows 12 mm'],
    'Force per unit area', stretch + ' mm');
});

test('Mixed materials: extrapolate the unloaded extension, not the recovered length', () => {
  const gradient = (12 - 6) / (10 - 7);
  const residual = 10 - 12 / gradient;
  assert.equal(residual, 7 - 6 / gradient);
  check('material-graphs', ['12 N at 10 mm', '6 N at 7 mm'],
    'Extend the line to zero force', residual + ' mm');
});

test('Mixed materials: only the final holding force gives the measured spring work', () => {
  const item = matterCases.find(q => q.lessonId === 'strain-energy');
  assert.ok(item);
  const matches = item.solve.options.filter(o => elasticEnergy(parseFloat(o.label), 0.1) === 3);
  assert.equal(matches.length, 1);
  assert.equal(matches[0].label, '60 N');
  check('strain-energy', ['Work: 3 J', 'Travel: 10 cm'], 'The area under the line', '60 N');
});
