import { tripDisplacement, tripDuration, type Trip } from '../../physics/kinematics.ts';
import type { GraphFig } from '../types.ts';

export type VelocityAdaptiveAuthoredCase = {
  id: string;
  title: string;
  prompt: string;
  graph: GraphFig;
  fields: { positive: string; negative: string; net: string };
  expected: { positive: number; negative: number; net: number };
  tolerance?: number;
  hint: string;
  solution: string;
};

// Split the identical-slope phases at zero. This adds a readable coordinate to the
// accessible graph description without changing the trace or revealing an area.
const entry: Trip = { u: -4, phases: [{ dt: 1, a: 0 }, { dt: 2, a: 2 }, { dt: 2, a: 2 }] };
const retry: Trip = { u: 2, phases: [{ dt: 2, a: 0 }, { dt: 1, a: -2 }, { dt: 2, a: -2 }] };
const sample: Trip = { u: 1, phases: [{ dt: 1, a: 0 }, { dt: 1, a: -1 }, { dt: 2, a: -1 }] };
const robotA: Trip = { u: 3, phases: [{ dt: 6, a: 0 }, { dt: 2, a: -1.5 }, { dt: 2, a: -1.5 }] };
const robotB: Trip = { u: -1, phases: [{ dt: 10, a: 0 }] };

function graph(lines: GraphFig['lines'], tMax: number, tTick: number, yMin: number, yMax: number): GraphFig {
  return { kind: 'graph', colors: 'motion-lab', header: '', y: 'v', lines, tMax, tTick, yMin, yMax, yTick: 1 };
}

const signedFields = { positive: 'Above zero', negative: 'Below zero', net: 'Net displacement' };

export const velocityAdaptiveEntry: VelocityAdaptiveAuthoredCase = {
  id: 'entry-rail', title: 'What does this trace add up to?',
  prompt: 'A rail robot starts westward. East is positive. For the whole trace, find the signed contribution above zero, the signed contribution below zero, and the net displacement.',
  graph: graph([{ id: '', trip: entry }], tripDuration(entry), 1, -4, 4),
  fields: signedFields,
  expected: { positive: tripDisplacement(3, 5, entry), negative: tripDisplacement(0, 3, entry), net: tripDisplacement(0, 5, entry) },
  hint: 'Use only one side of the zero line at a time. Include the flat part as a rectangle.',
  solution: 'From 0 to 1 s the lower rectangle contributes −4 m. From 1 to 3 s the lower triangle contributes another −4 m. The upper triangle from 3 to 5 s contributes +4 m. The robot ends 4 m west of its start: +4 + (−8) = −4 m.',
};

export const velocityAdaptiveRetry: VelocityAdaptiveAuthoredCase = {
  id: 'retry-shuttle', title: 'Try a new trace',
  prompt: 'A workshop shuttle moves along a track. East is positive. This time one part of the trace is flat before the shuttle turns. For the whole trace, find both signed contributions and the net displacement.',
  graph: graph([{ id: '', trip: retry }], tripDuration(retry), 1, -4, 4),
  fields: signedFields,
  expected: { positive: tripDisplacement(0, 3, retry), negative: tripDisplacement(3, 5, retry), net: tripDisplacement(0, 5, retry) },
  hint: 'Locate the zero crossing. Keep the rectangle and the triangle on the same side of zero together.',
  solution: 'The rectangle from 0 to 2 s gives +4 m and the triangle from 2 to 3 s gives +1 m. The triangle from 3 to 5 s contributes −4 m. Thus the shuttle moves a net +1 m.',
};

const at4 = { A: -3, B: 2 };
const finalA = at4.A + tripDisplacement(4, 10, robotA);
const finalB = at4.B + tripDisplacement(4, 10, robotB);

// The three common form slots here stand for two coordinates and their signed difference,
// not the signed-area identity used by the entry and retry.
export const velocityAdaptiveTransfer: VelocityAdaptiveAuthoredCase = {
  id: 'transfer-two-robots', title: 'Two robots, one clock',
  prompt: 'At 4 s, robot A is at −3 m and B is at +2 m. East is positive. Find both positions at 10 s, then give A’s offset from B (A’s position minus B’s).',
  graph: graph([{ id: 'A', trip: robotA }, { id: 'B', trip: robotB }], tripDuration(robotA), 2, -4, 4),
  fields: { positive: 'A at 10 s', negative: 'B at 10 s', net: 'A minus B' },
  expected: { positive: finalA, negative: finalB, net: finalA - finalB },
  hint: 'Positions are given at 4 s, not 0 s. Add the signed change from that moment to each robot’s own starting position.',
  solution: 'Only use the trace from 4 to 10 s. A gains +6 m from 4 to 6 s; its +3 m and −3 m triangular contributions after 6 s cancel. From −3 m it reaches +3 m. B contributes −6 m, reaching −4 m. A is +3 − (−4) = 7 m east of B.',
};

export const velocityAdaptiveSupport = {
  positive: 'For the contribution above zero, count every shape above that line. A flat trace can enclose a rectangle even though the acceleration is zero.',
  negative: 'Find where the trace crosses zero. Count every part below zero, whether it comes before or after the crossing. Use a minus sign for that contribution.',
  net: 'Add the two signed contributions. For example, a +5 m change followed by −3 m leaves +2 m, not 8 m. The 8 m would be distance.',
  hint: 'Split the trace at zero and wherever its shape changes. Width is time in seconds, height is velocity in m/s, so each signed contribution is in metres.',
  full: 'Take a different trace. The rectangle above zero gives +1 m and the triangle above zero gives +0.5 m. The triangle below zero gives −2 m, even though its geometric area is 2 m. Net displacement is +1.5 − 2 = −0.5 m; it ends half a metre west.',
} as const;

export const velocityAdaptiveWorkedGraph: GraphFig = {
  ...graph([{ id: '', trip: sample }], tripDuration(sample), 1, -3, 3),
  header: 'Area sizes (before signs)',
  areas: [
    { line: '', from: 0, to: 2, value: 'shown', at: [1, 2] },
    { line: '', from: 2, to: 4, value: 'shown', at: [3, -2.35] },
  ],
};
