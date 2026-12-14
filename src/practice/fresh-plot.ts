// Coordinates are in the 300-unit SVG viewBox. The visible and spoken layers share
// one evidence gate: a supplied tangent is data; its rise and run are worked steps.
import { lineDisplacement } from '../physics/displacement.ts';
import { gradient } from '../physics/motion-lab.ts';
import type { FreshPoint, FreshVisual } from './fresh-visual.ts';

type Route = Extract<FreshVisual, { kind: 'route' }>;
type Graph = Extract<FreshVisual, { kind: 'position' }>;

const metres = (value: number) => (value < 0 ? 'minus ' : '') + Math.abs(value) + (Math.abs(value) === 1 ? ' metre' : ' metres');
const seconds = (value: number) => value + (value === 1 ? ' second' : ' seconds');
const reading = ([t, x]: FreshPoint) => seconds(t) + ': ' + metres(x);

export function routePlot({ positions, positive, originAtTurn }: Route, reveal: boolean) {
  const shifted = originAtTurn && reveal;
  const readings = shifted ? positions.map(x => lineDisplacement(positions[1], x)) : positions;
  const [start, turn, finish] = readings;
  const min = Math.min(...positions), max = Math.max(...positions);
  const marks = positions.map(x => 35 + 230 * (positive === 'right' ? x - min : max - x) / (max - min));
  const evidence = reveal ? {
    first: lineDisplacement(start, turn), second: lineDisplacement(turn, finish), change: lineDisplacement(start, finish),
  } : undefined;
  let description = `Positive is ${positive}.${shifted ? ' New zero at the turn.' : ''} Start: ${metres(start)}. Turn: ${metres(turn)}. Finish: ${metres(finish)}.`;
  if (evidence) description += ` First leg: ${metres(evidence.first)}. Second leg: ${metres(evidence.second)}. Displacement: ${metres(evidence.change)}.`;
  return { marks, readings, shifted, description, evidence };
}

// The question bank supplies a uniformly accelerated trace with its tangent.
// An exact quadratic Bézier through the samples avoids drawing a corner at the focus.
function quadraticControl(points: readonly FreshPoint[]): FreshPoint {
  const [t0, x0] = points[0], [t1, x1] = points[points.length - 1];
  const [t, x] = points[Math.floor(points.length / 2)];
  const u = (t - t0) / (t1 - t0);
  return [(t0 + t1) / 2, (x - (1 - u) ** 2 * x0 - u ** 2 * x1) / (2 * u * (1 - u))];
}

function interval({ points, focus, tangent }: Graph): readonly [FreshPoint, FreshPoint] {
  if (tangent) return tangent;
  if (focus === undefined) return [points[0], points[points.length - 1]];
  // A sample on a straight line (e.g. at the origin) need not be a turning point.
  const i = Math.max(1, points.findIndex(([t]) => t >= focus));
  const a = points[i - 1], b = points[i], c = points[i + 1];
  if (b[0] === focus && c && gradient(...a, ...b) === gradient(...b, ...c)) return [a, c];
  return [a, b];
}

export function positionPlot(visual: Graph, reveal: boolean) {
  const { points, tangent, focus: time } = visual;
  const [from, to] = interval(visual);
  const focus: FreshPoint | undefined = time === undefined ? undefined
    : [time, from[1] + (time - from[0]) * gradient(...from, ...to)];
  const evidence = reveal ? { from, to, dx: lineDisplacement(from[1], to[1]), dt: to[0] - from[0] } : undefined;
  const control = tangent && quadraticControl(points);
  const end = points[points.length - 1][0];
  const values = [0, ...points.map(p => p[1]), ...(tangent ?? []).map(p => p[1])];
  const low = Math.min(...values), high = Math.max(...values);
  const x = (t: number) => 42 + 210 * t / end;
  const y = (s: number) => 179 - 144 * (s - low) / (high - low || 1);
  // Whole-second samples, short metre ranges. Give the readable line endpoints
  // priority over extra axis labels when two adjacent ticks are close together.
  const times = Array.from({ length: end + 1 }, (_, i) => i);
  const grid = Array.from({ length: high - low + 1 }, (_, i) => low + i);
  const positions = [...new Set([0, ...(tangent ?? points).map(p => p[1])])];
  for (let s = Math.ceil(low / 2) * 2; s <= high; s += 2) {
    if (positions.every(v => Math.abs(y(s) - y(v)) >= 24)) positions.push(s);
  }

  let description = 'Position against time. ' + (tangent ? 'Smooth curve' : 'Straight segments') + ' through ' + points.map(reading).join('; ') + '.';
  if (focus) description += ' Marked point at ' + reading(focus) + '.';
  if (tangent) description += ' Dashed tangent through ' + tangent.map(reading).join(' and ') + '.';
  if (evidence) description += ` Change: ${metres(evidence.dx)} in ${seconds(evidence.dt)}.`;
  return { x, y, times, grid, positions, focus, control, evidence, description };
}
