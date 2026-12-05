import { challengeTurn, inspectionDisplacement, inspectionDistance, inspectionTrip, turnChallenge } from '../../physics/displacement.ts';
import { rate } from '../../physics/motion-lab.ts';
import { challenge, choice, graph, lab, lesson, number } from './author.ts';

export const direction = {
  ...lesson('distance-direction', 'Average velocity = displacement ÷ time', 'Add the legs for distance. For displacement, look from start to finish.', [
    lab('harbour-prediction', 'route', 'Same finish. Same distance?',
      'Two boats leave the same dock and head to the same jetty.', ''),
    lab('endpoint-vector', 'route', 'Look at the endpoints',
      'Both boats finish 12 m east of where they started. That change in position is their **displacement**.', 'Choose a direction'),
    lab('positive-axis', 'route', 'Which way is positive?',
      'Change the positive direction. Watch the signs on the same journey.', 'Compare the averages'),
    lab('compare-averages', 'route', 'Two different averages',
      'The boat that took the detour travelled for 4 s.', 'Try a return trip'),
    choice('turn', 'A survey boat goes out and returns to the same dock. Which describes the whole trip?',
      'Average speed is above zero. Average velocity is zero.',
      [
        ['Average speed and average velocity are both zero.', 'The boat still travelled some distance.', 'K-DIST-DISP'],
        ['Average speed and average velocity are both above zero.', 'Compare the final position with the starting position.', 'K-DIST-DISP'],
      ],
      'It covered distance on both legs. It came back to the same position, so its displacement and average velocity are zero.'),
  ], [
    number('yard-distance', 'Calculate the total distance travelled from S to F in metres.',
      inspectionDistance, 'm', 'From S to T the scanner travels 12 m. From T to F it travels 6 m. The two legs add to 18 m.',
      'Add the length of each leg, including the leg after the turn.'),
    number('yard-velocity', 'Calculate the average velocity from S to F in m/s. Take east as positive.',
      rate(inspectionDisplacement, inspectionTrip.time), 'm/s', 'Displacement = −2 − (+4) = −6 m. Dividing by 6 s gives −1 m/s. The minus sign means west.',
      'Use final position minus starting position, then divide by the elapsed time.'),
    choice('vector-pair', 'Which row classifies the two measurements correctly?',
      'Distance: scalar. Displacement: vector.',
      [
        ['Distance: vector. Displacement: scalar.', 'Which measurement tells you whether the finish is east or west of the start?', 'K-DIST-DISP'],
        ['Distance: vector. Displacement: vector.', 'Distance describes how much ground was covered.', 'K-DIST-DISP'],
      ],
      'Displacement gives both the size and direction of the change in position. Distance gives an amount without a direction.'),
  ], graph('s', 'A displacement of 12 m east', 3, 0, 4, 12, 3)),
  chapters: [],
  progressRevision: 1,
  minutes: 7,
  challenge: challenge(
    'A boat leaves a dock, travels east, then turns back once. It finishes ' + turnChallenge.finish + ' m east of the dock after travelling ' + turnChallenge.distance + ' m in total. How far east of the dock does it turn?',
    'The part of the trip beyond the finish is travelled twice. How much distance is left after the first 6 m?',
    'After the first 6 m, there are 8 m of distance left. The boat covers that stretch out and back, so it travels another 4 m east before turning. The turn is ' + challengeTurn + ' m east of the dock.',
  ),
};
