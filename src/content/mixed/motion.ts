import { signed } from '../../physics/format.ts';
import { gFromGradient, stoppingDistance, tripDistance } from '../../physics/kinematics.ts';
import { dropHeight, gradient, rate, travelTime } from '../../physics/motion-lab.ts';
import { flightTime } from '../../physics/projectile.ts';
import type { MixCase } from './types.ts';

const shootTime = travelTime(24, 4) + 8 + travelTime(24, 12);
const liftTrip = { u: 6, phases: [{ dt: 4, a: gradient(0, 6, 4, -2) }] };
const cartStop = stoppingDistance({ u: 8, react: 3, a: -8 / 4 });
// A horizontal launch has the same fall time as a ball dropped from rest.
const fallTime = flightTime({ u: 0, angle: 0, h: 20 }, 10);

export const motionCases: readonly MixCase[] = [
  {
    lessonId: 'average-speed',
    title: 'The aerial shoot',
    scene: 'A drone films two passes over a skatepark. It hovers between takes.',
    readings: ['24 m at 4 m/s', 'Hover: 8 s', '24 m at 12 m/s'],
    method: {
      question: 'Which time should you use for the shoot’s average speed?',
      options: [
        { label: 'Just the two passes', cue: 'The drone stops moving, but does the clock stop too?' },
        { label: 'Both passes plus the hover' },
        { label: 'The mean of the pass times', cue: 'That gives a typical pass time. You need the time for the whole shoot.' },
      ],
      correct: 1,
      why: 'The hover adds time but no distance. Count every second from the first take to the last.',
    },
    solve: {
      question: 'What is the drone’s average speed for the whole shoot?',
      options: [
        { label: '6 m/s', cue: 'That fits the moving time alone. Include the pause between takes.' },
        { label: '8 m/s', cue: 'The slower pass takes longer, and the drone also spends time hovering.' },
        { label: `${rate(48, shootTime)} m/s` },
      ],
      correct: 2,
      why: 'The passes take 6 s and 2 s. With the hover that makes 16 s, so 48 m ÷ 16 s = 3 m/s.',
    },
  },
  {
    lessonId: 'distance-direction',
    title: 'Reef photo',
    scene: 'A diver rises for a photo, then dives straight down to a reef. Up is positive.',
    readings: ['Start: −5 m', 'Rise: 3 m', 'Reef: −12 m'],
    method: {
      question: 'How can you find the diver’s vertical displacement?',
      options: [
        { label: 'The final position alone', cue: 'The depth scale starts at sea level. Did the diver start there?' },
        { label: 'The sum of both path lengths', cue: 'A metre up and a metre down add to the path. Where do they leave you?' },
        { label: 'Final minus initial position' },
      ],
      correct: 2,
      why: 'Displacement compares the two endpoints. The detour for the photo changes only the path.',
    },
    solve: {
      question: 'What is the displacement from the start to the reef?',
      options: [
        { label: `${signed(-12 - (-5), 0)} m` },
        { label: '+13 m', cue: 'That counts the whole route. How much lower is the reef than the start?' },
        { label: '−12 m', cue: 'That is the reef’s position relative to sea level. Subtract the start.' },
      ],
      correct: 0,
      why: 'The diver turns at −2 m, then descends 10 m. The two legs give +3 m − 10 m = −7 m.',
    },
  },
  {
    lessonId: 'position-graph',
    title: 'Rink replay',
    scene: 'A skater’s position–time graph is a straight line between the two readings.',
    readings: ['2 s: +8 m', '5 s: −4 m'],
    method: {
      question: 'What gives the velocity as the skater crosses position zero?',
      options: [
        { label: 'Slope of the line' },
        { label: 'Height of the line', cue: 'The height tells you where the skater is. Could they glide past zero?' },
        { label: 'Area under the line', cue: 'Metres times seconds gives m·s. What operation gives metres per second?' },
      ],
      correct: 0,
      why: 'Each second brings the same change in position. The slope holds even where the line crosses zero.',
    },
    solve: {
      question: 'What is the skater’s velocity at the crossing?',
      options: [
        { label: '0 m/s', cue: 'Crossing a mark does not mean stopping. Is the line flat there?' },
        { label: '+4 m/s', cue: 'The skater moves from positive to negative positions. Check the sign.' },
        { label: `${signed(gradient(2, 8, 5, -4), 0)} m/s` },
      ],
      correct: 2,
      why: 'Position changes by −12 m in 3 s. At −4 m/s the skater passes zero at 4 s without slowing.',
    },
  },
  {
    lessonId: 'velocity-graph',
    title: 'Lift log',
    scene: 'A lift’s velocity–time graph is a straight line between these readings.',
    readings: ['0 s: +6 m/s', '4 s: −2 m/s'],
    method: {
      question: 'How can the graph give the total distance travelled?',
      options: [
        { label: 'Find the slope', cue: 'The slope measures how quickly the velocity changes. Check its units.' },
        { label: 'Use the net signed area', cue: 'That cancels the return leg. Does going back erase distance travelled?' },
        { label: 'Add the sizes of both areas' },
      ],
      correct: 2,
      why: 'Split the graph where the lift reverses. Each triangle counts towards the distance, even below zero.',
    },
    solve: {
      question: 'How far does the lift travel in these four seconds?',
      options: [
        { label: '8 m', cue: 'That is the net shift. Count the return leg as extra travel.' },
        { label: `${tripDistance(0, 4, liftTrip)} m` },
        { label: '16 m', cue: 'The speed falls to zero before rising again. Where does the lift turn?' },
      ],
      correct: 1,
      why: 'Velocity drops 2 m/s each second, so it hits zero at 3 s. Areas: ½ × 3 × 6 + ½ × 1 × 2 = 10 m.',
    },
  },
  {
    lessonId: 'another-seat',
    title: 'River footage',
    scene: 'A friend on shore tracks a canoe. The paddler tracks a drifting buoy. Downstream is positive.',
    readings: ['Canoe: +5 m/s', 'Buoy: −3 m/s'],
    method: {
      question: 'How do you find the buoy’s velocity from shore?',
      options: [
        { label: 'Use the buoy reading alone', cue: 'The canoeist measured that value from a moving seat.' },
        { label: 'Add the two signed readings' },
        { label: 'Subtract buoy from canoe', cue: 'The buoy slips back in the canoe’s view. Should it outrun the canoe?' },
      ],
      correct: 1,
      why: 'Start with the canoe’s motion along the bank, then add the buoy’s motion relative to the canoe.',
    },
    solve: {
      question: 'What is the buoy’s velocity relative to the bank?',
      options: [
        { label: '+8 m/s', cue: 'A buoy moving faster downstream than the canoe would pull ahead of it.' },
        { label: `${signed(5 + (-3), 0)} m/s` },
        { label: '−3 m/s', cue: 'That is the view from the canoe. How far does the seat move each second?' },
      ],
      correct: 1,
      why: 'The canoe moves at +5 m/s, but the buoy slips back at 3 m/s relative to it: +5 − 3 = +2 m/s.',
    },
  },
  {
    lessonId: 'constant-acceleration',
    title: 'Track sensors',
    scene: 'A car speeds up uniformly on a straight track. Forward is positive.',
    readings: ['In: 2 m/s', 'Out: 10 m/s', 'Gap: 24 m'],
    method: {
      question: 'Which equation gives acceleration without time?',
      options: [
        { label: 'v² = u² + 2as' },
        { label: 'v = u + at', cue: 'This needs the time between the sensors. What did they measure instead?' },
        { label: 's = ut + ½at²', cue: 'Here both time and acceleration are unknown. Use both speed readings.' },
      ],
      correct: 0,
      why: 'You know both speeds and the sensor gap. The squared speeds let you solve directly for acceleration.',
    },
    solve: {
      question: 'What is the car’s acceleration between the sensors?',
      options: [
        { label: `${(10 ** 2 - 2 ** 2) / (2 * 24)} m/s²` },
        { label: '4 m/s²', cue: 'The difference of the squares equals twice the acceleration times the gap.' },
        { label: '−2 m/s²', cue: 'The car speeds up in the positive direction. Which speed comes last?' },
      ],
      correct: 0,
      why: 'The squared speeds differ by 100 − 4 = 96. Divide by twice the 24 m gap: 96 ÷ 48 = 2 m/s².',
    },
  },
  {
    lessonId: 'measuring-g',
    title: 'Planet probe',
    scene: 'Stones fall from rest in a vacuum. A probe plots distance fallen against t².',
    readings: ['Slope: 4 m/s²', 'Time: 2 s'],
    method: {
      question: 'What does the slope of this straight line represent?',
      options: [
        { label: 'g', cue: 'That would be the slope of speed against time. Check these axes.' },
        { label: '2g', cue: 'From rest, average speed is half the final speed. How does that affect distance?' },
        { label: '½g' },
      ],
      correct: 2,
      why: 'A stone starts at rest, so its average speed is ½gt. Multiply by time to get distance: ½gt².',
    },
    solve: {
      question: 'How far does a stone fall in the time shown?',
      options: [
        { label: `${dropHeight(2, gFromGradient(4))} m` },
        { label: '8 m', cue: 'The horizontal axis measures seconds squared. Square the time first.' },
        { label: '32 m', cue: 'The slope already contains the factor of one half. Use it directly with t².' },
      ],
      correct: 0,
      why: 'At 2 s the horizontal coordinate is 4 s². The graph gives a fall of 4 m/s² × 4 s² = 16 m.',
    },
  },
  {
    lessonId: 'adding-vectors',
    title: 'Far bank',
    scene: 'A kayak’s speed is measured relative to the water. The river flows east.',
    readings: ['Speed: 5 m/s', 'Flow: 3 m/s'],
    method: {
      question: 'How should you aim to go due north relative to land?',
      options: [
        { label: 'Due north', cue: 'The water would carry you east while you paddle north.' },
        { label: 'West of north' },
        { label: 'East of north', cue: 'Aiming east adds to the drift. Which way would oppose it?' },
      ],
      correct: 1,
      why: 'Aim far enough west that your sideways motion through the water exactly cancels the current.',
    },
    solve: {
      question: 'How fast do you travel north once the drift is cancelled?',
      options: [
        { label: '2 m/s', cue: 'Subtracting speeds works for a head-on current. This one flows sideways.' },
        { label: '5 m/s', cue: 'Some of that speed points west. The northward component must be smaller.' },
        { label: `${Math.sqrt(5 ** 2 - 3 ** 2)} m/s` },
      ],
      correct: 2,
      why: 'The 5 m/s paddle speed is the hypotenuse. With 3 m/s west, the north component is √(25 − 9) = 4 m/s.',
    },
  },
  {
    lessonId: 'one-clock',
    title: 'Circus platform',
    scene: 'A juggling ball rolls off a platform horizontally. Ignore air resistance.',
    readings: ['Drop: 20 m', 'Range: 12 m', 'g = 10 m/s²'],
    method: {
      question: 'What sets the flight time?',
      options: [
        { label: 'Drop and gravity' },
        { label: 'Range and gravity', cue: 'Gravity acts downwards. Which distance lies along that direction?' },
        { label: 'Drop and range', cue: 'Both are lengths. What tells you how quickly the ball falls?' },
      ],
      correct: 0,
      why: 'The ball starts with no vertical speed. Its fall takes as long as if you dropped it from the edge.',
    },
    solve: {
      question: 'How fast was the ball moving as it left the platform?',
      options: [
        { label: '3 m/s', cue: 'The fall gives t². Take the square root before dividing the range by time.' },
        { label: `${rate(12, fallTime)} m/s` },
        { label: '12 m/s', cue: 'That would cover the range in one second. Would the ball fall far enough?' },
      ],
      correct: 1,
      why: 'The drop gives 20 = 5t², so t = 2 s. The ball covers 12 m horizontally in that time: 12 ÷ 2 = 6 m/s.',
    },
  },
  {
    lessonId: 'motion-workout',
    title: 'Camera stop',
    scene: 'A camera cart rolls steadily towards a marker, then brakes uniformly to rest.',
    readings: ['8 m/s for 3 s', 'Brake: 4 s', '45 m to marker'],
    method: {
      question: 'Which shapes lie under the cart’s speed–time graph?',
      options: [
        { label: 'A rectangle then a triangle' },
        { label: 'One long triangle', cue: 'A single slope means braking from the start. When do the brakes engage?' },
        { label: 'One tall rectangle', cue: 'A flat top means constant speed. What happens when braking starts?' },
      ],
      correct: 0,
      why: 'The steady part has a flat top. During braking the speed falls in a straight line to zero.',
    },
    solve: {
      question: 'Where does the cart stop relative to the marker?',
      options: [
        { label: '17 m short', cue: 'That assumes braking for the whole trip. Keep the first part at full speed.' },
        { label: '11 m beyond', cue: 'That assumes full speed even while braking. Find the mean braking speed.' },
        { label: `${45 - cartStop} m short` },
      ],
      correct: 2,
      why: 'The cart rolls 8 × 3 = 24 m, then brakes over ½ × 8 × 4 = 16 m. At 40 m it is 5 m short of the marker.',
    },
  },
];
