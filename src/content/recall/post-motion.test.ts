import assert from 'node:assert/strict';
import test from 'node:test';
import { G } from '../../physics/kinematics.ts';
import { COPPER } from '../../physics/materials.ts';
import { glycerolViscosity, RHO_GLYCEROL } from '../../physics/viscosity.ts';
import { PULL } from '../force-and-acceleration.ts';
import { lessons } from '../lessons.ts';
import { WIRE } from '../reading-material-graphs.ts';
import { keepUnits } from '../units.ts';
import { postMotionRecall } from './post-motion.ts';

const solved = (id: string) => lessons[id].recap.fig;
const radians = (degrees: number) => degrees * Math.PI / 180;
function shows(id: string, ...fragments: string[]) {
  const { evidence } = postMotionRecall[id];
  for (const fragment of fragments) assert.ok(evidence.includes(keepUnits(fragment)), `${id} missing ${fragment}`);
}

test('the rope shares the vertical load; only the second experiment doubles a horizontal pull', () => {
  const crate = solved('free-body');
  assert.ok(crate.kind === 'crate' && crate.by === 'rope' && crate.split);
  const up = crate.force * Math.sin(radians(crate.angle));
  shows('free-body', `${Math.round(up)} N`, `about ${Math.round(crate.m * G - up)} N`);

  const flat = solved('f-ma');
  assert.ok(flat.kind === 'crate' && flat.friction !== undefined && flat.angle === 0);
  assert.equal(flat.force, 2 * PULL);
  const initial = PULL - flat.friction, final = flat.force - flat.friction;
  assert.equal(final, 4 * initial);
  shows('f-ma', `${initial} N to ${final} N`);
});

test('the lift displays an apparent mass and the nested cases keep the same drag law', () => {
  const lift = solved('normal-reaction');
  assert.ok(lift.kind === 'liftPair' && lift.a > 0);
  const display = lift.m * (G + lift.a) / G;
  shows('normal-reaction', `${display.toFixed(1)} kg`, `${lift.m} kg`);

  const fall = solved('terminal-velocity');
  assert.ok(fall.kind === 'fall' && 'cases' in fall.body);
  assert.deepEqual(fall.body.cases, [1, 4]);
  const speed = fall.vt * Math.sqrt(fall.body.cases[1] / fall.body.cases[0]);
  shows('terminal-velocity', 'speed squared', `${speed.toFixed(2)} m s⁻¹`);
});

test('rebound and stop are signed changes; the other two trolleys stick at zero total momentum', () => {
  const wall = solved('momentum');
  assert.ok(wall.kind === 'wall' && wall.u > 0 && wall.back > 0);
  const loss = (v: number) => `−${(wall.m * (wall.u - v)).toFixed(2)} kg m s⁻¹`;
  shows('momentum', 'right positive', `A’s rebound gave Δp = ${loss(-wall.back)}`, `B’s stop ${loss(0)}`);

  const pair = solved('collisions');
  assert.ok(pair.kind === 'collide' && pair.join === 'stick');
  const [a, c] = pair.bodies.map(t => t.m * t.u);
  assert.ok(a > 0 && Math.abs(a + c) < 1e-12 && pair.bodies.every(t => Math.abs(t.v) < 1e-12));
  shows('collisions', 'stuck', `+${a.toFixed(2)} and −${(-c).toFixed(2)} kg m s⁻¹`);
});

test('the lever arm is perpendicular distance, not reach; the broom balances unequal weights', () => {
  const nut = solved('moments');
  assert.ok(nut.kind === 'spanner');
  const [priya, tom] = nut.pulls;
  const arm = (p: typeof tom) => Math.round(100 * p.r * Math.sin(radians(p.angle)));
  assert.ok(tom.who === 'TOM' && tom.r < priya.r && arm(tom) > arm(priya));
  shows('moments', 'perpendicular', `${arm(tom)} cm versus ${arm(priya)} cm`);

  const broom = solved('balance');
  assert.ok(broom.kind === 'broom' && broom.cut);
  assert.ok(Math.abs(3 * broom.brush - broom.handle) < 1e-12);
  const handle = broom.total / 4;
  shows('balance', `${3 * handle} N brush`, `${broom.brush * 100} cm`, `${handle} N handle`, `${broom.handle * 100} cm`);
});

test('hand work is not net work, and two equal speed gains do not add equal energy', () => {
  const path = solved('work');
  assert.ok(path.kind === 'platform');
  const [carry, pull] = path.lanes;
  assert.equal(carry.angle, 90);
  const work = pull.F * path.dist * Math.cos(radians(pull.angle));
  shows('work', `${path.dist} m`, `Omar’s pull did ${Math.round(work)} J`, 'upward force did none');

  const car = solved('ke-gpe');
  assert.ok(car.kind === 'kinetic' && car.stages);
  const [u, v] = car.stages;
  const kJ = (speed: number) => car.m * speed ** 2 / 2000;
  assert.equal(v, 2 * u);
  shows('ke-gpe', `${kJ(u)} kJ`, `${u} m s⁻¹`, `${kJ(v) - kJ(u)} kJ`, `${v} m s⁻¹`);
});

test('the cliff is drag-free; the rider must supply power against quadratic drag', () => {
  const cliff = solved('conservation');
  assert.ok(cliff.kind === 'cliff');
  const times = cliff.stones.map(({ id, angle }) => {
    const uy = cliff.u * Math.sin(radians(angle));
    return { id, t: (uy + Math.sqrt(uy ** 2 + 2 * G * cliff.h)) / G };
  });
  assert.equal(times.sort((a, b) => a.t - b.t)[0].id, 'C');
  shows('conservation', 'Without drag, C arrived first', `${Math.sqrt(cliff.u ** 2 + 2 * G * cliff.h).toFixed(1)} m s⁻¹`);

  const ride = solved('power');
  assert.ok(ride.kind === 'ride' && ride.compare === 2 * ride.v);
  const watts = (v: number) => ride.k * v ** 3;
  shows('power', `${watts(ride.v)} W to ${watts(ride.compare)} W`);
});

test('the tank compares extra displacement; the falling-ball model uses radii, not diameters', () => {
  const tank = solved('density-upthrust');
  assert.ok(tank.kind === 'tank' && tank.compare);
  const difference = tank.block.m / 1000 - tank.block.m / tank.block.rho;
  shows('density-upthrust', `${Math.round(difference * 1e6)} cm³ less`, `${(100 * difference / tank.area).toFixed(2)} cm`);

  const tube = solved('viscosity');
  assert.ok(tube.kind === 'tube' && tube.panel === 'speeds');
  const [small, large] = tube.balls;
  assert.equal(large, 2 * small);
  const speed = 2 * large ** 2 * G * (tube.rho - RHO_GLYCEROL) / (9 * glycerolViscosity(tube.T));
  shows('viscosity', 'Stokes’ model', `${(speed * 100).toFixed(2)} cm s⁻¹`);
});

test('the spring and wire both halve extension, but for different reasons', () => {
  const spring = solved('hooke');
  assert.ok(spring.kind === 'spring');
  const [whole, half] = spring.springs;
  assert.ok(half.load === whole.load && half.part === whole.part / 2);
  shows('hooke', `${half.load} N`, `${100 * half.load * half.part / spring.k} cm`);

  const wire = solved('young');
  assert.ok(wire.kind === 'wire');
  const [a, b] = wire.wires;
  assert.ok(b.L === 2 * a.L && b.d === 2 * a.d);
  // Recompute from the actual diameter, not the rounded area or a rounded first extension.
  const extension = 4 * wire.F * b.L / (Math.PI * b.d ** 2 * wire.E);
  shows('young', 'four times the area', `${(1000 * extension).toFixed(3)} mm`);
});

test('the unloaded wire retains strain; the spring stores the area under its force graph', () => {
  const loop = solved('material-graphs');
  assert.ok(loop.kind === 'material' && loop.view === 'loop' && loop.unload);
  assert.equal(WIRE.reach, COPPER.endStrain);
  const residual = WIRE.reach - COPPER.endStress / loop.E;
  shows('material-graphs', 'zero stress', `${(1000 * residual).toFixed(1)} × 10⁻³`);

  const launcher = solved('strain-energy');
  assert.ok(launcher.kind === 'launcher' && launcher.inner === launcher.x / 2);
  const joules = (x: number) => (launcher.k * x ** 2 / 2).toFixed(2);
  shows('strain-energy', `${launcher.x * 100} cm`, `${joules(launcher.inner)} J to ${joules(launcher.x)} J`);
});
