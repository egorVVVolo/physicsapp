import { lineDisplacement } from '../../../physics/displacement.ts';
import { signed } from '../../../physics/format.ts';
import { rate } from '../../../physics/motion-lab.ts';
import { sizeAtRightAngles } from '../../../physics/vectors.ts';
import { author } from './fresh-author.ts';

const ask = author('displacement');

// Positions already use the signed scale shown to the learner. A left-positive
// diagram reverses the drawing, not the signs a second time.
function route(start: number, turn: number, finish: number, positive: 'left' | 'right' = 'right') {
  const outward = Math.abs(turn - start), back = Math.abs(finish - turn);
  return {
    visual: { kind: 'route', positions: [start, turn, finish], positive } as const,
    start, turn, finish, outward, back, distance: outward + back, delta: lineDisplacement(start, finish),
  };
}

const home = route(2, 8, 2);
const left = route(6, -3, 2, 'left');
const drone = { east: 7, westRate: 0.5, time: 12 };
const westOfStart = drone.westRate * drone.time;
const shifted = route(-3, 6, 1);
const newStart = shifted.start - shifted.turn, newFinish = shifted.finish - shifted.turn;
const trip = route(-5, 4, 1), duration = 6;
const speed = rate(trip.distance, duration), velocity = rate(trip.delta, duration);
const corner = { north: 6, east: 8, time: 5 };
const diagonal = sizeAtRightAngles(corner.north, corner.east);

export const routeItems = [
  ask('route-home', {
    family: 'round-trip-away-from-origin', title: 'Shuttle log', representation: 'reasoning', visual: home.visual,
    mistake: 'endpoint-as-displacement',
    prompt: 'What displacement should the shuttle log after both legs?',
    options: [
      [home.finish + ' m', 'That is its final position. Where did the trip begin?'],
      [home.delta + ' m'],
      [home.distance + ' m', 'That is the distance travelled. Compare the start and finish marks.'],
    ], right: 1,
    hint: 'Imagine drawing one arrow from the start to the finish.',
    feedback: 'The shuttle returns to the same mark, even though it moved.',
    why: `It travels ${home.outward} m out and ${home.back} m back. It starts and finishes at ${home.start} m, so its displacement is ${home.finish} − ${home.start} = ${home.delta} m.`,
  }),
  ask('route-left', {
    family: 'reversed-scale-endpoints', title: 'Left is positive', representation: 'word', visual: left.visual,
    mistake: 'double-axis-reversal',
    prompt: 'Left is positive. Find the signed displacement in metres.',
    value: left.delta, unit: 'm',
    cues: [
      [-left.delta, 'The finish lies to the right of the start. Which sign means right here?'],
      [left.distance, 'Both legs count towards distance. Which two marks set the displacement?'],
      [left.turn, 'That is the turn. Continue to the end of the second leg.'],
      [left.finish, 'That is the final reading. The trip starts away from zero.'],
    ],
    hint: 'The marks already use the left-positive scale. Subtract the starting reading from the final one.',
    feedback: 'On this scale, moving right makes the coordinate smaller.',
    why: `The finish is ${Math.abs(left.delta)} m to the right of the start. On the given scale, finish − start = ${left.finish} − ${left.start} = ${signed(left.delta, 0)} m.`,
  }),
  ask('route-leg', {
    family: 'recover-leg-from-average-velocity', title: 'Missing flight log', representation: 'word',
    mistake: 'return-leg-as-net-change',
    prompt: `A drone flies ${drone.east} m east, then west. Its average velocity over ${drone.time} s is ${drone.westRate} m/s west. How far does it fly west?`,
    value: drone.east + westOfStart, unit: 'm',
    cues: [
      [westOfStart, 'That puts the finish relative to the start. Where did the westward leg begin?'],
      [drone.east - westOfStart, 'That short a return would leave the drone east of the start.'],
      [drone.east, 'That gets the drone back to the start. Its average velocity points west.'],
    ],
    hint: 'Use average velocity and time to locate the finish. Measure back from the turn.',
    feedback: 'The drone passes its starting point on the way west.',
    why: `It finishes ${drone.westRate} × ${drone.time} = ${westOfStart} m west of the start. Flying west, it covers ${drone.east} m to the start and another ${westOfStart} m beyond it: ${drone.east + westOfStart} m.`,
  }),

  ask('route-origin', {
    family: 'translate-the-coordinate-origin', title: 'Move the zero', representation: 'word', visual: { ...shifted.visual, originAtTurn: true },
    mistake: 'origin-changes-displacement',
    prompt: 'Move zero to the turning point. Keep right positive. What is the new displacement in metres?',
    value: lineDisplacement(newStart, newFinish), unit: 'm',
    cues: [
      [-shifted.delta, 'The starting mark is still left of the finish. Which way is positive?'],
      [newFinish, 'That is the new finish coordinate. The start coordinate changes too.'],
      [shifted.finish, 'That is the old finish coordinate. How far apart are the start and finish?'],
      [shifted.distance, 'Moving zero changes the labels on the track, not the length of either leg.'],
    ],
    hint: 'Subtract the turning coordinate from both the start and the finish.',
    feedback: 'Shifting zero changes both readings by the same amount.',
    why: `The new start is ${signed(newStart, 0)} m and the new finish is ${signed(newFinish, 0)} m. The displacement is still ${signed(newFinish, 0)} − (${signed(newStart, 0)}) = ${signed(shifted.delta, 0)} m.`,
  }),
  ask('route-pair', {
    family: 'compare-path-and-net-rates', title: 'Two readouts', representation: 'reasoning', visual: trip.visual,
    mistake: 'same-numerator-for-both-rates',
    prompt: `The trip takes ${duration} s. Pick the average speed, then the average velocity.`,
    options: [
      [`${velocity} m/s, ${signed(velocity, 0)} m/s`, 'For speed, include the ground covered on the way back.'],
      [`${speed} m/s, ${signed(-velocity, 0)} m/s`, 'The last leg points left. Is the finish left of the start?'],
      [`${speed} m/s, ${signed(velocity, 0)} m/s`],
    ], right: 2,
    hint: 'For speed add the leg lengths. For velocity compare the start and finish.',
    feedback: 'The return adds to distance but reduces displacement.',
    why: `Speed: (${trip.outward} + ${trip.back}) ÷ ${duration} = ${speed} m/s. The finish is ${trip.delta} m right of the start, so average velocity is ${signed(trip.delta, 0)} ÷ ${duration} = ${signed(velocity, 0)} m/s.`,
  }),
  ask('route-corner', {
    family: 'velocity-magnitude-around-corner', title: 'Around a corner', representation: 'word',
    mistake: 'path-length-in-vector-average',
    prompt: `A skater goes ${corner.north} m north then ${corner.east} m east in ${corner.time} s altogether. Find the magnitude of her average velocity in m/s.`,
    value: rate(diagonal, corner.time), unit: 'm/s',
    cues: [
      [rate(corner.north + corner.east, corner.time), 'That gives average speed along the path. Try a straight line between the endpoints.'],
      [rate(corner.east, corner.time), 'That uses the eastward part only. Include the northward change too.'],
      [diagonal, 'That is a length. How long did it take to get there?'],
    ],
    hint: 'Sketch the two legs at right angles. Find the diagonal using Pythagoras.',
    feedback: 'Average velocity points straight from the start to the finish.',
    why: `The displacement has length √(${corner.north}² + ${corner.east}²) = ${diagonal} m. Divide by the full time: ${diagonal} ÷ ${corner.time} = ${rate(diagonal, corner.time)} m/s.`,
  }),
];
