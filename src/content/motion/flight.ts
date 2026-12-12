import { forceExample, routeExample, routeTransfer } from '../../physics/vector-lesson.ts';
import { sizeAtRightAngles } from '../../physics/vectors.ts';
import { triangle } from '../../physics/motion-lab.ts';
import { challenge, choice, explain, lab, lesson, note, number } from './author.ts';

const routeHeading = Math.round(routeExample.headingDegrees!);
const routeDistance = routeExample.magnitude.toFixed(1);
const transferHeading = Math.round(routeTransfer.headingDegrees!);
const transferDistance = routeTransfer.magnitude.toFixed(1);

export const vectors = {
  ...lesson('adding-vectors', 'R² = x² + y²', 'Add vectors tip to tail. Resolve a vector by projecting it onto perpendicular axes.', [
    lab('path', 'map', 'Where does the route end?',
      'A survey robot travels 4 m east, then 3 m at 60° north of east. Predict its final position.',
      'Read the route.'),
    note('geometry',
      'Use the same scale on both axes: 1 cm on paper represents 1 m on the ground. Draw 4 cm east. Start the 3 cm arrow at its tip and measure 60° from east there. Keep the second arrow’s length and direction when you move it.',
      `Join the original start to the new tip. That direct arrow is the resultant. A ruler should read about ${routeDistance} cm, or ${routeDistance} m on the ground. From an east line through the original start, measure about ${routeHeading}° north of east.`),
    {
      ...number('base',
        'Calculate the magnitude of the boat’s displacement in km.',
        sizeAtRightAngles(6, 8), 'km',
        'The two legs form a right triangle. √(6² + 8²) = 10 km. Only use Pythagoras directly on the legs when they are perpendicular.',
        'Join start to finish directly.'),
      feedback: 'The two legs meet at 90°.',
      missCues: [
        { value: 14, cue: 'That’s the distance sailed.' },
        { value: 100, cue: 'You found km². Take the root.' },
        { value: 2, cue: 'Subtract only opposite legs.' },
      ],
      fig: {
        kind: 'vectors', header: 'Boat route · north is up', compass: true, grid: 2, unit: 'km',
        legs: [{ east: 6, north: 0, label: '6 km east' }, { east: 0, north: 8, label: '8 km north' }],
        resultant: 'omit',
        description: 'Route plan, north up. From the start, an arrow runs 6 km east. From its tip, a second arrow runs 8 km north.',
      },
    },
    lab('project', 'components', 'A force, two components',
      `A line pulls with ${forceExample.magnitude} N at ${forceExample.references[0].degrees}° north of east.`,
      'Try a new angle.'),
    choice('turn',
      'A 10 m displacement is 30° east of north. Which expression gives the east component in metres?',
      '10 sin 30°',
      [
        ['10 cos 30°', 'The marked angle touches the north axis. The east component is opposite the marked angle.', 'X-TRIG'],
        ['10 ÷ sin 30°', 'The east component is a projection. Its length cannot exceed the whole arrow.'],
      ],
      'Measure from north. The east component lies opposite the angle, so it is 10 sin 30° = 5 m. The east component is shorter because the arrow points closer to north.'),
    lab('relabel', 'components', 'Change the reference axis',
      'The pull is unchanged. Measure its direction from north this time.',
      'Try the challenge.'),
    challenge(
      'Two displacement arrows have lengths 5 m and 3 m. Determine the minimum possible magnitude of their resultant in metres.',
      'Keep both arrows the same length. Which way could you point the second to bring the final tip closer to Start?',
      'Draw from Start to the final tip. The 3 m arrow can bring that tip at most 3 m closer to Start. Point it straight back for the smallest length: 5 m − 3 m = 2 m.'),
  ], [
    {
      ...number('north-ref', 'Find the glider’s eastward displacement in km.',
        triangle(18, 30, true).east, 'km',
        'The angle starts at north. The horizontal side is opposite it. With the calculator in degrees, 18 sin 30° = 18 × 0.5 = 9 km.',
        'Which side is opposite 30°?'),
      feedback: 'East is opposite: use sine.',
      missCues: [
        ...[15.588, 15.59, 15.6].map(value => ({ value, cue: 'That’s the north component.' })),
        { value: 18, cue: 'That’s the entire arrow.' },
        { value: 36, cue: 'A projection can’t be longer.' },
      ],
      fig: {
        kind: 'resolve', header: 'Glider displacement', compass: true, name: 'Glider', unit: 'km', size: 18,
        from: 'vertical', angle: 30, ask: 'x', answer: 'unknown',
        description: 'Map view. North is up and east is right. The glider’s 18 km arrow makes a 30 degree angle with north. Its horizontal projection is marked with a question mark.',
      },
    },
    {
      ...number('result', 'A robot finishes 5 m west and 12 m south of its start. Find the magnitude of its displacement in metres.',
        sizeAtRightAngles(5, 12), 'm',
        'With east and north positive the components are −5 m and −12 m. The direct distance is √((−5)² + (−12)²) = 13 m.',
        'Sketch the corner made by west and south. Which line gives the displacement?'),
      feedback: 'Squaring removes both signs. Take the square root of the sum to get the length.',
      missCues: [
        { value: 17, cue: 'That length follows two sides of the triangle. The displacement spans the third side.' },
        { value: -13, cue: 'West and south give negative components, but a magnitude is a length.' },
        { value: 7, cue: 'West and south are perpendicular. Neither component cancels the other.' },
        { value: 169, cue: 'You have a squared distance. Convert it back to metres.' },
      ],
    },
    explain('oblique', 'Two displacement arrows start together with 70° between them. Describe how to find the size and direction of their sum by scale drawing.',
      'I kept one scale, slid the second arrow to the tip of the first without turning it, then measured the direct arrow and its angle from a stated direction.',
      'Extend the first arrow’s direction beyond its tip. Draw the second at 70° to that extension. Join the original start to the final tip, convert its length using the scale and measure its direction at the start.'),
    explain('scaled-route',
      'A rover moves 5 m north, then 4 m at 30° south of west. Draw at 1 cm for 1 m. Give the resultant’s magnitude in metres and direction in degrees anticlockwise from east.',
      'Drawing check: use the stated scale for both legs, place them tip to tail, and draw the resultant from the first tail to the last tip. Measure its angle from east at that first tail.',
      `Your 5 cm north arrow ends where the 4 cm arrow starts. Point the second arrow 30° south of west. The resultant ends northwest of the start, about ${transferDistance} m away at ${transferHeading}° anticlockwise from east.`),
  ], {
    kind: 'vectors', header: 'Survey route', grid: 1, unit: 'm', compass: true,
    legs: [
      { ...routeExample.first, label: 'First leg' },
      { ...routeExample.second, label: 'Second leg' },
    ],
    resultant: 'shown', angle: 'shown',
  }),
  minutes: 8,
  chapters: [
    { title: 'Build a route', from: 'path' },
    { title: 'Resolve a force', from: 'project' },
    { title: 'Change the reference', from: 'turn' },
  ],
};

export { projectiles } from './projectile-lesson.ts';

export { workout } from './workout-lesson.ts';
