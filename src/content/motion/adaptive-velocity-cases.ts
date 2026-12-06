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
  result: string;
  workings: readonly { title: string; line: string }[];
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
  id: 'entry-rail', title: 'Find the displacement',
  prompt: 'A rail robot moves along a track. East is positive. Find both signed contributions and the net displacement for the whole trace.',
  graph: graph([{ id: '', trip: entry }], tripDuration(entry), 1, -4, 4),
  fields: signedFields,
  expected: { positive: tripDisplacement(3, 5, entry), negative: tripDisplacement(0, 3, entry), net: tripDisplacement(0, 5, entry) },
  hint: 'Use only one side of the zero line at a time. Include the flat part as a rectangle.',
  result: 'The robot ends 4 m west of its start.',
  workings: [
    { title: 'Below zero', line: 'The rectangle from 0 to 1 s gives −4 m. The triangle from 1 to 3 s gives another −4 m.' },
    { title: 'Above zero', line: 'The triangle from 3 to 5 s gives +4 m.' },
    { title: 'Net displacement', line: '+4 + (−8) = −4 m.' },
  ],
};

export const velocityAdaptiveRetry: VelocityAdaptiveAuthoredCase = {
  id: 'retry-shuttle', title: 'Try a new trace',
  prompt: 'A shuttle moves along a workshop track. East is positive. Find both signed contributions and the net displacement for the whole trace.',
  graph: graph([{ id: '', trip: retry }], tripDuration(retry), 1, -4, 4),
  fields: signedFields,
  expected: { positive: tripDisplacement(0, 3, retry), negative: tripDisplacement(3, 5, retry), net: tripDisplacement(0, 5, retry) },
  hint: 'Locate the zero crossing. Keep the rectangle and the triangle on the same side of zero together.',
  result: 'The shuttle ends 1 m east of its start.',
  workings: [
    { title: 'Above zero', line: 'The rectangle from 0 to 2 s gives +4 m. The triangle from 2 to 3 s gives +1 m.' },
    { title: 'Below zero', line: 'The triangle from 3 to 5 s contributes −4 m.' },
    { title: 'Net displacement', line: '+5 + (−4) = +1 m.' },
  ],
};

const at4 = { A: -3, B: 2 };
const finalA = at4.A + tripDisplacement(4, 10, robotA);
const finalB = at4.B + tripDisplacement(4, 10, robotB);

// The three common form slots here stand for two coordinates and their signed difference,
// not the signed-area identity used by the entry and retry.
export const velocityAdaptiveTransfer: VelocityAdaptiveAuthoredCase = {
  id: 'transfer-two-robots', title: 'Two robots, one clock',
  prompt: 'At 4 s: A is at −3 m and B at +2 m. East is positive. At 10 s, find both positions and A’s position minus B’s.',
  graph: graph([{ id: 'A', trip: robotA }, { id: 'B', trip: robotB }], tripDuration(robotA), 2, -4, 4),
  fields: { positive: 'A at 10 s', negative: 'B at 10 s', net: 'A minus B' },
  expected: { positive: finalA, negative: finalB, net: finalA - finalB },
  hint: 'Positions are given at 4 s, not 0 s. Add the signed change from that moment to each robot’s own starting position.',
  result: 'At 10 s, A is 7 m east of B.',
  workings: [
    { title: 'Position of A', line: 'Use only 4 to 10 s. A gains +6 m from 4 to 6 s. The two triangles after 6 s cancel, so A goes from −3 m to +3 m.' },
    { title: 'Position of B', line: 'From 4 to 10 s, B moves −6 m. Its position goes from +2 m to −4 m.' },
    { title: 'A relative to B', line: '+3 − (−4) = +7 m.' },
  ],
};

export const velocityAdaptiveSupport = {
  positive: 'Include any rectangle above zero. A flat trace still means motion if its velocity is not zero.',
  negative: 'Count every part below zero with a minus sign, before or after a crossing.',
  net: 'Add the signed changes. +5 m and −3 m give +2 m displacement, not 8 m.',
  hint: 'Split the trace where it crosses zero or changes shape. Seconds times metres per second gives metres.',
} as const;

export const velocityAdaptiveWorkedSteps = [
  { title: 'Above zero', line: 'Add the rectangle (+1 m) and the triangle (+0.5 m): +1.5 m.' },
  { title: 'Below zero', line: 'This triangle has an area of 2 m, so its signed contribution is −2 m.' },
  { title: 'Net displacement', line: '+1.5 − 2 = −0.5 m. It ends half a metre west.' },
] as const;

export const velocityAdaptiveWorkedGraph: GraphFig = {
  ...graph([{ id: '', trip: sample }], tripDuration(sample), 1, -3, 3),
  header: 'Area sizes (before signs)',
  areas: [
    { line: '', from: 0, to: 2, value: 'shown', at: [1, 2] },
    { line: '', from: 2, to: 4, value: 'shown', at: [3, -2.35] },
  ],
};
