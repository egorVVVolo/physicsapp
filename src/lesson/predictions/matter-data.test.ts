import assert from 'node:assert/strict';
import test from 'node:test';
import { lessons } from '../../content/lessons.ts';
import { learnerScreen } from '../../content/learner-screen.ts';
import { matterSetup } from './matter-data.ts';

const ids = ['density-upthrust', 'viscosity', 'hooke', 'young', 'material-graphs', 'strain-energy'] as const;
const setup = (id: typeof ids[number]) => {
  const lesson = lessons[id];
  const hook = learnerScreen(id, lesson.story[1]);
  assert.ok(hook.kind === 'predict' && hook.fig);
  const before = structuredClone(hook.fig);
  const data = matterSetup(id, hook.fig);
  assert.deepEqual(hook.fig, before);
  assert.ok(data);
  const wrong = matterSetup(id === 'young' ? 'hooke' : 'young', hook.fig);
  assert.equal(wrong, undefined);
  return data;
};

test('compact setup shows all six givens without the outcome, even for a known model', () => {
  const readings = ids.map(id => setup(id).rows.map(row => row.value));
  assert.deepEqual(readings, [
    ['14.00 cm'],
    ['Steel in glycerol', '1.01 cm/s', '? cm/s'],
    ['6.0 cm'],
    ['1.5 m · Ø 0.50 mm', '3.0 m · Ø 1.00 mm'],
    ['240 MPa', '120 GPa'],
    ['3.0 → 6.0 cm'],
  ]);
  for (const id of ids) {
    const x = setup(id);
    for (const spoiler of ['12.64 cm', '4.04 cm/s', '3.0 cm extension', '2.183 mm', '0.0030', '0.72 J'])
      assert.ok(!JSON.stringify(x).includes(spoiler), id + ' leaks ' + spoiler);
  }
});
test('compact icons retain physical proportions, using the same geometric basis as the apparatus', () => {
  const tank = setup('density-upthrust').sketch;
  assert.ok(tank.kind === 'tank');
  assert.equal(tank.level, 14);
  const beads = setup('viscosity').sketch;
  assert.ok(beads.kind === 'balls');
  assert.equal(beads.large / beads.small, 2);
  const coil = setup('hooke').sketch;
  assert.ok(coil.kind === 'spring');
  assert.ok(Math.abs(coil.whole - .16) < 1e-10 && coil.half === .05);
  const rods = setup('young').sketch;
  assert.ok(rods.kind === 'wire');
  assert.equal(2 * rods.a.L, rods.b.L);
  assert.equal(2 * rods.a.d, rods.b.d);
  const copper = setup('material-graphs').sketch;
  assert.ok(copper.kind === 'copper');
  assert.deepEqual(copper, { kind: 'copper', load: 240, reach: 5, elbowStress: 180, elbowStrain: 1.5 });
  const elastic = setup('strain-energy').sketch;
  assert.ok(elastic.kind === 'compression');
  assert.equal(2 * elastic.from, elastic.to);
});

test('a revealed apparatus cannot accidentally surface a hidden answer through the compact view', () => {
  const byId = (id: typeof ids[number]) => {
    const hook = learnerScreen(id, lessons[id].story[1]);
    assert.ok(hook.kind === 'predict' && hook.fig);
    return hook.fig;
  };
  const tube = byId('viscosity');
  assert.equal(tube.kind, 'tube');
  const graphic = matterSetup('viscosity', { ...tube, ask: undefined, play: true });
  assert.equal(graphic?.rows.at(-1)?.value, '? cm/s');
  assert.ok(!graphic?.spoken.includes('4.04'));
  const tank = byId('density-upthrust');
  assert.equal(tank.kind, 'tank');
  assert.equal(matterSetup('density-upthrust', { ...tank, at: 'bottom', levels: true }), undefined);
  const copper = byId('material-graphs');
  assert.equal(copper.kind, 'material');
  assert.equal(matterSetup('material-graphs', { ...copper, unload: true }), undefined);
  const launch = byId('strain-energy');
  assert.equal(launch.kind, 'launcher');
  assert.equal(matterSetup('strain-energy', { ...launch, speed: true }), undefined);
});
