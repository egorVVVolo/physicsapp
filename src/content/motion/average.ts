import { averageSpeedChallenge, equalDistanceRun, equalTimeRun, photoTrial } from '../../physics/average-speed.ts';
import { rate, rounded, travelTime } from '../../physics/motion-lab.ts';
import { challenge, choice, explain, graph, lab, lesson, number } from './author.ts';
import { inspectionClock } from './evidence.ts';

const elapsed = (photoTrial.positionsMetres.length - 1) * photoTrial.intervalSeconds;
const distance = photoTrial.positionsMetres[2] - photoTrial.positionsMetres[0];
const stop = inspectionClock[1];
const elapsedOnInspection = inspectionClock.at(-1)!.to - inspectionClock[0].from;
const movingTime = elapsedOnInspection - (stop.to - stop.from);
const challengeLength = averageSpeedChallenge.legDistance * 2;
const droneTrip = { distance: 24, time: 8 };
const firstAverage = rate(droneTrip.distance, droneTrip.time);
const secondAverage = rate(2 * droneTrip.distance, 3 * droneTrip.time);
const timeAllowance = travelTime(challengeLength, averageSpeedChallenge.target);

export const average = {
  ...lesson('average-speed', 'Average speed = total distance ÷ elapsed time', 'Use the total distance and all the time from start to finish.', [
    lab('cart-prediction', 'cycle', 'Who finishes first?',
      'Both start at **3 m/s** and speed up to **6 m/s** at the diamond.', ''),
    lab('whole-distance', 'cycleSwitch', 'Same distance',
      'A speeds up at 12 m. B waits until halfway. Which cart spends longer at 3 m/s?', 'Compare the times'),
    lab('compare-times', 'cycleSwitch', 'Time to the diamond',
      `How long does B take to cover its first ${equalDistanceRun.change} m at ${equalDistanceRun.slow} m/s?`, 'Compare average speeds'),
    lab('average-rule', 'cycleSwitch', 'Average speed',
      'Cover the same distance at one steady speed in the same time. That’s your **average speed**. The clock keeps running during stops.', 'Try the steps'),
    {
      id: 'build-the-method', kind: 'order',
      prompt: 'Put the steps in order',
      steps: [
        { id: 'legs', text: 'Work out how long each moving leg takes.' },
        { id: 'elapsed', text: 'Add the leg times and any time stopped.' },
        { id: 'divide', text: 'Divide the distance in metres by the elapsed time in seconds.' },
      ],
      hint: 'First divide each leg’s distance by its speed. Which times should you add before you divide again?',
      why: 'A stop adds time even though the cart covers no extra distance. Include it when you add up the elapsed time.',
    },
    {
      id: 'turn', kind: 'spotError', prompt: 'A robot travels 24 m at 3 m/s, then 24 m at 6 m/s.',
      lines: [
        { id: 'distance', text: 'Total distance = 48 m', hint: 'Both legs are 24 m long.' },
        { id: 'time', text: 'Total time = 8 s + 4 s', hint: 'The shorter time belongs to the faster leg.' },
        { id: 'mean', text: 'Average speed = (3 + 6) ÷ 2 = 4.5 m/s', wrong: true, fix: '48 m ÷ 12 s = 4 m/s' },
      ],
      why: 'The robot spends twice as long at 3 m/s as at 6 m/s. Its average must be closer to 3 m/s. The simple mean of 4.5 m/s would work for equal times.',
    },
    choice('recall-scale-trip',
      `A drone averages ${firstAverage} m/s. Its next trip covers twice the distance in three times the time. What is its new average speed?`,
      `${secondAverage} m/s`,
      [
        [`${firstAverage} m/s`, 'The average stays the same when distance and time grow by the same factor. Do they here?'],
        [`${firstAverage * 2} m/s`, 'Doubling distance would double speed if the time stayed the same. What happens when the time triples?'],
        [`${firstAverage / 3} m/s`, 'Tripling the time divides the speed by three. Now account for the longer distance.'],
      ],
      `Compare the whole trips. If the first is ${droneTrip.distance} m in ${droneTrip.time} s, the second is ${2 * droneTrip.distance} m in ${3 * droneTrip.time} s. Its average is ${secondAverage} m/s.`),
  ], [
    { ...number('photo-speed-si', 'Calculate the average speed between P and R. Give your answer in m/s.',
      rounded(rate(distance, elapsed)), 'm/s', 'From P to R the glider travels 0.8 − 0.2 = 0.6 m. Two intervals of 0.25 s make 0.5 s. Average speed = 0.6 m ÷ 0.5 s = 1.2 m/s.',
      'Compare the ruler readings at P and R. Count the gaps between frames to find the elapsed time.'),
      feedback: 'The trip spans two time intervals and starts partway along the ruler.',
      missCues: [
        { value: rounded(distance), cue: 'That number matches the distance in metres. How many seconds did the journey take?' },
        { value: rounded(rate(photoTrial.positionsMetres[2], elapsed)), cue: 'Check the start of the trip. The glider is already past zero at P.' },
        { value: rounded(rate(distance, photoTrial.intervalSeconds)), cue: 'One interval takes you from P to Q. How many does it take to get to R?' },
        { value: rounded(rate(distance, photoTrial.positionsMetres.length * photoTrial.intervalSeconds)), cue: 'Count the gaps between the three frames. The clock starts at P.' },
      ],
    },
    { ...explain('inspection-window', 'The tracker only runs when the inspection cart is moving. Why is its average speed higher than the whole-trip average?',
      'My explanation says that both calculations use the same distance. The tracker divides by less time because it leaves out the stop.',
      `The tracker skips the stop from ${stop.from} s to ${stop.to} s. It divides the same distance by ${movingTime} s instead of ${elapsedOnInspection} s, giving a higher average.`), evidence: 'inspection-clock' },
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
