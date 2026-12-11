import type { ResponseScreen } from '../content/types.ts';
import { number } from '../content/motion/author.ts';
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
    screen: number('fresh-fit-with-offset',
      'A drop-height versus time-squared best-fit line passes through (0.10 s², 0.57 m) and (0.30 s², 1.55 m). The line does not pass through zero. Estimate g from its gradient in m/s².',
      2 * gradient(.10, .57, .30, 1.55), 'm/s²',
      'Use differences, not height divided by time squared at one point: (1.55 − 0.57) ÷ (0.30 − 0.10) = 4.9 m/s². The intercept does not change the slope. Double the slope to estimate g = 9.8 m/s².',
      'Find rise over run between the two supplied points.', .05),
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
const retrySources = new Set(['motion-workout/inspection', 'motion-workout/encoder', 'motion-workout/runway-clearance']);

export function transferModeForRetry(lessonId: string, screenId: string, outcome?: Outcome) {
  if (outcome !== 'independent' || !retrySources.has(`${lessonId}/${screenId}`)) return;
  const variant = variants.find(({ sources }) => sources[lessonId]?.includes(screenId));
  return variant ? 'transfer-' + variant.id : undefined;
}

export function motionTransfer(mode: string) {
  const match = variants.find(({ id }) => 'transfer-' + id === mode);
  return match && { key: 'transfer/' + match.id, lessonId: match.lessonId, screen: match.screen };
}
