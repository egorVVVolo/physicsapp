import type { CrateFig, PulleyFig } from '../../content/types.ts';
import { acceleration, connectedAcceleration, frictionCoefficient, normalWithPull, pulleyRun, stringTension, weight } from '../../physics/dynamics.ts';
import { components } from '../../physics/vectors.ts';

export function crateForces(fig: CrateFig, live?: number) {
  const angle = fig.slider === 'force' ? fig.angle : (live ?? fig.angle);
  const force = fig.slider === 'force' ? (live ?? fig.force) : fig.force;
  const w = weight(fig.m);
  const c = components(force, angle);
  if (fig.by === 'none') {
    const mu = frictionCoefficient(c.along, normalWithPull(w, force, angle));
    return { W: w, N: w, F: mu * w, T: 0, forward: 0, up: 0, mu, sum: -mu * w, a: acceleration(-mu * w, fig.m) };
  }
  const N = normalWithPull(w, force, fig.by === 'pole' ? -angle : angle);
  // Only the original 30° trial is known to have constant velocity. Tilting
  // the rope changes the normal load, not the two sliding surfaces.
  const changingAngle = fig.by === 'rope' && live !== undefined && fig.slider !== 'force';
  const mu = changingAngle
    ? frictionCoefficient(components(fig.force, fig.angle).along, normalWithPull(w, fig.force, fig.angle))
    : undefined;
  const F = fig.friction ?? (mu === undefined ? c.along : mu * N);
  const sum = c.along - F;
  return { W: w, N, F, T: force, forward: c.along, up: c.across, mu: mu ?? 0, sum, a: acceleration(sum, fig.m) };
}

/** A run ends just before rest; never apply kinetic friction to a stationary box.
 * Keep one clock and one ruler across the full force-slider range. */
export function crateRun(fig: CrateFig, live?: number) {
  const f = crateForces(fig, live);
  const flat = fig.friction !== undefined;
  const u = fig.by === 'none' ? 3 : flat ? 2 : 1;
  const end = fig.by === 'none' ? 0.96 * u / -f.a : flat ? 0.75 : 2;
  const v = (t: number) => u + f.a * t;
  const s = (t: number) => (u + v(t)) * 0.5 * t;
  return { f, u, end, v, s };
}

/** Stop the normal run at first contact. The transfer shot adds a half metre
 * of smooth track so we can actually see the equal gaps after landing. */
export function trolleyRun(fig: PulleyFig, live?: number) {
  const m = live ?? fig.hanging;
  const a = connectedAcceleration(fig.trolley, m);
  const T = stringTension(fig.trolley, m);
  const tLand = Math.sqrt((2 * fig.drop) / a);
  const end = fig.at === 'landed' ? tLand + fig.drop / (a * tLand) : tLand;
  return { m, a, T, W: weight(m), tLand, end, at: (t: number) => pulleyRun(t, fig.trolley, m, fig.drop) };
}
