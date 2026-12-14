// The measurements behind the existing Energy diagrams. The same values drive the SVG and its spoken reading.
import type { KineticFig, RampFig, SlideFig } from '../content/types.ts';
import { weight } from '../physics/dynamics.ts';
import { kineticEnergy, potentialChange, slideSpeed } from '../physics/energy.ts';
import { fixed, sig } from '../physics/format.ts';
import { flightTime, projectilePosition, projectileVelocity, type Launch } from '../physics/projectile.ts';
import { liftWork, rampPush, workDone } from '../physics/work.ts';

// react-native-svg passes ordinary attributes through to <g> on web, and extracts accessibilityLabel on native.
// Only the barrier trial has a cap. Keep it attached to the apparatus so
// the constraint remains visible when Frame splits the instructions out.
export type RatedTestCar = KineticFig & { energyCap: number };

export function testCarCap(fig: KineticFig): number | undefined {
  return 'energyCap' in fig && typeof fig.energyCap === 'number' ? fig.energyCap : undefined;
}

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
  column: { x: 240, w: 19, k: 1.18 },
} as const;

export function cliffProbe(launch: Launch & { m: number }, time: number) {
  const { sea, edge, perMetre, perSpeed } = cliffMap;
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

export function winchVectors(tension: number, velocity: number) {
  // Constant drawing scales over all 21 loads; no lower clamp that makes the last speeds look identical.
  return { tension: tension * 0.012, velocity: velocity * 24 };
}
