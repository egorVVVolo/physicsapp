// The measurements behind the existing Energy diagrams. The same values drive the SVG and its spoken reading.
import type { KineticFig, RampFig, RideFig, SlideFig } from '../content/types.ts';
import { weight } from '../physics/dynamics.ts';
import { kineticEnergy, potentialChange, slideSpeed, speedFromKinetic } from '../physics/energy.ts';
import { liftFit, liftSlot, rampFit } from '../physics/energy-trials.ts';
import { fixed, sig } from '../physics/format.ts';
import { G } from '../physics/kinematics.ts';
import { flightTime, projectilePosition, projectileVelocity, type Launch } from '../physics/projectile.ts';
import { liftWork, rampPush, workDone } from '../physics/work.ts';

// Only the barrier trial has a cap. Keep it attached to the apparatus so
// the constraint remains visible when Frame splits the instructions out.
export type RatedTestCar = KineticFig & { energyCap: number };

export function testCarCap(fig: KineticFig): number | undefined {
  return 'energyCap' in fig && typeof fig.energyCap === 'number' ? fig.energyCap : undefined;
}

// Speed is a side length on the grid, so the dashed *area* must scale as the energy limit.
export function barrierReading(mass: number, speed: number, cap: number) {
  const margin = cap - kineticEnergy(mass, speed);
  const over = margin < -1e-9;
  const status = Math.abs(margin) < 1e-9 ? 'At limit'
    : `${fixed(Math.abs(margin) / 1000, 1)} kJ ${over ? 'over' : 'left'}`;
  return { limitSpeed: speedFromKinetic(mass, cap), margin, over, status };
}

// On the doubling rig, extend both edges of the original square through
// the new area. On the barrier rig, keep one unchanging limit outline.
export function squareGuides(reference: number, side: number, barrier: boolean) {
  return barrier ? reference : Math.max(reference, side);
}

export type TimedRide = RideFig & { gate: number };

export function rideGate(fig: RideFig): number | undefined {
  return 'gate' in fig && typeof fig.gate === 'number' ? fig.gate : undefined;
}

export function gateResult(gate: number, distance: number) {
  return Math.abs(distance - gate) < 1e-9 ? 'At gate' : distance < gate ? 'Short' : 'Past gate';
}

/** The flag, dot, and meter share one run. A forecast is not yet a measurement. */
export function gateFrame(gate: number, speed: number, elapsed: number) {
  const distance = speed * elapsed;
  const settled = elapsed >= 1;
  return { distance, elapsed, timeText: fixed(settled ? elapsed : Math.min(0.99, elapsed), 2),
    result: settled ? gateResult(gate, distance) : undefined };
}

// react-native-svg passes ordinary attributes through to <g> on web, and extracts accessibilityLabel on native.
export function diagramLabel(platform: string, label: string): {
  role?: 'img'; 'aria-label'?: string; accessible?: boolean; accessibilityLabel?: string;
} {
  return platform === 'web' ? { role: 'img', 'aria-label': label } : { accessible: true, accessibilityLabel: label };
}

export function rampNumbers(fig: RampFig, live?: number) {
  const L = live ?? fig.L;
  const F = rampPush(fig.m, fig.h, L);
  return { L, F, work: workDone(F, L), lift: liftWork(fig.m, fig.h), W: weight(fig.m) };
}

export function rampStage(fig: RampFig, live?: number) {
  const n = rampNumbers(fig, live);
  const length = n.L * 60, rise = fig.h * 60, scale = 1.13;
  const run = Math.sqrt(length ** 2 - rise ** 2);
  const fit = live === undefined ? undefined : rampFit(n.F, fig.h, n.L);
  // The washer's front corner is 24 local units ahead of its origin. Stop on the lip.
  const start = length * 0.51, finish = fit?.fits ? length - 24 * scale : start;
  const pushLength = fig.push === 'shown' ? n.F * 0.18 : 36;
  return { ...n, length, rise, run, scale, fit, start, finish, pushLength, edge: 247, ground: 195 };
}

export function rampWorkRows(fig: RampFig, live?: number): string[] {
  // Before the last attempt the multiplier itself is the question, not just the value of F.
  if (!fig.work || fig.push !== 'shown') return [];
  const { F, W, L, work, lift } = rampNumbers(fig, live);
  return [
    `Ramp  ${fixed(F, 1)} N × ${fixed(L, 1)} m ≈ ${sig(work)} J`,
    `Lift  ${fixed(W, 1)} N × ${fixed(fig.h, 1)} m ≈ ${sig(lift)} J`,
  ];
}

export function slideNumbers(fig: SlideFig, live?: number) {
  const L = live ?? fig.L;
  const ep = potentialChange(fig.m, fig.h);
  const heat = Math.min(ep, workDone(fig.F, L));
  const v = slideSpeed(fig.m, fig.h, L, fig.F);
  // Don't square the rounded square root: at L = 7.0 the exact 34.75 J would round down instead of up.
  return { L, ep, heat, ek: ep - heat, v };
}

// Reserve space for the descending velocity arrow below sea level, and the energy column beyond its tip.
export const cliffMap = {
  sea: 173, edge: 51, perMetre: 6.3, perSpeed: 2.15,
  column: { x: 240, w: 15, k: 1.18, valueX: 333 },
} as const;

// The half-height crossing is usually between two slider ticks. Stamp its actual
// time while leaving the stone and both meters at the learner's selected time.
export function dropCamera(height: number, time: number) {
  const span = 116;
  const crossing = Math.sqrt(height / G);
  return { span, midY: cliffMap.sea - span / 2, perMetre: span / height, columnX: cliffMap.column.x - 12,
    shot: time >= crossing ? crossing : undefined };
}

export function cliffProbe(launch: Launch & { m: number }, time: number, perMetre: number = cliffMap.perMetre) {
  const { sea, edge, perSpeed } = cliffMap;
  const t = Math.min(time, flightTime(launch));
  const pos = projectilePosition(t, launch);
  const vel = projectileVelocity(t, launch);
  const h = Math.max(0, pos.y);
  const x = edge + pos.x * perMetre;
  const y = sea - h * perMetre;
  const tip: [number, number] = [x + vel.vx * perSpeed, y - vel.vy * perSpeed];
  const speed = Math.hypot(vel.vx, vel.vy);
  const ep = potentialChange(launch.m, h);
  const ek = kineticEnergy(launch.m, speed);
  const total = potentialChange(launch.m, launch.h) + kineticEnergy(launch.m, launch.u);
  return { x, y, tip, speed, ep, ek, total };
}

// The arrow starts at the sling hook, not in the middle of the bricks.
export const winchMap = { ground: 206, perMetre: 13, hookOffset: 31, pulley: [154, 31] as [number, number], radius: 6 } as const;

// A replay ends at arrival or at the deadline, whichever comes first.
// The continuous lift would keep going, so retain its full arrival time.
export function winchWindow(height: number, speed: number) {
  const time = height / speed;
  const fit = liftFit(time);
  const end = fit.fits ? time : liftSlot.seconds;
  return { ...fit, time, end, rise: fit.fits ? height : speed * end };
}

export function winchVectors(tension: number, velocity: number) {
  // Constant drawing scales over all 21 loads; no lower clamp that makes the last speeds look identical.
  return { tension: tension * 0.012, velocity: velocity * 24 };
}

// A horizontal throw photographed at fixed intervals. The final partial
// interval ends at the sea and must not masquerade as another exposure.
export function flightExposures(launch: Launch & { m: number }, elapsed: number) {
  const count = Math.floor(Math.min(elapsed, flightTime(launch)) / 0.4 + 1e-9);
  return Array.from({ length: Math.max(0, count) }, (_, i) => cliffProbe(launch, (i + 1) * 0.4));
}
