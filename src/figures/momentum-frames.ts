// The film and the still are two readings of the same experiment. A paused film
// remains at the requested time; a still picks the most informative *allowed* frame.
import type { CollideBody, CollideFig, WallFig } from '../content/types.ts';
import { signed } from '../physics/format.ts';
import { collisionRun, collisionTimes, momentumChange, stickVelocity, wallContact, wallRun } from '../physics/momentum.ts';

export function velocityText(v: number, before = false): string {
  if (Math.abs(v) < 1e-8) return 'at rest';
  const exact = (n: number) => Math.abs(Math.round(v * n) - v * n) < 1e-8;
  const dp = before && exact(10) ? 1 : exact(100) ? 2 : 3;
  return `${exact(1000) ? '' : '≈'}${signed(v, dp)} m/s`;
}

export function collisionBodies(fig: CollideFig, live?: number): [CollideBody, CollideBody] {
  const [a, b] = fig.bodies;
  if (live === undefined || !fig.massRange) return fig.bodies;
  const v = stickVelocity(a.m, a.u, live, b.u);
  return [{ ...a, v }, { ...b, m: live, v }];
}

export function collisionClip(fig: CollideFig, live?: number) {
  const bodies = collisionBodies(fig, live);
  const [a, b] = bodies;
  // A fixed camera for each apparatus. Neither an unrevealed result nor the mass
  // slider can change the size or initial spacing of the approaching trolleys.
  const closing = a.u > b.u;
  const k = closing ? 39 : 50;
  const x = closing ? 117 : 180;
  const collision = { a, b, gap: closing ? a.u - b.u : 0.6, squash: 8 / k };
  const { tHit, tEnd } = collisionTimes(collision);
  const whole = fig.play === true;
  const animate = whole || (fig.play !== undefined && closing);
  const length = whole ? tEnd + 1 : Math.max(0, tHit - 0.12);
  const stillTime = whole || (fig.play === undefined && fig.at === 'after') ? tEnd + 1 : closing ? 0.45 * tHit : 0;
  return { bodies, collision, k, x, closing, tHit, tEnd, animate, length, stillTime };
}

export function collisionFrame(clip: ReturnType<typeof collisionClip>, time: number, still: boolean) {
  const { collision, closing, k, x, tEnd } = clip;
  // Clamp immediately: a previous film's loop can survive until React runs its reset effect.
  const t = still || !clip.animate ? clip.stillTime : Math.min(time, clip.length);
  const { sA, sB, vA, vB } = collisionRun(t, collision);
  const tipA = x + sA * k;
  const faceB = x + (sB + (closing ? collision.gap : -collision.squash)) * k;
  return { tipA, faceB, squash: Math.max(0, tipA - faceB), vA, vB, after: t >= tEnd, before: t <= clip.tHit };
}

export const WALL_X = 318;

/** The exploratory comparison measures all changes but prints the numeral only
 * at its two reference settings. Other diagrams retain their authored reading. */
export function wallLedgerReading(fig: WallFig, back: number, reboundComparison = false) {
  if (fig.ledger !== 'shown') return undefined;
  const change = momentumChange(fig.m, fig.u, -back);
  const reference = Math.abs(back) < 1e-8 || Math.abs(back - fig.u) < 1e-8;
  if (reboundComparison && !reference) {
    const direction = change < 0 ? 'left' : 'right';
    return { change, label: change === 0 ? 'No change in p' : `Δp points ${direction}`,
      spoken: change === 0 ? 'No change in momentum' : `Change points ${direction}` };
  }
  return { change, label: `Δp = ${signed(change, 2)}`, spoken: `Change ${signed(change, 2)} kg m s⁻¹` };
}

export function wallClip(fig: WallFig, live?: number) {
  const lanes = fig.trolleys.map((id) => {
    const hit = { u: fig.u, back: id === 'A' ? live ?? fig.back : 0, gap: 1.1, squash: 0.05 };
    // The rebound control changes the contact duration. Keep the same viewing
    // window (up to full rebound) so a paused After cannot become Contact again.
    // wallRun still follows the actual collision, including any earlier stop.
    const { tHit, tEnd } = wallContact(hit);
    const viewEnd = live === undefined ? tEnd : wallContact({ ...hit, back: fig.u }).tEnd;
    return { id, hit, tHit, viewEnd };
  });
  const length = Math.max(...lanes.map((l) => l.viewEnd)) + 0.8;
  const showEnd = fig.at === 'after' || (fig.play === true && fig.at !== 'before');
  return { lanes, length, showEnd, animate: fig.play === true };
}

export function wallFrame(clip: ReturnType<typeof wallClip>, time: number, still: boolean) {
  return clip.lanes.map(({ id, hit, tHit, viewEnd }) => {
    const t = still || !clip.animate ? (clip.showEnd ? clip.length : tHit * 0.45) : Math.min(time, clip.length);
    const { s, v } = wallRun(t, hit);
    const tip = WALL_X + (s - hit.gap) * 170;
    return { id, tip, v, squash: Math.max(0, tip - WALL_X), after: t >= viewEnd, before: t <= tHit };
  });
}
