import { signed } from '../../../physics/format.ts';
import { position, velocity } from '../../../physics/kinematics.ts';
import { gradient, rate, travelTime } from '../../../physics/motion-lab.ts';
import type { FreshPoint } from '../../../practice/fresh-visual.ts';
import { author } from './fresh-author.ts';

const ask = author('position-slope');
const slope = (a: FreshPoint, b: FreshPoint) => gradient(...a, ...b);
const basement = [[0, -9], [3, -3]] as const;
const basementRate = slope(...basement);
const post = [[0, -4], [2, 0], [4, 4], [6, 0]] as const;
const pause = [[0, 5], [2, 5], [4, -3]] as const, pauseTime = 1;
const whole = [[0, -4], [2, 2], [6, -1]] as const;
const van = [[2, 8], [5, -1]] as const, bikeStart = 18;
const vanRate = slope(...van);

// The labelled line is tangent at 1 s. The whole-record secant and the
// tangent have different gradients, so an endpoint shortcut fails here.
const motion = { s0: 9, u: -6, a: 2 };
const points = [0, 1, 2, 3, 4].map(t => [t, position(t, motion)] as const);
const focus = 1;
const onLine = (t: number): FreshPoint => [t, position(focus, motion) + velocity(focus, motion) * (t - focus)];
const tangent = [onLine(0), onLine(2)] as const;
const instant = slope(...tangent);

export const slopeItems = [
  ask('slope-basement', {
    family: 'rising-below-the-origin', title: 'Below ground', representation: 'word',
    visual: { kind: 'position', points: basement }, mistake: 'negative-position-negative-velocity',
    prompt: 'Up is positive. Find the lift’s signed velocity in m/s.',
    value: basementRate, unit: 'm/s',
    cues: [
      [-basementRate, 'Both marks are below ground. Does the lift move higher or lower?'],
      [basement[1][1], 'That is the final height. Look at how fast the line rises.'],
      [basement[1][1] - basement[0][1], 'That is a change in height. Over how many seconds does it happen?'],
      [0, 'Check whether the two ends of the line are level.'],
    ],
    hint: 'Follow the line from left to right. How much does the height change each second?',
    feedback: 'A lift can be below ground and still be moving up.',
    why: `The height changes by ${signed(basement[1][1], 0)} − (${signed(basement[0][1], 0)}) = +${basement[1][1] - basement[0][1]} m in ${basement[1][0]} s. The slope is ${signed(basementRate, 0)} m/s.`,
  }),
  ask('slope-post', {
    family: 'distinguish-crossing-from-reversal', title: 'At the post', representation: 'reasoning',
    visual: { kind: 'position', points: post, focus: post[1][0] }, mistake: 'origin-means-turn',
    prompt: `A post marks x = 0. What does the cart do at ${post[1][0]} s?`,
    options: [
      ['Crosses towards +x'],
      ['Turns at the post', 'Compare the slope just before and just after the crossing. Does its sign change?'],
      ['Stops and waits', 'A wait would leave the position unchanged for a while. Look for a flat stretch.'],
    ], right: 0,
    hint: 'Read the positions on both sides of the marked time.',
    feedback: 'The cart crosses zero while its position is still increasing.',
    why: `At ${post[1][0]} s the cart passes the post. The slope stays at ${signed(slope(post[0], post[1]), 0)} m/s on both sides. It only turns at ${post[2][0]} s, where the graph starts falling.`,
  }),
  ask('slope-tangent', {
    family: 'supplied-tangent-versus-trip-secant', title: 'One instant', representation: 'word',
    visual: { kind: 'position', points, focus, tangent }, mistake: 'secant-for-an-instant',
    prompt: `The straight line is tangent at ${focus} s. Find the velocity at that instant in m/s.`,
    value: instant, unit: 'm/s',
    cues: [
      [slope(points[0], points[4]), 'That is the average over the full curve. Use two points on the straight line.'],
      [-instant, 'The tangent falls as time increases. Which sign belongs to that slope?'],
      [tangent[1][1] - tangent[0][1], 'That is the vertical change along the tangent. Check its time span.'],
      [0, 'Find where the curve is level. Is that the instant marked here?'],
    ],
    hint: 'Read both ends of the straight line. Divide its vertical change by the time between them.',
    feedback: 'The tangent gives the velocity at the instant where it touches the curve.',
    why: `The tangent drops from ${tangent[0][1]} m to ${tangent[1][1]} m over ${tangent[1][0]} s. Its slope is (${tangent[1][1]} − ${tangent[0][1]}) ÷ ${tangent[1][0]} = ${signed(instant, 0)} m/s. The endpoints of the curve give a different average.`,
  }),

  ask('slope-stop', {
    family: 'flat-before-a-descent', title: 'Lift doors', representation: 'reasoning',
    visual: { kind: 'position', points: pause, focus: pauseTime }, mistake: 'height-as-speed',
    prompt: `Up is positive. What is the lift doing at ${pauseTime} s?`,
    options: [
      [`Rising at ${pause[0][1]} m/s`, 'Read the units on the vertical axis. What is changing each second?'],
      [`Falling at ${Math.abs(slope(pause[1], pause[2]))} m/s`, 'That matches the later slope. Find the marked time first.'],
      [`At rest at ${signed(pause[0][1], 0)} m`],
    ], right: 2,
    hint: 'Check the height just before and after the marked instant.',
    feedback: 'A level position graph means zero velocity at any height.',
    why: `For the first ${pause[1][0]} s the lift stays at ${signed(pause[0][1], 0)} m. The slope is zero during that interval. The downward trip starts later.`,
  }),
  ask('slope-whole', {
    family: 'secant-across-unequal-legs', title: 'The full trace', representation: 'word',
    visual: { kind: 'position', points: whole }, mistake: 'unweighted-leg-velocities',
    prompt: `Find the average velocity over all ${whole[2][0]} s in m/s.`,
    value: slope(whole[0], whole[2]), unit: 'm/s',
    cues: [
      [rate((whole[1][1] - whole[0][1]) + (whole[1][1] - whole[2][1]), whole[2][0]), 'That counts both legs as positive. Where does the trace finish relative to its start?'],
      [(slope(whole[0], whole[1]) + slope(whole[1], whole[2])) / 2, 'The two slopes last for different times. Use the full time interval.'],
      [slope(whole[1], whole[2]), 'That uses the falling section alone. Include the first part too.'],
      [whole[2][1] - whole[0][1], 'That is the change in position. How much time passed?'],
    ],
    hint: 'Imagine a single straight line from the first point to the last.',
    feedback: 'The last point is higher than the first, despite the final descent.',
    why: `The position changes by ${signed(whole[2][1], 0)} − (${signed(whole[0][1], 0)}) = +${whole[2][1] - whole[0][1]} m. The line joining the endpoints has slope ${signed(slope(whole[0], whole[2]), 1)} m/s over ${whole[2][0]} s.`,
  }),
  ask('slope-parallel', {
    family: 'transfer-gradient-to-a-parallel-line', title: 'Parallel tracks', representation: 'word',
    mistake: 'parallel-means-same-position',
    prompt: `Two straight position graphs are parallel. A van goes from ${signed(van[0][1], 0)} m at ${van[0][0]} s to ${signed(van[1][1], 0)} m at ${van[1][0]} s. A bike starts at +${bikeStart} m at 0 s. When does it reach zero?`,
    value: travelTime(bikeStart, -vanRate), unit: 's',
    cues: [
      [van[1][0], 'That is the time of the second van reading. The bike starts at a different position.'],
      [van[1][0] - van[0][0], 'That is the van’s time interval. Use it to find the shared slope.'],
      [-travelTime(bikeStart, -vanRate), 'Both the bike’s change in position and its velocity are negative. Check the time sign.'],
    ],
    hint: 'Parallel lines share a slope. Find it from the two van readings, then start the bike at its own position.',
    feedback: 'The bike shares the van’s velocity, but starts somewhere else.',
    why: `The van’s slope is (${signed(van[1][1], 0)} − ${van[0][1]}) ÷ (${van[1][0]} − ${van[0][0]}) = ${signed(vanRate, 0)} m/s. The bike moves ${-vanRate} m towards zero each second, so it takes ${bikeStart} ÷ ${-vanRate} = ${travelTime(bikeStart, -vanRate)} s.`,
  }),
];
