import { equalTimeRun } from '../../physics/average-speed.ts';
import { rate, travelTime } from '../../physics/motion-lab.ts';
import { challenge, explain, graph, lab, lesson, number } from './author.ts';

const firstLeg = { distance: 36, speed: 3 };
const secondLeg = { distance: 24, speed: 6 };
const wait = 4;
const elapsed = travelTime(firstLeg.distance, firstLeg.speed) + wait + travelTime(secondLeg.distance, secondLeg.speed);
const distance = firstLeg.distance + secondLeg.distance;

export const average = {
  ...lesson('average-speed', 'Average speed = distance ÷ time', 'Use the total distance and all the time from start to finish.', [
    lab('cart-prediction', 'cycle', 'Which cart gets there first?',
      'Both travel 36 m. They start at 3 m/s and speed up to 6 m/s at their markers.', 'Pick a cart to start the race.'),
    lab('compare-times', 'cycleSwitch', 'Where did the extra second go?',
      'Cart B spent longer at 3 m/s.', ''),
    {
      id: 'turn', kind: 'spotError', prompt: 'A robot travels 24 m at 3 m/s, then 24 m at 6 m/s.',
      lines: [
        { id: 'distance', text: 'Total distance = 48 m', hint: 'Both legs are 24 m long.' },
        { id: 'time', text: 'Total time = 8 s + 4 s', hint: 'The shorter time belongs to the faster leg.' },
        { id: 'mean', text: 'Average speed = (3 + 6) ÷ 2 = 4.5 m/s', wrong: true, fix: 'Average speed = 48 m ÷ 12 s = 4 m/s' },
      ],
      why: 'The robot spent twice as long at the slower speed. Use the whole distance and time to give each leg its proper share.',
    },
  ], [
    number('depot-average', 'A maintenance cart travels 36 m at 3 m/s, waits for 4 s, then travels 24 m at 6 m/s. Calculate its average speed from departure to arrival.',
      rate(distance, elapsed), 'm/s', 'The two legs take 12 s and 4 s. Add the 4 s stop: 60 m ÷ 20 s = 3 m/s.',
      'Include every second from departure to arrival.'),
    explain('inspection-window', 'A tracker reports the moving average speed of an inspection cart. Between departure and arrival it stood still once. Explain why the tracker reports a higher speed than the average for the whole trip.',
      'My explanation says that both calculations use the same distance. The tracker divides by less time because it leaves out the stop.',
      'The cart covers the same distance either way. Dividing by the shorter time gives a higher speed.'),
  ], graph('s', 'Cart A at its average speed', equalTimeRun.mean, 0, equalTimeRun.total, equalTimeRun.length, 6)),
  chapters: [],
  progressRevision: 1,
  minutes: 5,
  challenge: challenge(
    'A cart covers the first 18 m at 2 m/s. It has another 18 m to go and can travel at up to 5 m/s. Can it average 3 m/s for the whole trip?',
    'What is the time allowance for the full 36 m journey?',
    'At 3 m/s, 36 m allows 12 s in total. The first 18 m takes 9 s. The last 18 m would need to take 3 s, requiring 6 m/s. The cart cannot reach that speed.',
  ),
};
