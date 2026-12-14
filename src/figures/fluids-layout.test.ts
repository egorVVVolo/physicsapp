import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { BLOCK, DENSITY, DEPTH, TANK } from '../content/density-and-upthrust.ts';
import { BALLS, LAB, TEMP, WARM, viscousDrag } from '../content/viscous-drag.ts';
import type { DunkFig, TankFig, TubeFig } from '../content/types.ts';
import { RHO_WATER, tankLevelFall } from '../physics/fluids.ts';
import { G } from '../physics/kinematics.ts';
import { glycerolViscosity, RHO_GLYCEROL, RHO_STEEL, stokesFall, stokesTerminal } from '../physics/viscosity.ts';
import {
  BANDS, HULL, TUBE, ballRadius, dunkNumbers, dunkReadout, eddyGeometry, levelOf, tankNumbers,
  timedDrop, tubeCentre, tubePanel, tubeDuration, traceSpeed,
} from './fluids-layout.ts';

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);
const dunk: DunkFig = { kind: 'dunk', ...BLOCK, depth: 0.06 };
const tank: TankFig = { kind: 'tank', block: BLOCK, ...TANK, at: 'bottom', levels: true };

test('Before Check: no cylinder level or meter position leaks through a masked readout', () => {
  const volume = dunkReadout({ ...dunk, overflow: 'afterCheck' });
  assert.equal(volume.overflow, undefined);
  assert.equal(volume.meter, undefined);
  assert.ok(volume.rows.every(row => row.force === undefined));
  const weigh = dunkReadout({ ...dunk, inAir: true, reading: 'afterCheck', overflow: 'shown' });
  near(weigh.overflow!, 100);
  assert.equal(weigh.meter, undefined);
  assert.equal(weigh.faces, undefined);
  assert.doesNotMatch(JSON.stringify(weigh.rows), /6\.67|0\.981/);
});

test('Fresh depth trials: one common force scale, no minimum bar, volume saturates at 4 cm', () => {
  const fig: DunkFig = { ...dunk, reading: 'shown', overflow: 'shown', forces: true, inAir: true };
  for (let d = DEPTH.max; d >= DEPTH.min; d -= 0.5) {
    const n = dunkNumbers(fig, d);
    const { meter, overflow, rows, faces } = dunkReadout(fig, d);
    const [w, t, u] = rows.map(row => row.force!);
    near(overflow!, Math.min(100, 25 * d));
    near(w, 0.78 * G);
    near(u, overflow! * 1e-3 * G);
    near(t, meter!);
    near(t + u, w);
    near(n.reading, n.W - n.U);
    // Area = 25 cm². Positive magnitudes, with the two arrows pointing into
    // opposite faces. Relative to air; atmospheric pressure cancels.
    near(n.faceBase, 1000 * G * d / 100 * 25e-4);
    near(n.faceTop, 1000 * G * Math.max(d - 4, 0) / 100 * 25e-4);
    near(n.faceBase - n.faceTop, u);
    near(faces!.base - faces!.top, u);
  }
  assert.equal(dunkReadout(fig, 0).rows[2].force, 0);
});

test('The neutral block clears both hull and floor; denser blocks settle on the floor', () => {
  for (let rho = DENSITY.min; rho <= DENSITY.max; rho += 200) {
    const n = tankNumbers(tank, rho);
    near(n.onBoard, 14);
    near(n.onBoard - n.onBottom, 100 * tankLevelFall(BLOCK.m, rho, TANK.area));
    near(levelOf(n, 0, n.blockY), n.onBottom);
    assert.ok(n.floorX + n.bw / 2 < n.width);
    assert.ok(n.blockY + n.bh < n.onBottom - n.boatOnly / HULL.foot);
    if (rho === RHO_WATER) {
      assert.ok(n.blockY > 0);
      near(n.onBoard, n.onBottom);
    } else assert.equal(n.blockY, 0);
  }
});

test('The moving tank conserves water, including the dip while the block is airborne', () => {
  const n = tankNumbers(tank);
  near(levelOf(n, 1, Infinity), 14);
  near(levelOf(n, 0, Infinity), 12.44);
  near(levelOf(n, 0, 0), 12.64);
  for (let y = 0; y <= 24; y += 0.25) {
    const level = levelOf(n, 0, y);
    const immersion = Math.min(n.bh, Math.max(level - y, 0));
    near(level * n.area - n.boatOnly - n.V * immersion / n.bh, n.water);
  }
});

test('The tube ruler and both enlargements agree; a ball never clips the base or surface', () => {
  for (const r of [BALLS.small, BALLS.big]) {
    const radius = r * 100 * TUBE.perCm;
    // The marker is easier to follow but must not move either timing gate.
    near(ballRadius(r), radius * 10);
    near(ballRadius(r, 20), radius * 20);
    assert.ok(tubeCentre(r, 0) - ballRadius(r) > TUBE.surface);
    assert.ok(tubeCentre(r, 30) + ballRadius(r) < TUBE.bottom);
    assert.ok(TUBE.zero + BANDS[1] * TUBE.perCm + ballRadius(r) < TUBE.bottom);
  }
});

test('Both band crossings and the stopwatch use the ball centre, not the top or bottom edge', () => {
  const r = BALLS.small;
  for (let temp = WARM.min; temp <= WARM.max; temp++) {
    const eta = glycerolViscosity(temp);
    const v = stokesTerminal(r, RHO_STEEL, RHO_GLYCEROL, eta);
    const { start, total } = timedDrop(r, RHO_STEEL, eta);
    near(total, LAB.gap / v);
    if (temp === TEMP) assert.equal(Number(total.toFixed(2)), LAB.time);
    [start, start + total].forEach((t, i) => {
      const { s } = stokesFall(t, r, RHO_STEEL, RHO_GLYCEROL, eta);
      near(tubeCentre(r, s), TUBE.zero + BANDS[i] * TUBE.perCm);
    });
  }
});

test('A changing bath keeps the original temperature ring in the accessible reading', () => {
  const fig: TubeFig = { kind: 'tube', balls: [BALLS.small], rho: RHO_STEEL, T: TEMP, panel: 'warm' };
  const label = tubePanel(fig, WARM.to).label;
  assert.match(label, /glycerol at 30 °C/);
  assert.match(label, /ring.*20 °C/i);
});

test('The terminal balance is not the drag at release; masked values are absent from labels and graphics', () => {
  const fig: TubeFig = { kind: 'tube', balls: [BALLS.small], rho: RHO_STEEL, T: TEMP, panel: 'forces' };
  const initial = tubePanel({ ...fig, ask: 'afterCheck' }, TEMP);
  const final = tubePanel(fig, TEMP);
  assert.ok(initial.panel === 'forces' && final.panel === 'forces');
  assert.equal(initial.F, undefined);
  assert.doesNotMatch(initial.label, /2\.69/);
  assert.match(final.label, /steady speed/i);
  near(final.F! + final.U, final.W);
  assert.equal(stokesFall(0, BALLS.small, RHO_STEEL, RHO_GLYCEROL, glycerolViscosity(TEMP)).v, 0);
  const lab = tubePanel({ ...fig, panel: 'timing' }, TEMP);
  assert.match(lab.label, /centre.*10\.0 cm.*9\.89 s/);
  assert.doesNotMatch(lab.label, /1\.41 Pa|0\.0101|2\.69/);
});

test('Neither of the two diameter comparisons reveals the large ball’s result early', () => {
  for (const [panel, answer] of [['weights', /2\.56 × 10⁻³/], ['speeds', /4\.04 cm/]] as const) {
    const fig: TubeFig = { kind: 'tube', balls: [BALLS.small, BALLS.big], rho: RHO_STEEL, T: TEMP, panel };
    for (const ask of ['afterCheck', 'unknown'] as const) {
      assert.doesNotMatch(JSON.stringify(tubePanel({ ...fig, ask }, TEMP)), answer);
    }
    assert.match(tubePanel(fig, TEMP).label, answer);
  }
});

test('Numeric micro-newton readouts use the same weight but keep the guess sealed', () => {
  const fig: TubeFig = { kind: 'tube', balls: [BALLS.small, BALLS.big], rho: RHO_STEEL, T: TEMP, panel: 'weights' };
  const mask = tubePanel({ ...fig, ask: 'afterCheck' }, TEMP);
  const reveal = tubePanel(fig, TEMP);
  assert.ok(mask.panel === 'weights' && reveal.panel === 'weights');
  near(mask.rows[0].force!, 4 / 3 * Math.PI * BALLS.small ** 3 * RHO_STEEL * G);
  assert.equal(mask.rows[1].force, undefined);
  near(reveal.rows[1].force! / reveal.rows[0].force!, 8);
});

test('Wake eddies stay behind the sphere and hand over to the next pair without a jump', () => {
  for (let i = 0; i < 4; i++) {
    const end = eddyGeometry(i, 1);
    const start = eddyGeometry((i + 2) % 4, 0);
    for (const k of ['side', 'behind', 'radius', 'opacity'] as const) near(end[k], start[k]);
    near(Math.sin(end.angle), Math.sin(start.angle));
    near(Math.cos(end.angle), Math.cos(start.angle));
  }
  for (let frame = 0; frame <= 120; frame++) {
    const state = Array.from({ length: 4 }, (_, i) => eddyGeometry(i, frame / 120));
    for (const a of state) {
      assert.ok(a.behind - a.radius > 1);
      assert.ok(a.behind + a.radius < 5.6); // top of the sketch, before the caption
      for (const b of state) if (a !== b) {
        assert.ok(Math.hypot(a.across - b.across, a.behind - b.behind) > a.radius + b.radius);
      }
    }
  }
});

test('The small ball visibly crosses the far timing band before the clip ends', () => {
  const fig: TubeFig = { kind: 'tube', balls: [BALLS.small], T: TEMP, rho: RHO_STEEL, panel: 'speeds', play: true };
  const eta = glycerolViscosity(TEMP);
  const duration = tubeDuration(fig, tubePanel(fig, TEMP), eta);
  const centre = stokesFall(duration, BALLS.small, RHO_STEEL, RHO_GLYCEROL, eta).s;
  assert.ok(centre > 0.18 && centre < 0.2);
  near(duration, tubeDuration({ ...fig, panel: 'timing' }, tubePanel({ ...fig, panel: 'timing' }, TEMP), eta));
  const pair = { ...fig, balls: [BALLS.small, BALLS.big] };
  const faster = tubeDuration(pair, tubePanel(pair, TEMP), eta);
  assert.ok(faster < duration);
  assert.ok(stokesFall(faster, BALLS.big, RHO_STEEL, RHO_GLYCEROL, eta).s < 0.28);
});

test('The ruler reads the same three times on each actual candidate, including the jump plateau', () => {
  const screen = viscousDrag.story.find(s => s.id === 'vt-graph');
  assert.ok(screen && screen.kind === 'graphPick');
  const r = 0.001;
  const eta = glycerolViscosity(TEMP);
  const vt = 100 * 2 * r ** 2 * G * (RHO_STEEL - RHO_GLYCEROL) / (9 * eta);
  const tau = 2 * r ** 2 * RHO_STEEL / (9 * eta);
  for (const { id, fig } of screen.graphs) {
    assert.equal(fig.kind, 'plot');
    near(traceSpeed(fig, 0), 0);
    for (const ms of [1, 3, 6]) near(traceSpeed(fig, ms), id === 'A' ? vt * (1 - Math.exp(-ms / (1000 * tau)))
      : id === 'B' ? vt * ms / 6 : vt);
  }
});
