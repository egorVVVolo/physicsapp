// Centimetres in the tank; SI at the physics boundary. The SVGs and the accessibility
// descriptions use the same revealed readings, not separately calculated answers.
import type { DunkFig, PlotFig, TankFig, TubeFig } from '../content/types.ts';
import { weight } from '../physics/dynamics.ts';
import { apparentWeight, floatingDisplacement, RHO_WATER, submergedVolume, upthrust, volumeOf } from '../physics/fluids.ts';
import { fixed, sci, sig } from '../physics/format.ts';
import { glycerolViscosity, RHO_GLYCEROL, sphereUpthrust, sphereWeight, stokesDrag, stokesFall, stokesTerminal } from '../physics/viscosity.ts';

type DiagramLabel = { role?: 'img'; 'aria-label'?: string; accessible?: boolean; accessibilityLabel?: string };

export function diagramLabel(platform: string, label: string): DiagramLabel {
  return platform === 'web' ? { role: 'img', 'aria-label': label } : { accessible: true, accessibilityLabel: label };
}

export function dunkNumbers(fig: DunkFig, live?: number) {
  const depth = live !== undefined ? live / 100 : fig.depth;
  const V = volumeOf(fig.m, fig.rho);
  const base = V / fig.h;
  const under = submergedVolume(base, fig.h, depth);
  // Gauge pressure only: ordinary air pressure acts on both faces and
  // cancels. Depths are measured from the surface to each face in metres.
  const faceBase = weight(RHO_WATER * base * Math.max(0, depth));
  const faceTop = weight(RHO_WATER * base * Math.max(0, depth - fig.h));
  const W = weight(fig.m);
  const U = upthrust(RHO_WATER, under);
  return { depth, V, base, under, W, U, faceBase, faceTop, reading: apparentWeight(W, U), side: Math.sqrt(base) * 100 };
}

type DunkRow = { name: string; value: string; force?: number; direction?: 'up' | 'down' };

/** A masked reading also removes its physical indication: pointer, meniscus and length. */
export function dunkReadout(fig: DunkFig, live?: number) {
  const n = dunkNumbers(fig, live);
  const meter = fig.reading === 'shown' ? n.reading : undefined;
  const overflow = fig.overflow === 'shown' ? n.under * 1e6 : undefined;
  const rows: DunkRow[] = [];
  if (fig.forces && meter !== undefined && overflow !== undefined) {
    rows.push(
      { name: 'Weight W', value: `${sig(n.W)} N`, force: n.W, direction: 'down' },
      { name: 'Reading T', value: `${sig(meter)} N`, force: meter, direction: 'up' },
      { name: 'Upthrust U', value: `${n.U === 0 ? '0' : fixed(n.U, 3)} N`, force: n.U, direction: 'up' },
    );
  } else {
    rows.push(fig.inAir ? { name: 'Weight W', value: `${sig(n.W)} N` } : { name: 'Mass', value: `${fig.m} kg` });
    rows.push(fig.reading
      ? { name: 'Reading T', value: meter === undefined ? '? N' : `${sig(meter)} N` }
      : { name: 'Density', value: `${fig.rho} kg m⁻³` });
  }
  rows.push({ name: 'Overflow', value: overflow === undefined ? '? cm³' : `${sig(overflow)} cm³` });
  const faces = fig.forces && meter !== undefined && overflow !== undefined && live !== undefined
    ? { base: n.faceBase, top: n.faceTop } : undefined;
  return { depth: n.depth, side: n.side, meter, overflow, rows, faces };
}

export const HULL = { len: 14, foot: 168, h: 8 }; // cm, cm², cm
const BLOCK0 = { w: 5, h: 4, V: 100 }; // steel block: width and height in cm at 100 cm³

export function tankNumbers(fig: TankFig, live?: number) {
  const rho = live ?? fig.block.rho;
  const V = volumeOf(fig.block.m, rho) * 1e6;
  const k = Math.cbrt(V / BLOCK0.V);
  const area = fig.area * 1e4;
  const water = fig.water * 1e6;
  const boatOnly = floatingDisplacement(fig.boat, RHO_WATER) * 1e6;
  const withBlock = floatingDisplacement(fig.boat + fig.block.m, RHO_WATER) * 1e6;
  const width = Math.sqrt(area / 0.8); // 5 : 4
  const bw = BLOCK0.w * k;
  const bh = BLOCK0.h * k;
  const onBoard = (water + withBlock) / area;
  const onBottom = (water + boatOnly + V) / area;
  // Equal densities: one possible rest position, halfway between floor and hull.
  // The slider runs from water density upwards; only denser blocks reach the floor.
  const neutral = rho === RHO_WATER;
  const blockY = neutral ? (onBottom - boatOnly / HULL.foot - bh) / 2 : 0;
  return { rho, V, bw, bh, area, water, boatOnly, withBlock, width, boatX: width * 0.34,
    floorX: width - 2.5 - bw / 2, onBoard, onBottom, neutral, blockY };
}

/** Solve the level for an airborne, partly submerged or fully submerged block. */
export function levelOf(n: ReturnType<typeof tankNumbers>, carried: number, yb: number): number {
  const base = n.water + n.boatOnly + carried * (n.withBlock - n.boatOnly);
  const ab = n.V / n.bh;
  const dry = base / n.area;
  if (dry <= yb) return dry;
  const wet = (base + n.V) / n.area;
  if (wet - yb >= n.bh) return wet;
  return (base - ab * yb) / (n.area - ab);
}

// Zero is the release centre just under the surface. Magnify radii, never distances.
export const TUBE = { top: 5, surface: 11, zero: 29, bottom: 211, perCm: 6 };
export const BANDS = [8, 18] as const;
export const BALL_ZOOM = 10;
export const ballRadius = (r: number, zoom = BALL_ZOOM) => r * 100 * TUBE.perCm * zoom;

export function tubeCentre(r: number, metres: number): number {
  return Math.min(TUBE.zero + metres * 100 * TUBE.perCm, TUBE.bottom - ballRadius(r) - 1.5);
}

export function timedDrop(r: number, rho: number, eta: number) {
  const { vt, tau } = stokesFall(0, r, rho, RHO_GLYCEROL, eta);
  // Even the first mark is hundreds of time constants past release: s = vt(t − τ)
  // to floating-point precision. The start delay cancels in the difference.
  return { start: BANDS[0] / 100 / vt + tau, total: (BANDS[1] - BANDS[0]) / 100 / vt };
}

const diameter = (r: number) => `${fixed(r * 2000, 1)} mm`;
const speed = (v: number) => `${sig(v * 100)} cm s⁻¹`;
const newtons = (f: number) => `${sci(f)} N`;

/** Values in the right-hand inset. Steady forces never depend on the replay time. */
export function tubePanel(fig: TubeFig, T: number) {
  const eta = glycerolViscosity(T);
  const r = fig.balls[0];
  const vt = (radius: number) => stokesTerminal(radius, fig.rho, RHO_GLYCEROL, eta);
  if (fig.panel === 'weights' || fig.panel === 'speeds') {
    const bySpeed = fig.panel === 'speeds';
    const rows = fig.balls.map((radius, i) => {
      const hidden = fig.ask !== undefined && i === fig.balls.length - 1;
      const value = bySpeed
        ? (hidden ? '? cm s⁻¹' : speed(vt(radius)))
        : (hidden ? '? N' : newtons(sphereWeight(radius, fig.rho)));
      return { radius, diameter: diameter(radius), value,
        force: bySpeed || hidden ? undefined : sphereWeight(radius, fig.rho) };
    });
    const title = bySpeed ? 'Terminal speeds' : 'Weights';
    const label = `${title}. ` + rows.map(b => `${b.diameter} diameter: ${b.value.startsWith('?') ? 'hidden' : b.value}`).join('. ');
    return { panel: fig.panel, rows, title, label };
  }
  if (fig.panel === 'warm') {
    const ball = `${diameter(r)} ball`;
    const temp = `${fixed(T, 0)} °C`;
    const viscosity = `${sig(eta)} Pa s`;
    const v = speed(vt(r));
    return { panel: fig.panel, T, ball, temp, viscosity, v,
      label: `${ball} in glycerol at ${temp}. The ring tracks the same fall at ${fig.T} °C. Viscosity ${viscosity}. Terminal speed ${v}.` };
  }
  const W = sphereWeight(r, fig.rho);
  const U = sphereUpthrust(r, RHO_GLYCEROL);
  const weight = newtons(W);
  const up = newtons(U);
  if (fig.panel === 'timing') {
    const { start, total } = timedDrop(r, fig.rho, eta);
    const record = `${fixed(BANDS[1] - BANDS[0], 1)} cm in ${fixed(total, 2)} s`;
    const radius = `${fixed(r * 1000, 1)} mm`;
    return { panel: fig.panel, start, total, record, radius, weight, up,
      label: `Time the centre between the bands: ${record}. Radius ${radius}. Weight W: ${weight}. Upthrust U: ${up}.` };
  }
  const F = fig.ask === undefined ? stokesDrag(eta, r, vt(r)) : undefined;
  const drag = F === undefined ? '? N' : newtons(F);
  return { panel: fig.panel, r, W, U, F, weight, up, drag,
    label: `Inset at steady speed. Weight W down: ${weight}. Upthrust U up: ${up}. Drag F up: ${F === undefined ? 'hidden' : drag}.` };
}

export const WARM_SECONDS = 5;

export function tubeDuration(fig: TubeFig, data: ReturnType<typeof tubePanel>, eta: number) {
  if (data.panel === 'timing') return data.start + data.total + 0.9;
  if (data.panel === 'warm') return WARM_SECONDS;
  if (data.panel === 'speeds' && fig.balls.length === 1) {
    const { start, total } = timedDrop(fig.balls[0], fig.rho, eta);
    return start + total + 0.9; // the opening release must cross BOTH bands
  }
  const speeds = fig.balls.map(r => stokesTerminal(r, fig.rho, RHO_GLYCEROL, eta));
  return Math.min(10, 0.265 / Math.max(...speeds));
}

/** Read the drawn polyline, not a smoothed curve or the model answer.
 * A and B have exact samples at each inspection time. C has a flat segment. */
export function traceSpeed(fig: PlotFig, ms: number) {
  const i = fig.points.findIndex(p => p.x >= ms);
  if (i < 0) return fig.points[fig.points.length - 1].y;
  const b = fig.points[i];
  if (!i || b.x === ms) return b.y;
  const a = fig.points[i - 1];
  return a.y + (b.y - a.y) * (ms - a.x) / (b.x - a.x);
}

/** In ball radii. Two alternating pairs drift upwards. Over one loop each
 * replaces the pair ahead, fading at birth and before it reaches the caption. */
export function eddyGeometry(i: number, phase: number) {
  const age = (i / 4 + phase / 2) % 1;
  const side = i % 2 === 0 ? 1 : -1;
  return {
    side, across: side * 0.55, behind: 1.6 + 3.35 * age, radius: 0.36 + 0.24 * age,
    angle: -side * 2 * Math.PI * (phase + 0.3 * age),
    opacity: Math.min(1, age * 8, (1 - age) * 8),
  } as const;
}
