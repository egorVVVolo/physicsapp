import { strobeTrip } from '../../physics/motion-evidence.ts';
import { fixed, signed } from '../../physics/format.ts';
import { tripAcceleration, tripDisplacement, tripDistance, tripDuration, tripVelocity, type Trip } from '../../physics/kinematics.ts';
import type { ExamCardScreen, GraphFig, GraphPickScreen, Lesson } from '../types.ts';
import { choice } from './author.ts';

const metres = (value: number) => `${fixed(value, 0)}\u00a0m`;
const accelerationLabel = (value: number) => `${signed(value, 0)}\u00a0m/s²`;

function trace(trip: Trip, header = ''): GraphFig {
  return {
    kind: 'graph', colors: 'motion-lab', header, y: 'v',
    lines: [{ id: '', trip }], tMax: tripDuration(trip), tTick: 2, yMin: -6, yMax: 4, yTick: 2,
  };
}

const hoist: GraphPickScreen = {
  id: 'hoist-velocity-trace', kind: 'graphPick',
  prompt: 'A hoist lifts a load. It slows steadily to rest, then immediately moves down and speeds up. Which trace matches? Upwards is positive.',
  graphs: [
    { id: 'A', fig: trace({ u: 4, phases: [{ dt: 2, a: 0 }, { dt: 2, a: -4 }] }), hint: 'The first segment is flat. The load should slow as soon as the trace starts.' },
    { id: 'B', fig: trace({ u: 4, phases: [{ dt: 2, a: -2 }, { dt: 2, a: 2 }] }), hint: 'The velocity stays positive either side of the stop. This would take the load back up.' },
    { id: 'C', fig: trace({ u: 4, phases: [{ dt: 4, a: -2 }] }), correct: true },
  ],
  why: 'The positive velocity falls to zero. Then the velocity becomes negative and its magnitude grows.',
};

const carriage = strobeTrip;
const carriageDuration = tripDuration(carriage);
const carriageStartVelocity = tripVelocity(0, carriage);
const carriageEndVelocity = tripVelocity(carriageDuration, carriage);
const carriageAcceleration = tripAcceleration(carriageDuration / 2, carriage);
const speedLabel = (acceleration: number, change: 'slows down' | 'speeds up') => `${accelerationLabel(acceleration)}; ${change}`;
const findGradient = {
  ...choice('carriage-acceleration', 'What is the acceleration, and how does the carriage’s speed change?',
    speedLabel(carriageAcceleration, 'slows down'), [
      [speedLabel(-carriageAcceleration, 'slows down'), 'The graph rises, even though it stays below zero. What sign does that give the gradient?', 'K-ACC-DIR'],
      [speedLabel(carriageStartVelocity, 'slows down'), 'The starting height is a velocity. Read the gradient to get the acceleration.', 'K-SLOPE-HEIGHT'],
      [speedLabel(carriageAcceleration, 'speeds up'), 'Compare the magnitudes of the first and last velocities, rather than their signed values.', 'K-SPEED-VEL'],
    ], `The graph rises by ${signed(carriageEndVelocity - carriageStartVelocity, 0)} m/s in ${carriageDuration} s, so the gradient is ${accelerationLabel(carriageAcceleration)}. The speed falls from ${Math.abs(carriageStartVelocity)} to ${Math.abs(carriageEndVelocity)} m/s.`),
  fig: trace(carriage, 'Carriage test'),
  checkedEvidence: 'carriage-strobe' as const,
};

const greenhouse: Trip = { u: 2, phases: [{ dt: 2, a: 0 }, { dt: 6, a: -1 }, { dt: 2, a: 0 }] };
const crossing = 4;
const displacementEnd = 8;
const distanceEnd = tripDuration(greenhouse);
const east = tripDistance(0, crossing, greenhouse);
const west = tripDistance(crossing, displacementEnd, greenhouse);
const firstRectangle = tripDistance(0, 2, greenhouse);
const lastRectangle = tripDistance(displacementEnd, distanceEnd, greenhouse);
const displacement = tripDisplacement(0, displacementEnd, greenhouse);
const distance = tripDistance(0, distanceEnd, greenhouse);
const gradient = tripAcceleration(5, greenhouse);

const exam: ExamCardScreen = {
  id: 'greenhouse-cart', kind: 'examCard',
  context: 'A greenhouse cart runs on a straight rail. East is positive.',
  fig: trace(greenhouse, 'Greenhouse cart'),
  parts: [
    {
      id: 'gradient', kind: 'choice', command: 'Determine', text: 'the acceleration from 2 s to 8 s.', marks: 1,
      options: [
        { id: 'gradient', label: accelerationLabel(gradient), correct: true },
        { id: 'positive-gradient', label: accelerationLabel(-gradient), mistake: 'K-SIGN-CONV' },
        { id: 'velocity-change', label: accelerationLabel(tripVelocity(8, greenhouse) - tripVelocity(2, greenhouse)) },
      ],
      why: `The velocity falls from +2 m/s to −4 m/s over 6 s. The gradient is ${accelerationLabel(gradient)}.`,
    },
    {
      id: 'displacement', kind: 'build', command: 'Determine',
      text: `the two area magnitudes for the first ${displacementEnd} s. Place them in the displacement expression. One mark per area.`, marks: 2,
      build: {
        equation: 'Δx = {east} − {west}',
        boxes: { east: 'east-area', west: 'west-area' },
        chips: [
          { id: 'east-area', label: metres(east) },
          { id: 'west-area', label: metres(west) },
          { id: 'rectangle-only', label: metres(firstRectangle), hint: 'Include the eastward triangle between 2 s and 4 s.' },
          { id: 'negative-sign', label: metres(-west), hint: 'Use the westward distance in the second box. The minus sign is already in the equation.', mistake: 'K-AREA-SIGN' },
        ],
        result: { symbol: 'Δx', value: displacement, unit: 'm', sf: 1 },
      },
      why: `The cart goes ${metres(east)} east from 0 to ${crossing} s and ${metres(west)} west from ${crossing} to ${displacementEnd} s. The westward area is below zero, so subtract its magnitude: ${metres(east)} − ${metres(west)} = ${metres(displacement)}.`,
    },
    {
      id: 'distance', kind: 'choice', command: 'Calculate', text: `the total distance travelled from 0 s to ${distanceEnd} s.`, marks: 1,
      options: [
        { id: 'total', label: metres(distance), correct: true },
        { id: 'net-magnitude', label: metres(Math.abs(tripDisplacement(0, distanceEnd, greenhouse))), mistake: 'K-DIST-DISP' },
        { id: 'ends-early', label: metres(tripDistance(0, displacementEnd, greenhouse)), mistake: 'K-POINT-INTERVAL' },
      ],
      why: `The last 2 s add another ${metres(lastRectangle)} west. Total distance is ${east} + ${west} + ${lastRectangle} = ${metres(distance)}.`,
    },
  ],
};

export const velocityAssessment: Lesson['skillCheck'] = [hoist, findGradient, exam];
