import { tripDisplacement, tripDistance, tripVelocity, type Trip } from '../../physics/kinematics.ts';
import { chase, signedJourney, signedTrip, signedTripDuration } from '../../physics/motion-lab.ts';
import type { ExamCardScreen, GraphFig, GraphPickScreen, Lesson, PredictScreen } from '../types.ts';
import { challenge, choice, graph, lab, lesson, number } from './author.ts';

const journey: GraphFig = {
  kind: 'graph', colors: 'motion-lab', y: 'v', header: 'Trolley on a straight track',
  lines: [{ id: '', trip: signedTrip }], tMax: signedTripDuration, tTick: 2, yMin: -2, yMax: 4, yTick: 2,
};
const pursuit: GraphFig = {
  kind: 'graph', colors: 'motion-lab', y: 'v', header: 'The trolleys start side by side',
  lines: [
    { id: 'A', trip: { u: chase(0).vA, phases: [{ dt: 6, a: 0 }] } },
    { id: 'B', trip: { u: chase(0).vB, phases: [{ dt: 6, a: chase(1).vB - chase(0).vB }] } },
  ],
  tMax: 6, tTick: 1, yMax: 12, yTick: 3,
};
const gap = chase(3).leader - chase(3).follower;
const predictGap: PredictScreen = {
  id: 'predict-gap', kind: 'predict', fig: { ...pursuit, ring: { line: 'B', at: 3 } },
  prompt: 'A and B start side by side. Their velocity traces cross at 3 s. Where is B at that instant?',
  options: [
    { id: 'level', label: 'Level with A' },
    { id: 'behind', label: 'Behind A', correct: true },
    { id: 'ahead', label: 'Ahead of A' },
    { id: 'unsure', label: 'I’m not sure' },
  ],
  after: 'Test my prediction',
};

function brakingTrace(u: number, a: number): GraphFig {
  return { ...graph('v', '', u, a, 3, 6, 3), colors: 'motion-lab', yMin: -6 };
}
const braking: GraphPickScreen = {
  id: 'check-braking-trace', kind: 'graphPick',
  prompt: 'A trolley moves west and slows steadily to rest. East is positive. Which graph matches?',
  graphs: [
    { id: 'A', fig: brakingTrace(6, -2), hint: 'This velocity is positive, so the trolley is moving east.' },
    { id: 'B', fig: brakingTrace(0, -2), hint: 'The magnitude of velocity grows. The trolley is speeding up.' },
    { id: 'C', fig: brakingTrace(-6, 2), correct: true },
  ],
  why: 'Westward velocity is negative. Its magnitude shrinks as the line rises to zero.',
};

const serviceTrip: Trip = { u: 0, phases: [{ dt: 4, a: 2 }, { dt: 2, a: 0 }, { dt: 4, a: -4 }] };
const signChange = 8;
const positiveArea = tripDisplacement(0, signChange, serviceTrip);
const negativeMagnitude = tripDistance(signChange, 10, serviceTrip);
const net = tripDisplacement(0, 10, serviceTrip);
const distance = tripDistance(0, 10, serviceTrip);
const acceleration = (tripVelocity(4, serviceTrip) - tripVelocity(0, serviceTrip)) / 4;
const exam: ExamCardScreen = {
  id: 'service-vehicle', kind: 'examCard',
  context: 'A service vehicle moves along a straight test lane. The graph shows its velocity for the first 10 s.',
  fig: { kind: 'graph', colors: 'motion-lab', y: 'v', header: 'Service vehicle', lines: [{ id: '', trip: serviceTrip }], tMax: 10, tTick: 2, yMin: -8, yMax: 8, yTick: 4 },
  parts: [
    {
      id: 'gradient', command: 'Determine', text: 'the acceleration during the first 4 s.', marks: 1, kind: 'choice',
      options: [
        { id: 'gradient', label: `${acceleration} m/s²`, correct: true },
        { id: 'height', label: `${tripVelocity(4, serviceTrip)} m/s²`, mistake: 'K-SLOPE-HEIGHT' },
        { id: 'steady', label: '0 m/s²' },
      ],
      why: `The graph rises by 8 m/s in 4 s, so its gradient is ${acceleration} m/s².`,
    },
    {
      id: 'displacement', command: 'Calculate', text: 'the displacement during the 10 s.', marks: 2, kind: 'build',
      build: {
        equation: 'Δx = {forward} − {back}',
        boxes: { forward: 'above', back: 'below' },
        chips: [
          { id: 'above', label: `${positiveArea} m` },
          { id: 'below', label: `${negativeMagnitude} m` },
          { id: 'rectangle', label: `${tripDisplacement(4, 6, serviceTrip)} m`, hint: 'Include the two triangles as well as the rectangle.' },
          { id: 'all', label: `${distance} m`, hint: 'Keep the areas above and below zero separate.', mistake: 'K-AREA-SIGN' },
        ],
        result: { symbol: 'Δx', value: net, unit: 'm', sf: 2 },
      },
      why: `The area above zero is ${positiveArea} m. The area below zero contributes −${negativeMagnitude} m. The displacement is +${net} m.`,
    },
    {
      id: 'distance', command: 'Calculate', text: 'the total distance travelled during the 10 s.', marks: 1, kind: 'choice',
      options: [
        { id: 'sum', label: `${distance} m`, correct: true },
        { id: 'net', label: `${net} m`, mistake: 'K-AREA-SIGN' },
        { id: 'out', label: `${positiveArea} m` },
      ],
      why: `The vehicle travels ${positiveArea} m forwards and ${negativeMagnitude} m backwards. Both legs add to the distance.`,
    },
  ],
};

export const velocityGraph: Lesson = {
  ...lesson('velocity-graph', 'Δx = area under v–t', 'Height gives velocity, gradient gives acceleration, and signed area gives displacement.', [
    lab('area', 'velocityJourney', 'Read the motion', 'Move time forward to see when the trolley turns. Right is positive.', 'Drag the time control to watch the turn.'),
    { ...choice('read-height', 'The trace is horizontal at +4 m/s from 0 to 2 s. What is the trolley doing?', 'Moving right at constant speed',
      [['Standing still','Read the height of the line, then ask what the flat slope tells you.','K-SLOPE-HEIGHT'], ['Moving right and speeding up','Read the velocity at both ends of the interval.']], 'The velocity is +4 m/s throughout. A flat trace means zero acceleration.'), fig: journey },
    lab('acceleration', 'velocitySlope', 'Follow the tangent', 'Move the cursor. The tangent gets steeper as the acceleration rises.', 'Drag time to move the tangent.'),
    { ...choice('negative-velocity', 'From 4 to 5 s, the trace falls from zero to −2 m/s. What happens to the trolley’s speed?', 'It increases as the trolley moves left',
      [['It decreases because acceleration is negative','Compare the magnitudes of 0 and −2 m/s.'], ['It stays the same as the trolley moves left','Look at how the magnitude changes over the interval.']], 'Speed is the magnitude of velocity. It rises from 0 to 2 m/s even though the gradient is negative.'), fig: journey },
    predictGap,
    {
      id: 'base', kind: 'worked', title: 'Turn area into displacement', fig: {
        ...journey, areas: [{ line: '', from: 0, to: 4, value: 'shown' }, { line: '', from: 4, to: 8, value: 'shown' }],
      },
      steps: [
        { text: 'A one-second strip at +4 m/s has area +4 m. Its width is time and its height is velocity.' },
        { text: 'From 0 to 4 s, the trolley covers a rectangle and a triangle above zero.', math: `4 × 2 + ½ × 2 × 4 = ${signedJourney(4).distance} m` },
        { text: 'From 4 to 8 s, the triangle and rectangle below zero contribute displacement to the left.', math: `−(½ × 1 × 2 + 3 × 2) = ${signedJourney(8).displacement - signedJourney(4).displacement} m` },
        { text: 'Add the signed areas to locate the trolley at 8 s.', math: `Δx = ${signedJourney(8).displacement} m` },
      ],
    },
    { ...number('distance-travelled', 'Calculate the total distance travelled by the trolley from 0 to 8 s. Give your answer in metres.', signedJourney(8).distance, 'm',
      `The trolley goes 12 m right and 7 m left. Both legs count, so the distance is ${signedJourney(8).distance} m.`, 'Add the sizes of the two regions.'), fig: journey },
    {
      id: 'change-in-velocity', kind: 'text',
      fig: { ...graph('a', 'Acceleration over time', 0, 3, 2, 4, 1), colors: 'motion-lab' },
      body: ['On an acceleration–time graph, **the area gives change in velocity**. A constant 3 m/s² for 2 s adds 6 m/s to the starting velocity.'],
    },
    { ...choice('turn', 'Compare the areas from 0 to 3 s. At the crossing, where is B relative to A?', `${gap} m behind A`,
      [[`${gap} m ahead of A`,'Which trace encloses the larger area up to 3 s?'],['Level with A','Equal height means equal velocity. Compare the two areas.','K-GRAPH-PICTURE']],
      `A covers 18 m. B covers 9 m. B is ${gap} m behind even though their velocities now match.`), fig: pursuit, revisitOf: predictGap.id },
    lab('gap', 'velocityPursuit', 'Watch the gap', 'Compare the trolleys at 3 s and 6 s.', 'Try 3 s and 6 s.'),
    choice('curved-area', 'A sprinter’s velocity stays positive but follows a curve. How would you estimate the distance in the first 5 s?', 'Estimate the area under the curve',
      [['Multiply the final velocity by 5 s','That rectangle assumes the final velocity held throughout.','K-POINT-INTERVAL'], ['Read the gradient at 5 s','The tangent gives acceleration at one instant.','K-SLOPE-HEIGHT']], 'Each short strip contributes a little displacement. Add the strips or count squares to estimate their total area.'),
  ], [
    braking,
    { ...number('check-acceleration-area', 'Use the acceleration graph to calculate the change in velocity over the 4 s. Give your answer in m/s.',
      tripVelocity(4, serviceTrip) - tripVelocity(0, serviceTrip), 'm/s', 'The area is 2 m/s² × 4 s = 8 m/s.', 'Multiply the acceleration by the time interval.'),
      fig: { ...graph('a', 'Accelerometer trace', 0, acceleration, 4, 4, 1), colors: 'motion-lab' } },
    exam,
  ], { ...pursuit, between: [{ from: 0, to: 3 }, { from: 3, to: 6 }] }),
  minutes: 11,
  progressRevision: 1,
  chapters: [
    { title: 'Velocity and gradient', from: 'area' },
    { title: 'Displacement and distance', from: 'base' },
    { title: 'Two trolleys', from: 'turn' },
  ],
  recap: { fig: { ...pursuit, between: [{ from: 0, to: 3 }, { from: 3, to: 6 }] }, text: 'At 3 s the velocities match. At 6 s the two signed areas match, so the trolleys are side by side again.' },
  youCanNow: ['Read velocity and acceleration from a velocity–time graph.', 'Find displacement and distance from areas.', 'Tell when two bodies share a velocity or a position.'],
  challenge: challenge(
    'Two trolleys start together and finish together. A is faster for the first half of the run. What must be true of B’s velocity trace in the second half?',
    'At halfway, which trolley has the greater area under its trace? Compare the areas again at the finish.',
    'B must be faster than A for part of the second half. The signed area B gains over A must cancel the area it lost earlier. B can still be slower over some of that second half.',
  ),
};
