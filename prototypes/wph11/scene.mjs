import { tripBreaks, tripDuration, tripPosition, tripVelocity } from '../../src/physics/kinematics.ts';
import { footOfPerpendicular, moment } from '../../src/physics/moments.ts';

// The new survey take stays independent of the existing lesson in the app.
const take = { u: 0, phases: [{ dt: 2.5, a: 0.8 }, { dt: 2.5, a: -0.8 }, { dt: 2.5, a: -1.6 }, { dt: 2.5, a: 1.6 }] };
const turnTime = 5;
const endTime = tripDuration(take);
const positionAt = time => tripPosition(time, take);
export const dive = {
  turnTime, endTime, times: [0, ...tripBreaks(0, endTime, take), endTime], positionAt, velocityAt: time => tripVelocity(time, take),
  returnDistance: positionAt(turnTime) - positionAt(endTime),
};

export function checkPrediction(choice, wrongAttempts) {
  if (choice === 'left') return 'correct';
  return wrongAttempts === 0 ? 'hint' : 'reveal';
}

export const force = 40;
export const handle = 0.30;

export function wrench(angle) {
  const rad = angle * Math.PI / 180;
  const vector = [Math.cos(rad), Math.sin(rad)];
  const { foot, distance } = footOfPerpendicular([0, 0], [handle, 0], vector);
  const arm = distance < 1e-10 ? 0 : distance;
  return { vector, foot, arm, moment: arm === 0 ? 0 : -Math.sign(vector[1]) * moment(force, arm) };
}
