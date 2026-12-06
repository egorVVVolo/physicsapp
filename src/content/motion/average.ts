import { averageSpeedChallenge, equalTimeRun, photoTrial } from '../../physics/average-speed.ts';
import { rate, rounded, travelTime } from '../../physics/motion-lab.ts';
import { challenge, choice, explain, graph, lab, lesson, number } from './author.ts';

const elapsed = (photoTrial.positionsMetres.length - 1) * photoTrial.intervalSeconds;
const distance = photoTrial.positionsMetres[2] - photoTrial.positionsMetres[0];
const challengeLength = averageSpeedChallenge.legDistance * 2;
const droneTrip = { distance: 24, time: 8 };
const firstAverage = rate(droneTrip.distance, droneTrip.time);
const secondAverage = rate(2 * droneTrip.distance, 3 * droneTrip.time);
const timeAllowance = travelTime(challengeLength, averageSpeedChallenge.target);

export const average = {
  ...lesson('average-speed', 'Average speed = distance ÷ time', 'Use the total distance and all the time from start to finish.', [
    lab('cart-prediction', 'cycle', 'Who finishes first?',
      'Both start at **3 m/s** and speed up to **6 m/s** at the diamond.', ''),
    lab('whole-distance', 'cycleSwitch', 'Start with distance',
      'The carts cover the same distance. The diamond marks where each speeds up.', 'Compare the times'),
    lab('compare-times', 'cycleSwitch', 'Count the whole time',
      'Cart B spends longer at 3 m/s.', 'Find the speeds'),
    lab('average-rule', 'cycleSwitch', 'Average speed', '', 'Try the steps'),
    {
      id: 'build-the-method', kind: 'order',
      prompt: 'Put the steps in order',
      steps: [
        { id: 'legs', text: 'Work out how long each moving leg takes.' },
        { id: 'elapsed', text: 'Add the leg times and any time stopped.' },
        { id: 'divide', text: 'Divide the distance in metres by the elapsed time in seconds.' },
      ],
      hint: 'Find the times for each leg before adding them.',
      why: 'Once you know the elapsed time, you can calculate the average for the whole trip.',
    },
    {
      id: 'turn', kind: 'spotError', prompt: 'A robot travels 24 m at 3 m/s, then 24 m at 6 m/s.',
      lines: [
        { id: 'distance', text: 'Total distance = 48 m', hint: 'Both legs are 24 m long.' },
        { id: 'time', text: 'Total time = 8 s + 4 s', hint: 'The shorter time belongs to the faster leg.' },
        { id: 'mean', text: 'Average speed = (3 + 6) ÷ 2 = 4.5 m/s', wrong: true, fix: '48 m ÷ 12 s = 4 m/s' },
      ],
      why: 'The robot spends 8 s at 3 m/s and only 4 s at 6 m/s. Averaging the two speeds gives them equal weight.',
    },
    choice('recall-scale-trip',
      `A drone averages ${firstAverage} m/s on its first trip. On its second trip it travels twice as far and takes three times as long. What is its new average speed?`,
      `${secondAverage} m/s. It takes three times as long to cover twice the distance.`,
      [
        [`${firstAverage} m/s. The increases in distance and time cancel.`, 'Equal factors would cancel. Here the factors are different.'],
        [`${firstAverage * 2} m/s. Doubling distance doubles average speed.`, 'What happens to the denominator when the time triples?'],
      ],
      `Compare the whole trips. If the first is ${droneTrip.distance} m in ${droneTrip.time} s, the second is ${2 * droneTrip.distance} m in ${3 * droneTrip.time} s. Its average is ${secondAverage} m/s.`),
  ], [
    number('photo-speed-si', 'Calculate the average speed between P and R. Give your answer in m/s.',
      rounded(rate(distance, elapsed)), 'm/s', 'From P to R the glider travels 0.8 − 0.2 = 0.6 m. Two intervals of 0.25 s make 0.5 s. Average speed = 0.6 m ÷ 0.5 s = 1.2 m/s.',
      'Read the distance travelled and count the intervals between P and R.'),
    explain('inspection-window', 'A tracker reports the average speed for the parts of a trip when the inspection cart is moving. The cart makes one stop. Explain why the tracker’s value is higher than the average speed for the whole trip.',
      'My explanation says that both calculations use the same distance. The tracker divides by less time because it leaves out the stop.',
      'The cart covers the same distance either way. Dividing by the shorter time gives a higher speed.'),
  ], graph('s', 'Cart A at its average speed', equalTimeRun.mean, 0, equalTimeRun.total, equalTimeRun.length, 6)),
  chapters: [],
  progressRevision: 3,
  resumeFrom: { revision: 2, indices: [0, 1, 2, 3, 4, 5, 7, 8, 9, 10, 11] },
  minutes: 7,
  challenge: challenge(
    'A cart covers the first 18 m at 2 m/s. It has another 18 m to go. What speed does it need on the second leg to average 3 m/s over the whole trip?',
    'How much time can the cart spend on the full 36 m? Subtract the time it already used.',
    'The cart has ' + timeAllowance + ' s for 36 m. The first 18 m takes 9 s. Covering the next 18 m in the remaining 3 s requires 6 m/s.',
  ),
};
