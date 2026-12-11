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
        'Join the starting point to the final point. Are the given legs perpendicular?'),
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
      'A 10 m displacement is 30° east of north. Which expression gives its east component?',
      '10 sin 30°',
      [
        ['10 cos 30°', 'The marked angle touches the north axis. The east component is opposite the marked angle.', 'X-TRIG'],
        ['10 ÷ sin 30°', 'The east component is a projection. Its length cannot exceed the whole arrow.'],
      ],
      'Draw perpendicular projections. The angle is measured from north, so the east component is opposite: 10 sin 30° = 5 m.'),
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
        triangle(18, 30, true).east, 'km', 'East is opposite the angle. 18 sin 30° = 9 km.', 'Locate the angle relative to the axis.'),
      fig: {
        kind: 'resolve', header: 'Glider displacement', compass: true, name: 'Glider', unit: 'km', size: 18,
        from: 'vertical', angle: 30, ask: 'x', answer: 'unknown',
        description: 'Map view. North is up and east is right. The glider’s 18 km arrow makes a 30 degree angle with north. Its horizontal projection is marked with a question mark.',
      },
    },
    number('result','A robot finishes 5 m west and 12 m south of its start. Find the magnitude of its displacement in metres.',sizeAtRightAngles(5,12),'m','The signs give direction. The magnitude is √(5² + 12²) = 13 m.','Use perpendicular components.'),
    explain('oblique','Describe how to find the resultant of two displacements at 70° using a scale drawing.', 'I used a consistent scale and direction, placed the arrows tip to tail, and measured the start-to-finish arrow.','Choose a scale, draw the first vector and translate the second to its tip without rotating it. Measure the resultant length and direction from the original tail to the final tip.'),
    explain('scaled-route',
      'An inspection rover travels 5 m north, then 4 m at 30° south of west. On paper use 1 cm to represent 1 m. Draw the route to scale and measure its resultant. Enter the magnitude in metres and the direction in degrees anticlockwise from east.',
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
