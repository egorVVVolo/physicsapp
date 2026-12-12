import { brakingDistance, position, timeAtRest, velocity } from '../../physics/kinematics.ts';
import { number } from './author.ts';

export const twoStageStop = {
  initial: 18,
  firstDuration: 4,
  firstAcceleration: -2,
  secondAcceleration: -5,
} as const;

const { initial, firstDuration, firstAcceleration, secondAcceleration } = twoStageStop;
const first = { s0: 0, u: initial, a: firstAcceleration };
const switchSpeed = velocity(firstDuration, first);
const second = { s0: 0, u: switchSpeed, a: secondAcceleration };
const secondDuration = timeAtRest(second)!;
const totalDuration = firstDuration + secondDuration;
const firstDistance = position(firstDuration, first);
const secondDistance = position(secondDuration, second);
const total = firstDistance + secondDistance;
const signed = (value: number) => value.toString().replace(/^-/, '−');

export const twoStageBrakingQuestion = {
  ...number('fresh-two-stage-braking',
    `A car starts braking at ${initial} m/s: ${signed(firstAcceleration)} m/s² for ${firstDuration} s, then ${signed(secondAcceleration)} m/s² until it stops. Find the total braking distance in metres.`,
    total, 'm',
    `First stage: v = ${initial} − ${-firstAcceleration} × ${firstDuration} = ${switchSpeed} m/s. The velocity–time graph is straight in this stage. Its area is ½ × (${initial} + ${switchSpeed}) × ${firstDuration} = ${firstDistance} m.\n\nSecond stage: the car starts this stage at ${switchSpeed} m/s. It takes ${switchSpeed} ÷ ${-secondAcceleration} = ${secondDuration} s to stop. The second area is ½ × ${switchSpeed} × ${secondDuration} = ${secondDistance} m.\n\nAdd the two areas: ${firstDistance} + ${secondDistance} = ${total} m. Using one straight line from brake-on to rest would miss the bend where the acceleration changes.`,
    'Find the speed as the brakes get stronger. Which distance belongs to each braking stage?'),
  feedback: 'The speed at the end of stage 1 is the starting speed for stage 2. Add the distances for the two stages.',
  missCues: [
    { value: initial / 2 * totalDuration, cue: 'Averaging the endpoints assumes one straight line. The velocity trace changes slope when the brakes get stronger.' },
    { value: firstDistance, cue: 'That covers the first stage, but the car is still moving. Include the distance to rest.' },
    { value: secondDistance, cue: 'That covers the distance after the switch only. Include the distance travelled before it too.' },
    { value: brakingDistance(initial, firstAcceleration), cue: 'That uses the first rate for the whole stop. The braking gets stronger before the car comes to rest.' },
    { value: brakingDistance(initial, secondAcceleration), cue: 'That assumes the stronger rate starts immediately. The car is already slower when the stronger brakes begin.' },
    { value: totalDuration, cue: 'That matches the stopping time in seconds. You need the distance covered in that time.' },
  ],
};
