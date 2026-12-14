import { frameInterval, frameSample, trainExample } from '../../physics/relative-motion.ts';
import { buildVectorRoute, routeExample, vectorFromAngle } from '../../physics/vector-lesson.ts';
import { shelfExperiment } from '../../physics/projectile-lesson.ts';
import { fraction, variable, type MathExpression } from '../../lesson/math.ts';

/** These are two views of ONE worked example, not new questions or saved checkpoints. */
export type ReadingFigure = 'platform' | 'carriage' | 'legs' | 'resultant' | 'fall' | 'range';
export type ReadingPage = {
  title: string; figure: ReadingFigure; description: string; body: string;
  formula?: { label?: string; expression: MathExpression; spoken: string };
};
export type ReadingPair = readonly [ReadingPage, ReadingPage];
export const readingInterval = 1;
const moving = frameSample(readingInterval, 'platform').train.velocity;
const passenger = frameInterval('platform', readingInterval).passenger.change;
const carriage = frameInterval('carriage', readingInterval);
const platform = frameInterval('platform', readingInterval);
const shelf = shelfExperiment, seconds = shelf.landingTime.toFixed(2), range = shelf.range.toFixed(1);
const magnitude = routeExample.magnitude.toFixed(1), heading = Math.round(routeExample.headingDegrees!);
const signed = (n: number) => n > 0 ? '+' + n : String(n).replace('-', '−');

const cameras: ReadingPair = [
  { title: 'Platform camera', figure: 'platform',
    description: `Two frames, one second apart. The passenger moves from ${platform.passenger.start} m to ${platform.passenger.end} m on the platform ruler. The train moves ${moving} m east.`,
    body: `In 1 s the train goes ${moving} m east. You walk ${Math.abs(carriage.passenger.change)} m west on board. From the platform you move ${moving} − ${Math.abs(carriage.passenger.change)} = ${passenger} m east.` },
  { title: 'Carriage camera', figure: 'carriage',
    description: `Same instant, same eastward axis. On the carriage ruler the passenger moves from ${carriage.passenger.start} to ${carriage.passenger.end} m, and the platform lamp from ${carriage.lamp.start} to ${carriage.lamp.end} m.`,
    body: `Subtract the train’s displacement. Lamp: 0 − ${moving} = ${signed(carriage.lamp.change)} m in 1 s.`,
    formula: { label: 'Passenger displacement', expression: [['+' + passenger, '−', String(moving), '=', signed(carriage.passenger.change) + ' m']],
      spoken: `Passenger displacement relative to the train: plus ${passenger} metres minus ${moving} metres equals minus ${Math.abs(carriage.passenger.change)} metre.` } },
];

const route: ReadingPair = [
  { title: 'Draw the two legs', figure: 'legs',
    description: 'First arrow points 4 m east. From its tip a 3 m arrow points 60 degrees north of east. One grid square represents one metre in either direction.',
    body: 'Use 1 cm for 1 m on both axes. Draw 4 cm east. At its tip, draw 3 cm at 60° north of east.' },
  { title: 'Join start to finish', figure: 'resultant',
    description: `The direct arrow starts at the original tail and ends at the final tip, on a one-metre grid. The heading arc is now at the original tail: ${heading} degrees north of east.`,
    body: `The ${magnitude} cm arrow gives ${magnitude} m in a straight line. Turn anticlockwise from east: north is 90° and west is 180°.` },
];

const sharedTime: ReadingPair = [
  { title: 'Find the fall time', figure: 'fall',
    description: `Side view. Two balls leave the same height with zero vertical velocity. Paired dots show equal heights at equal times. Each falls ${shelf.height} m in ${seconds} s.`,
    body: `Both start with zero vertical velocity. Without drag, each falls h = ½gt². Use g = ${shelf.g} m/s² and take the positive time.`,
    formula: { expression: [[variable('t', undefined, '2'), '=', fraction(['2', variable('h')], [variable('g')])], ['→', variable('t'), '=', seconds + ' s']],
      spoken: `Time squared equals twice the drop divided by g. The positive time is ${seconds} seconds.` } },
  { title: 'Same flight time', figure: 'range',
    description: `The vertical drop stays the same. In the same ${seconds} s, the rolled ball travels ${range} m horizontally; the dropped ball travels no horizontal distance.`,
    body: `Equal gaps every ${(shelf.landingTime / 4).toFixed(2)} s mean steady horizontal speed. What if you halve it?`,
    formula: { expression: [[variable('x'), '=', variable('u', 'x'), variable('t')], ['=', String(shelf.horizontalSpeed), '×', seconds], ['=', range + ' m']],
      spoken: `Horizontal range equals initial horizontal velocity times the shared time: ${shelf.horizontalSpeed} times ${seconds}, or ${range} metres.` } },
];

// Each optional replay changes one input. These pages never enter the lesson
// sequence or the assessment bank. The diagrams and readouts share the models.
export const standingPassenger = { ...trainExample, passengerRelativeVelocity: 0 };
const still = frameInterval('carriage', readingInterval, standingPassenger);
const carried = frameInterval('platform', readingInterval, standingPassenger).passenger.change;
export const northRoute = buildVectorRoute(routeExample.first, vectorFromAngle(3, 90));
export const halfSpeedShelf = {
  ...shelf,
  horizontalSpeed: shelf.horizontalSpeed / 2,
  range: (shelf.horizontalSpeed / 2) * shelf.landingTime,
};
const shortRange = halfSpeedShelf.range.toFixed(1);
const alternatives: Partial<Record<ReadingFigure, { label: string; page: ReadingPage }>> = {
  carriage: {
    label: 'Stand still',
    page: {
      title: 'Standing on board', figure: 'carriage',
      description: `Your dots overlap at ${still.passenger.start} m on the carriage ruler. The lamp moves from ${still.lamp.start} to ${still.lamp.end} m, just as before.`,
      body: `The train carries you ${carried} m east in 1 s. You stay put in the carriage, but the lamp still moves west.`,
      formula: { label: 'Passenger displacement', expression: [[signed(carried), '−', String(moving), '=', signed(still.passenger.change) + ' m']],
        spoken: `Passenger displacement relative to the train: plus ${carried} metres minus ${moving} metres equals zero metres.` },
    },
  },
  resultant: {
    label: 'Turn north',
    page: {
      title: 'A right angle', figure: 'resultant',
      description: `From the same start, walk 4 m east and 3 m due north. The direct arrow now measures ${northRoute.magnitude} m, ${Math.round(northRoute.headingDegrees!)} degrees north of east.`,
      body: `The route is still 7 m. The two legs now meet at 90°, so Pythagoras works: 4² + 3² = ${northRoute.magnitude}².`,
    },
  },
  range: {
    label: 'Half speed',
    page: {
      title: 'Half the range', figure: 'range',
      description: `The dashed path is the original launch. The slower ball travels ${shortRange} m instead of ${range} m in the same ${seconds} s.`,
      body: `The sideways gaps halve. Both launches still fall ${shelf.height} m in ${seconds} s: their vertical motion is identical.`,
      formula: { expression: [[variable('x'), '=', variable('u', 'x'), variable('t')], ['=', String(halfSpeedShelf.horizontalSpeed), '×', seconds], ['=', shortRange + ' m']],
        spoken: `Horizontal range: ${halfSpeedShelf.horizontalSpeed} times ${seconds}, or ${shortRange} metres.` },
    },
  },
};

export function alternateReading(figure: ReadingFigure) {
  return alternatives[figure];
}

export function motionReading(lessonId: string, screenId: string): ReadingPair | undefined {
  if (lessonId === 'another-seat' && screenId === 'rule') return cameras;
  if (lessonId === 'adding-vectors' && screenId === 'geometry') return route;
  if (lessonId === 'one-clock' && screenId === 'components') return sharedTime;
}
