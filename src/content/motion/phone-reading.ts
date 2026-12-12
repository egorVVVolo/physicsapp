import { frameInterval, frameSample } from '../../physics/relative-motion.ts';
import { routeExample } from '../../physics/vector-lesson.ts';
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
    body: `In one second the train moves ${moving} m east. The passenger walks ${Math.abs(carriage.passenger.change)} m west along it, so the platform camera sees ${moving} − ${Math.abs(carriage.passenger.change)} = ${passenger} m east.` },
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
    body: `The direct arrow measures about ${magnitude} cm, or ${magnitude} m. Measure from east at the **start**. Anticlockwise, north is 90° and west is 180°.` },
];

const sharedTime: ReadingPair = [
  { title: 'Find the fall time', figure: 'fall',
    description: `Side view. Two balls leave the same height with zero vertical velocity. Paired dots show equal heights at equal times. Each falls ${shelf.height} m in ${seconds} s.`,
    body: `Both start with zero vertical velocity. Without drag, each falls h = ½gt². Use g = ${shelf.g} m/s² and take the positive time.`,
    formula: { expression: [[variable('t', undefined, '2'), '=', fraction(['2', variable('h')], [variable('g')])], ['→', variable('t'), '=', seconds + ' s']],
      spoken: `Time squared equals twice the drop divided by g. The positive time is ${seconds} seconds.` } },
  { title: 'Same flight time', figure: 'range',
    description: `The vertical drop stays the same. In the same ${seconds} s, the rolled ball travels ${range} m horizontally; the dropped ball travels no horizontal distance.`,
    body: `The dots are ${(shelf.landingTime / 4).toFixed(2)} s apart. Equal gaps along the floor show constant horizontal speed. For an angled launch, include uᵧ when finding the time.`,
    formula: { expression: [[variable('x'), '=', variable('u', 'x'), variable('t')], ['=', String(shelf.horizontalSpeed), '×', seconds], ['=', range + ' m']],
      spoken: `Horizontal range equals initial horizontal velocity times the shared time: ${shelf.horizontalSpeed} times ${seconds}, or ${range} metres.` } },
];

export function motionReading(lessonId: string, screenId: string): ReadingPair | undefined {
  if (lessonId === 'another-seat' && screenId === 'rule') return cameras;
  if (lessonId === 'adding-vectors' && screenId === 'geometry') return route;
  if (lessonId === 'one-clock' && screenId === 'components') return sharedTime;
}
