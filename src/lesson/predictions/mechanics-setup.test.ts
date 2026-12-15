import assert from 'node:assert/strict';
import test from 'node:test';
import { lessons } from '../../content/lessons.ts';
import { construction } from '../../figures/spanner-construction.ts';
import { mechanicsSetup } from './mechanics-setup.ts';

function hook(id: string) {
  const screen = lessons[id].story.find(s => s.id === 'hook');
  assert.ok(screen?.kind === 'predict' && screen.fig);
  return screen.fig;
}

function near(a: number, b: number) {
  assert.ok(Math.abs(a - b) < 1e-8, a + ' ≠ ' + b);
}

test('wall compares both changes, with one common incoming velocity and A returning left', () => {
  const a = mechanicsSetup(hook('momentum'));
  assert.ok(a?.lesson === 'momentum');
  assert.deepEqual([a.m, a.u, a.back, a.incoming, a.outgoing], ['0.80', '1.5', '1.0', 1.5, -1]);
  assert.match(a.summary, /right at 1\.5 m\/s.*A rebounds left at 1\.0 m\/s.*B stops/);
  assert.deepEqual(a.rows.map(r => r.label + ': ' + r.value), ['Both in: 0.80 kg at +1.5 m/s', 'A after: −1.0 m/s', 'B after: 0 m/s']);
});

test('putty shows A and C approaching, not the stored velocity after impact', () => {
  const fig = hook('collisions');
  assert.ok(fig.kind === 'collide');
  const a = mechanicsSetup(fig);
  assert.ok(a?.lesson === 'collisions');
  assert.deepEqual(a.bodies, [
    { id: 'A', m: '0.80', u: 1.5, speed: '+1.5 m/s' },
    { id: 'C', m: '1.20', u: -1, speed: '−1.0 m/s' },
  ]);
  const [left, right] = fig.bodies;
  assert.deepEqual(mechanicsSetup({ ...fig, bodies: [{ ...left, v: 9 }, { ...right, v: 9 }] }), a);
});

test('spanner labels mark radii, not perpendicular arms, and the arrows follow the original pull', () => {
  const a = mechanicsSetup(hook('moments'));
  assert.ok(a?.lesson === 'moments');
  const [priya, tom] = a.pulls;
  assert.deepEqual(a.rows, [{ label: 'Priya', value: '30 cm · 30°' }, { label: 'Tom', value: '20 cm · 90°' }]);
  assert.equal(priya.r, a.length);
  assert.ok(tom.r < a.length);
  const { dir } = construction([0, 0], 1, priya);
  near(dir[0], -Math.sqrt(3) / 2);
  near(dir[1], -.5);
  assert.deepEqual(construction([0, 0], 1, tom).dir, [0, -1]);
  assert.doesNotMatch(a.summary, /15 cm|N m|N·m/);
});

test('the cut is at the balance point; neither centre-of-gravity distance is a piece length', () => {
  const fig = hook('balance');
  assert.ok(fig.kind === 'broom' && fig.cut);
  const a = mechanicsSetup(fig);
  assert.ok(a?.lesson === 'balance');
  assert.equal(a.total, '8.0 N');
  assert.deepEqual(a.rows, [{ label: 'Left', value: 'Long handle' }, { label: 'Right', value: 'Short brush end' }]);
  assert.deepEqual(mechanicsSetup({ ...fig, brush: 2, handle: 3 }), a);
});

test('same 30 m to the right: Nadia holds up; Omar pulls up and forward at 60 degrees', () => {
  const a = mechanicsSetup(hook('work'));
  assert.ok(a?.lesson === 'work');
  assert.equal(a.travel, '30 m');
  const [n, o] = a.lanes;
  assert.deepEqual([n.name, n.wheels, n.force, n.dx, n.dy], ['Nadia', false, '147 N', 0, -147.15]);
  assert.deepEqual([o.name, o.wheels, o.force, o.angle], ['Omar', true, '40 N', 60]);
  near(o.dx, 20);
  near(o.dy, -20 * Math.sqrt(3));
  assert.doesNotMatch(a.summary, /20 N|600|joule/i);
});

test('equal speed increments do not pre-draw the energy gained in each burst', () => {
  const a = mechanicsSetup(hook('ke-gpe'));
  assert.ok(a?.lesson === 'ke-gpe');
  assert.equal(a.mass, '1200 kg');
  assert.deepEqual(a.speeds, [0, 10, 20]);
  assert.equal(a.step, 10);
  assert.match(a.summary, /level ground/);
  assert.doesNotMatch(JSON.stringify(a), /[kK]?J|joule|energy/);
});

test('all three launch vectors share a speed, above, on and below the horizontal', () => {
  const a = mechanicsSetup(hook('conservation'));
  assert.ok(a?.lesson === 'conservation');
  assert.deepEqual([a.speed, a.height], ['12 m/s', '20 m']);
  assert.equal(a.rows[1].value.replace(/\s+/g, ' '), 'A +45° B 0° C −45°');
  assert.deepEqual(a.stones.map(s => [s.id, s.direction]), [['A', '+45°'], ['B', '0°'], ['C', '−45°']]);
  for (const s of a.stones) near(Math.hypot(s.dx, s.dy), 12);
  const [up, level, down] = a.stones;
  assert.ok(up.dx > 0 && up.dy < 0 && level.dx > 0 && level.dy === 0 && down.dx > 0 && down.dy > 0);
  near(down.dx, up.dx);
  near(down.dy, -up.dy);
  assert.doesNotMatch(a.summary, /land|impact/);
});

test('only the original drag is revealed; neither power nor the new force appears', () => {
  const a = mechanicsSetup(hook('power'));
  assert.ok(a?.lesson === 'power');
  assert.deepEqual(a.speeds, ['6.0 m/s', '12 m/s']);
  assert.equal(a.drag, '9.0 N');
  assert.deepEqual(a.rows.map(r => r.value), ['9.0 N drag', '? N drag']);
  assert.doesNotMatch(JSON.stringify(a), /36|54|432|watt|eight times/);
});
