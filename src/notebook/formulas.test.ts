import assert from 'node:assert/strict';
import { test } from 'node:test';
import { course } from '../content/course.ts';
import { acceleration, normalInLift, weight } from '../physics/dynamics.ts';
import { elasticEnergy } from '../physics/elastic.ts';
import { kineticEnergy, potentialChange } from '../physics/energy.ts';
import { density, upthrust } from '../physics/fluids.ts';
import { brakingDistance, distanceFromAverage, position, velocity } from '../physics/kinematics.ts';
import { rate } from '../physics/motion-lab.ts';
import { moment, momentAtAngle } from '../physics/moments.ts';
import { momentum, stickVelocity } from '../physics/momentum.ts';
import { efficiency, power } from '../physics/power.ts';
import { hookeForce } from '../physics/springs.ts';
import { components } from '../physics/vectors.ts';
import { stokesDrag } from '../physics/viscosity.ts';
import { workDone } from '../physics/work.ts';
import { strain, stress, youngModulus } from '../physics/young.ts';
import { formulaTopics, findExample } from './formulas.ts';

const examples = formulaTopics.flatMap(topic => topic.entries);

test('the public formula guide follows the six course topics without needing any earned cards', () => {
  assert.deepEqual(formulaTopics.map(topic => topic.id), course.levels.map(level => level.id));
  assert.equal(new Set(examples.map(row => row.id)).size, examples.length);
  for (const topic of formulaTopics) {
    assert.ok(topic.entries.length);
    for (const row of topic.entries) {
      assert.ok(row.spoken.length > 10 && row.rule && row.question && row.working && row.trap, row.id);
      assert.notEqual(row.options[0], row.options[1], row.id);
      assert.ok(row.correct === 0 || row.correct === 1);
      assert.ok(row.working.endsWith(row.options[row.correct]), row.id);
      assert.equal(findExample(row.id)?.topic, topic);
      assert.equal(findExample(row.id)?.entry, row);
    }
  }
});

test('missing, old, multi-value or inherited URL keys cannot select a worked example', () => {
  for (const key of [undefined, null, '', 'not-in-unit-1', ['speed'], '__proto__', 'constructor']) {
    assert.equal(findExample(key), undefined);
  }
});

test('each correct choice matches a separate calculation with the stated units and signs', () => {
  // Values independently reconstructed from the prompts, including conversion to display units.
  const key: Record<string, [number, string]> = {
    speed: [rate(90, 15 + 5), 'm/s'],
    velocity: [velocity(4, { s0: 0, u: -6, a: 2 }), 'm/s'],
    area: [distanceFromAverage(6, -2, 4), 'm'],
    drop: [position(0.6, { s0: 0, u: 0, a: 10 }), 'm'],
    braking: [brakingDistance(12, -3), 'm'],
    component: [Number(components(20, 30).along.toFixed(1)), 'm/s'],
    resultant: [acceleration(18 - 6, 4), 'm/s²'],
    weight: [weight(750 / 1000, 1.6), 'N'],
    lift: [normalInLift(60, -2, 10), 'N'],
    terminal: [2.4 - 0.2, 'N'],
    momentum: [momentum(250 / 1000, -8), 'kg m/s'],
    sticking: [stickVelocity(2, 4, 1, -2), 'm/s'],
    moment: [momentAtAngle(20, 0.4, 30), 'N m'],
    balance: [moment(12, 0.5) / 0.2, 'N'],
    work: [workDone(50, 3, 60), 'J'],
    kinetic: [kineticEnergy(2, 4), 'J'],
    height: [potentialChange(3, 2, 10), 'J'],
    power: [power(6 * 1000, 30), 'W'],
    efficiency: [100 * efficiency(180, 180 + 60), '%'],
    density: [density(0.15, 60e-6), 'kg/m³'],
    upthrust: [upthrust(1000, 0.003, 10), 'N'],
    stokes: [Number(stokesDrag(2, 0.001, 0.01).toPrecision(3)), 'N'],
    timing: [rate(0.15, 3), 'm/s'],
    hooke: [hookeForce(80, 0.15 - 0.10), 'N'],
    stress: [stress(60, 2e-6) / 1e6, 'MPa'],
    strain: [strain(3e-3, 1.5), ''],
    young: [youngModulus(100e6, 0.05 / 100) / 1e9, 'GPa'],
    elastic: [elasticEnergy(40, 0.05), 'J'],
  };
  assert.deepEqual(examples.map(row => row.id).sort(), Object.keys(key).sort());
  for (const row of examples) {
    const [value, unit] = key[row.id];
    const answer = row.options[row.correct].replace('−', '-');
    const parts = /^([+-]?[\d.]+)\s*(.*)$/.exec(answer);
    assert.ok(parts, row.id);
    assert.ok(Math.abs(value - Number(parts[1])) < 1e-10, row.id + ': ' + answer);
    assert.equal(parts[2], unit, row.id);
  }
});
