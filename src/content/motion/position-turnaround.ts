import { tripDuration, tripPosition, tripVelocity, type Trip } from '../../physics/kinematics.ts';
import type { GraphFig, GraphPickScreen, WorkedScreen } from '../types.ts';

// Split the identical-acceleration phases at observable events. The visible curves stay smooth;
// the non-visual description can now report the very same turning point and origin crossing.
const sensor: Trip = { u: -4, phases: [{ dt: 1, a: 2 }, { dt: 1, a: 2 }, { dt: 1, a: 2 }] };
const trolley: Trip = { u: 6, phases: [{ dt: 3, a: -2 }, { dt: 3, a: -2 }, { dt: 1, a: -2 }] };
const copyTheTilt: Trip = { u: -1, phases: [{ dt: 3, a: 0 }, { dt: 3, a: 0 }, { dt: 1, a: 0 }] };
// The tempting trace also turns at 3 s, but then brakes to rest at the post and
// turns again. Its slope stays continuous: the error is the physics, not a sharp corner.
const turnAgainAtPost: Trip = { u: trolley.u, phases: [
  trolley.phases[0], { dt: 1.5, a: -4 }, { dt: 1.5, a: 4 }, { dt: 1, a: 4 },
] };

function plot(trip: Trip, y: GraphFig['y'], header: string, yMin: number, yMax: number, yTick: number): GraphFig {
  return { kind: 'graph', colors: 'motion-lab', header, y, lines: [{ id: '', trip }],
    tMax: tripDuration(trip), tTick: 1, yMin, yMax, yTick };
}

export const westboundReader: WorkedScreen = {
  id: 'westbound-reader', kind: 'worked', title: 'The line rises. Which way is the cart moving?',
  fig: plot(sensor, 'v', 'Cart velocity • east is positive', -4, 4, 2),
  steps: [
    { text: 'At 1 s the velocity line is rising, but it is still below zero.', math: 'v = −' + Math.abs(tripVelocity(1, sensor)) + ' m/s' },
    { text: 'The cart is moving west. Its position graph still slopes down, just less steeply.' },
    { text: 'At 2 s the velocity reaches zero. The position graph is level for that instant.' },
  ],
  last: { prompt: 'What does the position graph do just after 2 s?', options: [
    { id: 'rises', label: 'It rises: the cart now moves east.', correct: true },
    { id: 'flat', label: 'It stays flat: the cart has stopped.' },
    { id: 'falls', label: 'It falls: the cart keeps moving west.' },
  ] },
};

const positionOption = (trip: Trip) => plot(trip, 's', 'At 0 s: trolley at post, +' + trolley.u + ' m/s', -8, 12, 4);
const turn = 3;
const passPost = 6;
export const turnOrCross: GraphPickScreen = {
  id: 'turn-or-cross', kind: 'graphPick',
  prompt: 'Which position graph fits? Velocity falls steadily for all ' + tripDuration(trolley) + ' s and is zero at ' + turn + ' s.',
  graphs: [
    { id: 'A', fig: positionOption(copyTheTilt), mistake: 'K-SLOPE-HEIGHT',
      hint: 'This trace heads below the starting position straight away. What does the positive starting velocity tell you?' },
    { id: 'B', fig: positionOption(trolley), correct: true },
    { id: 'C', fig: positionOption(turnAgainAtPost), mistake: 'K-SLOPE-HEIGHT',
      hint: 'Look just after 6 s. To reverse at the post, the trolley’s velocity would have to change sign a second time.' },
  ],
  why: 'It turns at ' + turn + ' s when velocity changes sign, not at ' + passPost + ' s when it passes the post. At the turn its position is +' + tripPosition(turn, trolley) + ' m. At the post its velocity is −' + Math.abs(tripVelocity(passPost, trolley)) + ' m/s, so its position keeps falling.',
};
