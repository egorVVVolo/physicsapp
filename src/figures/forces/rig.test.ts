import assert from 'node:assert/strict';
import test from 'node:test';
import { type CrateFig, type PulleyFig } from '../../content/types.ts';
import { crateRun, crateForces, trolleyRun } from './rig.ts';

const near = (x: number, y: number) => assert.ok(Math.abs(x - y) < 1e-8, `${x} ≠ ${y}`);
const crate: CrateFig = { kind: 'crate', m: 40, by: 'rope', force: 120, angle: 30, forces: ['W', 'T', 'N', 'F'] };

test('A pull unloads the floor, a push loads it. If Rose lets go, sliding friction changes with the load.', () => {
  near(crateForces(crate).N, 332.4);
  near(crateForces({ ...crate, by: 'pole' }).N, 452.4);
  const letGo = crateRun({ ...crate, by: 'none' });
  near(letGo.f.N, 392.4);
  near(letGo.f.F, (60 * Math.sqrt(3) / 332.4) * 392.4);
  near(letGo.f.T, 0);
  assert.ok(letGo.v(letGo.end) > 0, 'sliding friction is only shown while sliding');
  near(letGo.s(0), 0);
});

test('For all slider positions the last sample is still sliding right. The change of gaps follows the signed resultant.', () => {
  for (let t = 0; t <= 300; t += 10) {
    const run = crateRun({ ...crate, slider: 'force', friction: 100, angle: 0 }, t);
    near(run.f.a, (t - 100) / 40);
    near(run.v(0), 2);
    assert.ok(run.v(run.end) > 0);
    const d = run.end / 4;
    near(run.s(2 * d) - 2 * run.s(d), d * d * (t - 100) / 40);
  }
});

test('Taut and slack clips agree until impact, then the strobe gaps stay constant.', () => {
  const fig: PulleyFig = { kind: 'pulley', trolley: 0.8, hanging: 0.2, drop: 0.5 };
  const taut = trolleyRun(fig);
  const coast = trolleyRun({ ...fig, at: 'landed' });
  near(taut.a, 1.962);
  near(taut.T, 1.5696);
  near(taut.end, Math.sqrt(1 / 1.962));
  near(coast.at(taut.end).s, 0.5);
  assert.ok(coast.end > taut.end + 0.2);
  near(coast.at(coast.end).v, Math.sqrt(1.962));
  near(coast.at(taut.end + 0.2).s - coast.at(taut.end + 0.1).s, 0.1 * Math.sqrt(1.962));
  near(coast.at(coast.end).s, 1);
});

test('Tilting the rope changes the contact force, without inventing a new friction coefficient at each angle', () => {
  const mu = (60 * Math.sqrt(3)) / (40 * 9.81 - 60);
  for (let angle = 0; angle <= 60; angle++) {
    const f = crateForces(crate, angle);
    near(f.N + 120 * Math.sin(angle * Math.PI / 180), 40 * 9.81);
    near(f.F, mu * f.N);
    near(f.a, (120 * Math.cos(angle * Math.PI / 180) - f.F) / 40);
  }
  near(crateForces(crate, 30).a, 0);
  assert.ok(crateForces(crate, 60).a < 0);
});
