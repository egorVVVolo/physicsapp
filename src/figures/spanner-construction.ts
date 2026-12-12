import type { SpannerFig, SpannerPull } from '../content/types.ts';
import { fixed } from '../physics/format.ts';
import { footOfPerpendicular, momentAtAngle, perpendicularDistance } from '../physics/moments.ts';

type Point = [number, number];

/** All points use the same direction. At 85° the foot is still ~20 units
 * above Priya's hand; only a genuinely square pull puts it at the hand. */
export function construction(nut: Point, k: number, pull: SpannerPull) {
  const rad = pull.angle * Math.PI / 180;
  const right = pull.angle === 90;
  const dir: Point = right ? [0, -1] : [-Math.cos(rad), -Math.sin(rad)];
  const hand: Point = [nut[0] + k * pull.r, nut[1]];
  const { foot, distance } = footOfPerpendicular(nut, hand, dir);
  const toNut: Point = distance ? [(nut[0] - foot[0]) / distance, (nut[1] - foot[1]) / distance] : [0, 0];
  const along: Point = right ? dir : [-dir[0], -dir[1]];
  const onLine = (d: number): Point => [hand[0] + d * dir[0], hand[1] + d * dir[1]];
  return { hand, foot, dir, right, toNut, along, onLine };
}

export function pullLabels(fig: SpannerFig, pull: SpannerPull, live: boolean) {
  const name = pull.who[0] + pull.who.slice(1).toLowerCase();
  const arm = perpendicularDistance(pull.r, pull.angle) * 100;
  const cm = Math.abs(arm - Math.round(arm)) < 1e-8 ? `= ${fixed(arm, 0)} cm` : `≈ ${fixed(arm, 1)} cm`;
  // A teaching-only construction may name x without solving the next task.
  const x = fig.perp !== 'shown' ? undefined : live || fig.moment === 'shown' ? `x ${cm}` : 'x';
  const moment = fig.moment === undefined ? undefined : fig.moment === 'shown'
    ? `M = ${fixed(momentAtAngle(fig.F, pull.r, pull.angle), 1)} N m` : 'M = ?';
  const r = `r = ${fixed(pull.r * 100, 0)} cm`;
  const force = `${name} pulls with ${fig.F} N at ${pull.angle}° to the handle, ${r} from the nut.`;
  const detail = x ? ` Perpendicular from nut to force line: ${x}.` : '';
  return { name, x, r, moment, description: force + detail + (moment ? ` ${moment}.` : '') };
}
