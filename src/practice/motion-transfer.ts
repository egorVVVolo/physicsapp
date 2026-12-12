import type { ResponseScreen } from '../content/types.ts';
import { number } from '../content/motion/author.ts';
import { twoStageBrakingQuestion } from '../content/motion/two-stage-braking.ts';
import { tripDisplacement, type Trip } from '../physics/kinematics.ts';
import { gradient, rate } from '../physics/motion-lab.ts';
import type { Outcome } from '../session/logic.ts';

const signedTrip: Trip = { u: 3, phases: [{ dt: 2, a: -1.5 }, { dt: 2, a: -1 }] };

// One-off practice, separate from the spaced review bank and the original lesson grade.
type Transfer = { id: string; lessonId: string; sources: Readonly<Record<string, readonly string[]>>; screen: ResponseScreen };
const variants: readonly Transfer[] = [
  {
    id: 'elapsed',
    lessonId: 'average-speed',
    sources: { 'average-speed': ['inspection-window'], 'motion-workout': ['inspection'] },
    screen: number('fresh-elapsed',
      'A delivery rover travels 24 m in 6 s, waits 4 s, then travels 12 m in 2 s. Find its average speed for the whole trip in m/s.',
      rate(36, 12), 'm/s', 'The rover covers 36 m. The trip lasts 6 + 4 + 2 = 12 s, so its average speed is 3 m/s. The stop adds time, not distance.',
      'Include the wait in the total time.'),
  },
  {
    id: 'signed-area',
    lessonId: 'velocity-graph',
    sources: { 'velocity-graph': ['greenhouse-cart.displacement'], 'motion-workout': ['encoder'] },
    screen: {
      ...number('fresh-signed-area',
        'The graph shows a shuttle’s signed velocity. East is positive. Find its signed displacement from 0 to 4 s in metres.',
        tripDisplacement(0, 4, signedTrip), 'm',
        'The first triangle contributes +½ × 2 × 3 = +3 m. The next triangle is below zero and contributes −½ × 2 × 2 = −2 m. The net displacement is +1 m.',
        'Area below zero is negative for displacement.'),
      fig: {
        kind: 'graph', colors: 'motion-lab', header: '', y: 'v', lines: [{ id: '', trip: signedTrip }],
        tMax: 4, tTick: 1, yMin: -2, yMax: 3, yTick: 1,
      },
    },
  },
  {
    id: 'fit-with-offset',
    lessonId: 'measuring-g',
    sources: { 'measuring-g': ['fit'], 'motion-workout': ['drop-data', 'cp1-raw-g'] },
    screen: {
      ...number('fresh-fit-with-offset',
        'A ball is released from rest. The fitted line on a plot of measured drop height against time squared passes through (0.10 s², 0.80 m) and (0.30 s², 1.65 m), not through the origin. What value of g does this fit give? Give your answer in m/s².',
        2 * gradient(.10, .80, .30, 1.65), 'm/s²',
        'The height rises by 1.65 − 0.80 = 0.85 m over 0.30 − 0.10 = 0.20 s². The gradient is 4.25 m/s². In h = ½gt² the gradient represents g/2, so this fit gives g = 8.5 m/s². This is the experiment’s estimate, not the accepted value on Earth.',
        'Use the change between the two fitted points, not the coordinates of just one.', .05),
      missCues: [
        { value: 9.8, cue: 'That is close to the familiar value on Earth. This question asks what the actual fit gives.' },
        { value: gradient(.10, .80, .30, 1.65), cue: 'That is the gradient. Which part of the free-fall equation makes it half of g?' },
        { value: 2 * 1.65 / .30, cue: 'That uses the height and time squared from one point. The line has an offset, so take differences between two points.' },
        { value: 2 * .80 / .10, cue: 'That uses the height and time squared from one point. The line has an offset, so take differences between two points.' },
      ],
    },
  },
  {
    id: 'horizontal-speed',
    lessonId: 'one-clock',
    sources: { 'one-clock': ['tray-transfer'], 'motion-workout': ['runway-clearance'] },
    screen: number('fresh-horizontal-speed',
      'A ball rolls horizontally off a 1.25 m high table. It first touches the floor 2.50 m from the point directly below the edge. Find its launch speed in m/s. Use g = 10 m/s² and ignore air resistance.',
      rate(2.5, Math.sqrt(2 * 1.25 / 10)), 'm/s',
      'It drops 1.25 m, so 1.25 = ½ × 10 × t². Take the positive time: 0.50 s. In that time it moves 2.50 m sideways at constant speed, so the launch speed is 5.0 m/s.',
      'The vertical motion tells you the time; the horizontal motion then tells you the speed.', .05),
  },
  {
    id: 'initial-gap',
    lessonId: 'motion-workout',
    sources: { 'motion-workout': ['same-speed-or-place'] },
    screen: {
      ...number('fresh-initial-gap',
        'Cart A passes a mark at a steady 3 m/s. At that instant, cart B is 16 m behind, moving in the same direction at 1 m/s. B then accelerates at a constant 1 m/s² until it draws level. How many seconds after A passes the mark do the carts draw level?',
        8, 's',
        'After t seconds, A has travelled 3t metres and B has travelled t + ½t² metres. B must gain 16 m, so ½t² − 2t = 16. The roots are 8 and −4 seconds; only 8 s is after the start. At 2 s the speeds match, but B is still 18 m behind.',
        'B needs to travel 16 m more than A, not the same distance. Write each distance from its own starting point.'),
      missCues: [
        { value: 2, cue: 'The speeds are equal then, but B still has a gap to close.' },
        { value: 4, cue: 'B has travelled the same distance as A then, not 16 m more.' },
      ],
    },
  },
  {
    id: 'axis-and-wait',
    lessonId: 'distance-direction',
    sources: { 'distance-direction': ['yard-distance', 'yard-velocity'] },
    screen: {
      ...number('fresh-axis-and-wait',
        'A dock robot starts 4 m east of a post. It goes straight to a marker 5 m west of the post in 3 s, waits 2 s, then goes straight back to its finish 2 m west of the post in 4 s. Taking west as positive, find its average velocity in m/s to two decimal places.',
        rate(6, 9), 'm/s',
        'On the west-positive axis, the start is −4 m and the finish is +2 m. The displacement is +6 m. The entire trip takes 3 + 2 + 4 = 9 s, so the average velocity is +0.67 m/s (west). The robot travelled 12 m, but that is not its displacement.',
        'Mark just the start and finish on your west-positive axis before looking at the time.', .006),
      missCues: [
        { value: rate(-6, 9), cue: 'The result should point west. Which sign represents west on the requested axis?' },
        { value: rate(12, 9), cue: 'That uses the length of the route. An average velocity uses the change in position instead.' },
        { value: rate(6, 7), cue: 'It did not move while it waited, but that time is part of the trip.' },
      ],
    },
  },
  {
    id: 'two-stage-braking',
    lessonId: 'constant-acceleration',
    sources: { 'constant-acceleration': ['without-time', 'gate', 'assume'] },
    screen: twoStageBrakingQuestion,
  },
];

export const transferModes = variants.map(({ id }) => 'transfer-' + id);

export function transferForRun(lessonId: string, outcomes: Readonly<Record<string, Outcome>>) {
  for (const outcome of ['revealed', 'assisted'] as const) {
    const variant = variants.find(({ sources }) => sources[lessonId]
      ?.some(id => outcomes[id] === outcome));
    if (variant) return variant;
  }
}

// A saved retry qualifies only when the new item checks the same skill with a distinguishably different answer.
const retrySources = new Set([
  'motion-workout/inspection', 'motion-workout/encoder', 'motion-workout/runway-clearance',
  'constant-acceleration/without-time', 'constant-acceleration/gate',
  'measuring-g/fit', 'motion-workout/drop-data', 'motion-workout/cp1-raw-g',
]);

export function transferModeForRetry(lessonId: string, screenId: string, outcome?: Outcome) {
  if (outcome !== 'independent' || !retrySources.has(`${lessonId}/${screenId}`)) return;
  const variant = variants.find(({ sources }) => sources[lessonId]?.includes(screenId));
  return variant ? 'transfer-' + variant.id : undefined;
}

export function motionTransfer(mode: string) {
  const match = variants.find(({ id }) => 'transfer-' + id === mode);
  return match && { key: 'transfer/' + match.id, lessonId: match.lessonId, screen: match.screen };
}
