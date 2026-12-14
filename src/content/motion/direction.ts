import {
  challengeTurn, detourRoute, eastPositions, harbourTime, inspectionDisplacement, inspectionDistance,
  inspectionTrip, lineDisplacement, recallTrip, routeDistance, turnChallenge,
} from '../../physics/displacement.ts';
import { rate } from '../../physics/motion-lab.ts';
import { challenge, choice, graph, lab, lesson } from './author.ts';

const jettyEast = lineDisplacement(eastPositions.start, eastPositions.finish);
const firstLeg = Math.abs(inspectionTrip.turn - inspectionTrip.start);
const secondLeg = Math.abs(inspectionTrip.finish - inspectionTrip.turn);
const recallDisplacement = lineDisplacement(recallTrip.start, recallTrip.finish);
const recallReturn = recallTrip.turn - recallTrip.finish;
const recallDistance = recallTrip.turn - recallTrip.start + recallReturn;

export const direction = {
  ...lesson('distance-direction', 'Average velocity = displacement ÷ time', 'Add the legs for distance. For displacement, look from start to finish.', [
    lab('harbour-routes', 'route', 'Meet at the jetty',
      'Tap a boat to follow its route. Then try the other.', 'See the displacement'),
    lab('endpoint-vector', 'route', 'One arrow',
      'Which single arrow could replace the whole detour from dock to jetty?', 'Choose a direction'),
    lab('positive-axis', 'route', 'Which way is positive?',
      'The jetty is east of the dock. See what happens when west is positive.', 'Compare the averages'),
    lab('compare-averages', 'route', 'Two different averages',
      `The detour covers ${routeDistance(detourRoute)} m in ${harbourTime} s. Which steady velocity reaches the jetty ${jettyEast} m east in that time?`, 'Try a return trip'),
    choice('turn', 'A boat returns to its starting dock. Compare its average speed and average velocity for the whole trip.',
      'Speed is positive; velocity is zero.',
      [
        ['Both are zero.', 'The boat still travelled some distance.', 'K-DIST-DISP'],
        ['Both are positive.', 'Compare the final position with the starting position.', 'K-DIST-DISP'],
      ],
      'It covered distance on both legs. It came back to the same position, so its displacement and average velocity are zero.'),
    { ...choice('recall-crossing',
      'What is the displacement for the whole survey run?',
      `${recallDisplacement} m east`,
      [
        [`${recallDistance} m east`, 'Adding both legs gives distance. For displacement, use the start and the finish.', 'K-DIST-DISP'],
        [`${recallReturn} m west`, 'That is the last leg. Where was the cart at the start of the whole trip?', 'K-DIST-DISP'],
      ],
      `Finish − start is +${recallTrip.finish} − (−${Math.abs(recallTrip.start)}) = +${recallDisplacement} m. The positive sign means east.`), evidence: 'survey-turn' },
  ], [
    {
      id: 'yard-distance', kind: 'build', prompt: 'Calculate the total distance travelled from S to F.',
      equation: '{S to T} + {T to F}', boxes: { 'S to T': 'out', 'T to F': 'back' },
      chips: [
        { id: 'out', label: firstLeg + ' m', hint: 'That length belongs to the leg from S to T.' },
        { id: 'back', label: secondLeg + ' m', hint: 'That length belongs to the leg from T to F.' },
        { id: 'turn-size', label: '8 m', hint: 'That is the distance from zero to T. The scanner starts at S.', mistake: 'K-DIST-DISP' },
        { id: 'finish-size', label: '2 m', hint: 'That is the distance from zero to F. Compare F with T for the return leg.', mistake: 'K-DIST-DISP' },
      ],
      result: { symbol: 'Distance', value: inspectionDistance, unit: 'm', sf: 2 },
      why: 'From S to T the scanner travels 12 m. From T to F it travels 6 m. Add both lengths to get 18 m.',
    },
    {
      id: 'yard-velocity', kind: 'build', prompt: 'Calculate the average velocity. Take east as positive.',
      equation: '({Finish} − {Start}) ÷ {Time}', boxes: { Finish: 'finish', Start: 'start', Time: 'time' },
      chips: [
        { id: 'finish', label: '−2 m', hint: 'Look for F, the final position, on the number line.' },
        { id: 'start', label: '+4 m', hint: 'Look for S, the starting position, on the number line.' },
        { id: 'turn', label: '−8 m', hint: 'The scanner turns at −8 m and finishes at F.', mistake: 'K-DIST-DISP' },
        { id: 'time', label: inspectionTrip.time + ' s', hint: 'Time belongs after the division sign.' },
      ],
      result: { symbol: 'Average velocity', value: rate(inspectionDisplacement, inspectionTrip.time), unit: 'm/s', sf: 1 },
      why: 'Subtract the start from the finish: −2 − (+4) = −6 m. Divide by 6 s to get −1 m/s. The minus sign means west.',
    },
    choice('vector-pair', 'Which row classifies the two measurements correctly?',
      'Distance: scalar. Displacement: vector.',
      [
        ['Distance: vector. Displacement: scalar.', 'Which measurement tells you whether the finish is east or west of the start?', 'K-DIST-DISP'],
        ['Distance: vector. Displacement: vector.', 'Distance describes how much ground was covered.', 'K-DIST-DISP'],
      ],
      'Displacement gives both the size and direction of the change in position. Distance gives an amount without a direction.'),
  ], graph('s', 'A displacement of 12 m east', 3, 0, 4, 12, 3)),
  chapters: [],
  progressRevision: 2,
  resumeFrom: { revision: 1, indices: [0, 1, 2, 3, 4, 6, 7, 8, 9, 10, 11] },
  minutes: 8,
  challenge: challenge(
    'A boat leaves a dock, travels east, then turns back once. It finishes ' + turnChallenge.finish + ' m east of the dock after travelling ' + turnChallenge.distance + ' m in total. How far east of the dock does it turn?',
    'The part of the trip beyond the finish is travelled twice. How much distance is left after the first 6 m?',
    'After the first 6 m, there are 8 m of distance left. The boat covers that stretch out and back, so it travels another 4 m east before turning. The turn is ' + challengeTurn + ' m east of the dock.',
  ),
};
