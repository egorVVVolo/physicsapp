import { momentum } from '../physics/momentum.ts';
import { moment } from '../physics/moments.ts';
import { workDone } from '../physics/work.ts';
import type { PhysicsVisual } from './fresh-visual.ts';

// Use a shared physical scale, never independently stretch small arrows.
// A question mark has no numerical scale and is drawn as a direction cue only.
export function scaledPair(a: number | null, b: number | null, span: number): [number, number] {
  if (a === null || b === null) return [span, span];
  const max = Math.max(Math.abs(a), Math.abs(b));
  return max ? [Math.abs(a) / max * span, Math.abs(b) / max * span] : [0, 0];
}

export const beamPivot = (left: number, right: number) => 38 + 224 * left / (left + right);

type Extension = Extract<PhysicsVisual, { kind: 'extension' }>;
export function extensionPlot({ points }: Extension) {
  const ticks = (i: 0 | 1) => [...new Set([0, ...points.map(p => p[i])])].sort((a, b) => a - b);
  const xs = ticks(0), ys = ticks(1);
  const x = (n: number) => 42 + n * 182 / (xs.at(-1) || 1);
  const y = (n: number) => 130 - n * 90 / (ys.at(-1) || 1);
  const segments = points.slice(1).map(([to, end], i) => {
    const [from, start] = points[i];
    return { x1: x(from), y1: y(start), x2: x(to), y2: y(end), unloading: to < from };
  });
  return { x, y, xs, ys, segments };
}

const format = (n: number) => String(+n.toFixed(5)).replace('-', '−');
const sign = (n: number) => (n > 0 ? '+' : '') + format(n);
const force = (f: number | null) => f === null ? 'an unknown force' : f + ' N';
const direction = (n: number) => n === 0 ? '' : n > 0 ? ' right' : ' left';

// Every route (first attempt, retry, worked example and history) gets exactly
// the same evidence gate for the SVG and its screen-reader equivalent.
export function physicsReadout(v: PhysicsVisual, reveal: boolean) {
  let description: string, evidence: string | undefined, balancingForce: number | undefined;
  let targetVelocity: number | undefined, newArm: number | undefined;
  switch (v.kind) {
    case 'forces': {
      const [negative, positive] = v.axis === 'horizontal' ? ['left', 'right'] : ['down', 'up'];
      description = (v.kg === undefined ? '' : v.kg + ' kg. ') + force(v.negative) + ' ' + negative + ', ' + force(v.positive) + ' ' + positive + '.';
      if (reveal && v.positive !== null && v.negative !== null) {
        const net = v.positive - v.negative;
        evidence = v.result ?? 'Net: ' + format(Math.abs(net)) + ' N' + (net === 0 ? '' : ' ' + (net > 0 ? positive : negative));
      }
      break;
    }
    case 'work':
      description = 'Force: ' + Math.abs(v.force) + ' N' + direction(v.force)
        + '. Displacement: ' + Math.abs(v.distance) + ' m' + direction(v.distance) + '.';
      if (reveal) evidence = 'Work: ' + format(workDone(v.force, v.distance)) + ' J';
      break;
    case 'carts': {
      const cart = (c: typeof v.left) => c.kg + ' kg, ' + Math.abs(c.velocity) + ' m/s' + direction(c.velocity);
      description = 'Initial velocities. A: ' + cart(v.left) + '. B: ' + cart(v.right) + '.';
      if (reveal) {
        const a = momentum(v.left.kg, v.left.velocity);
        if (v.target === 'zero') {
          targetVelocity = -a / v.right.kg;
          description += ' Set B to ' + format(Math.abs(targetVelocity)) + ' m/s' + direction(targetVelocity) + '.';
          evidence = 'Target: ' + sign(a) + ', ' + sign(-a) + ' kg m/s';
        } else {
          evidence = 'Initial p: ' + sign(a) + ', ' + sign(momentum(v.right.kg, v.right.velocity)) + ' kg m/s';
        }
      }
      break;
    }
    case 'balance': {
      const { left, right } = v;
      const reading = (load: typeof left) => force(load.force) + ' down, ' + load.arm + ' m from the pivot.';
      description = 'Left: ' + reading(left) + ' Right: ' + reading(right);
      if (reveal && left.force !== null && right.force !== null) {
        newArm = v.leftAfter;
        if (newArm !== undefined) description += ' The left load moves to ' + newArm + ' m from the pivot.';
        evidence = (newArm === undefined ? 'Initially: ' : 'Now: ') + format(moment(left.force, newArm ?? left.arm))
          + ' vs ' + format(moment(right.force, right.arm)) + ' N m';
      } else if (reveal && v.balanced) {
        const known = left.force !== null ? left : right;
        const missing = left.force === null ? left : right;
        if (known.force !== null) {
          const torque = moment(known.force, known.arm);
          balancingForce = Number((torque / missing.arm).toFixed(5));
          evidence = format(torque) + ' N m each';
        }
      }
      break;
    }
    case 'bars':
      description = v.entries.map(d => d.label + ': ' + d.value + ' ' + v.unit + '.').join(' ');
      if (reveal) evidence = v.result;
      break;
    case 'fall': {
      description = 'A bead falls past three marks, ' + v.gap + ' cm apart. Times from top to bottom: ' + v.times.join(', ') + ' seconds.';
      const [a, b, c] = v.times;
      if (reveal) evidence = b - a === c - b ? v.gap + ' cm every ' + format(b - a) + ' s'
        : 'Intervals: ' + format(b - a) + ' s, ' + format(c - b) + ' s';
      break;
    }
    case 'cylinder':
      description = 'Measuring cylinder. Before: ' + v.before + ' cubic centimetres. With the stone submerged: ' + v.after + ' cubic centimetres.';
      if (reveal) evidence = 'Rise: ' + format(v.after - v.before) + ' cm³';
      break;
    case 'extension':
      description = 'Force against extension. ' + v.points.map(([d, n], i) =>
        (i && d < v.points[i - 1][0] ? 'Dashed unloading line to ' : '') + d + ' ' + v.unit + ': ' + n + ' N').join('; ') + '.';
      if (reveal) evidence = v.result;
      break;
  }
  if (evidence) description += ' ' + evidence.replaceAll('−', 'minus ').replaceAll('+', 'plus ') + '.';
  if (balancingForce !== undefined) description += ' Required force: ' + balancingForce + ' N.';
  return { description, evidence, balancingForce, targetVelocity, newArm };
}
