// Independent applications. Keep the givens in the question as well as the drawing:
// the same problem can appear on a second phone page or in a stand-alone Practice set.
import type { ParticleFig, ResponseScreen } from './types.ts';
import { G } from '../physics/kinematics.ts';
import { acceleration, fieldStrength, weight } from '../physics/dynamics.ts';
import { dragConstantFor, terminalVelocity } from '../physics/drag.ts';

export const SIGN_RIG = { load: 84, rise: 0.60, length: 1.00 };
export const SAMPLE = { mass: 3, weight: 11.1, total: 5, lift: 22.5 };
export const BRAKING_LIFT = { mass: 50, u: -3, reaction: 565.5 };
export const DELIVERIES = { mass: 2, speed: 8, second: 9, factor: 2 };

export function study(study: NonNullable<ParticleFig['study']>, header: string): ParticleFig {
  return { kind: 'particle', study, header, forces: [], scale: 1 };
}

const half = SIGN_RIG.load / 2;
const upFraction = SIGN_RIG.rise / SIGN_RIG.length;
const sideFraction = Math.sqrt(1 - upFraction ** 2);
const gMars = fieldStrength(SAMPLE.weight, SAMPLE.mass);
const net = SAMPLE.lift - weight(SAMPLE.total, gMars);
const stopA = acceleration(BRAKING_LIFT.reaction - weight(BRAKING_LIFT.mass), BRAKING_LIFT.mass);
const firstK = dragConstantFor(DELIVERIES.mass, DELIVERIES.speed);

export const signCables: ResponseScreen = {
  id: 'sign-cables', kind: 'response',
  fig: study('sign-cables', 'Two identical cables'),
  prompt: 'An 84 N sign hangs still. Each 1.00 m cable rises 0.60 m. Find the tension in one cable in N.',
  answer: { value: half / upFraction, tolerance: 0.05, unit: 'N' },
  hint: 'What fraction of each cable’s length is vertical? Use the same fraction of its tension.',
  missCues: [
    { value: half, cue: 'That is one upward component. The cable also pulls sideways.' },
    { value: half / sideFraction, cue: 'The 0.80 m run gives the horizontal component. Use the rise.' },
    { value: SIGN_RIG.load / upFraction, cue: 'There are two cables sharing the upward force.' },
  ],
  feedback: 'Each sloping cable carries more tension than half the weight.',
  why: 'The sideways components cancel. Each upward component is 84 ÷ 2 = 42 N. The vertical fraction is 0.60 ÷ 1.00, so 0.60T = 42 N and T = 70 N.',
};
export const marsLift: ResponseScreen = {
  id: 'mars-lift', kind: 'response',
  fig: study('mars-lift', 'Mars sample lift'),
  prompt: 'On Mars a 3 kg rock weighs 11.1 N. A cable lifts the rock and its box (5 kg total) with 22.5 N. Find their acceleration in m/s². Ignore drag.',
  answer: { value: acceleration(net, SAMPLE.total), tolerance: 0.005, unit: 'm/s²' },
  hint: 'Find the weight per kilogram from the rock. Which mass hangs from the cable?',
  missCues: [
    { value: SAMPLE.lift / SAMPLE.total, cue: 'The cable pulls up, but Mars still pulls down.' },
    { value: (SAMPLE.lift - SAMPLE.weight) / SAMPLE.total, cue: '11.1 N is the rock’s weight. The box has weight too.' },
    { value: gMars, cue: 'That is the local field strength. Use it to find the total downward force.' },
    { value: (SAMPLE.lift - SAMPLE.weight) / SAMPLE.mass, cue: 'The cable moves the box as well as the rock.' },
  ],
  feedback: 'The field sets the weight. The net force sets the acceleration.',
  why: 'Mars pulls with 11.1 ÷ 3 = 3.7 N per kilogram. Rock and box weigh 5 × 3.7 = 18.5 N. Taking up as positive gives a = (22.5 − 18.5) ÷ 5 = +0.80 m/s².',
};
export const liftLog: ResponseScreen = {
  id: 'lift-log', kind: 'response',
  fig: study('lift-log', 'Lift brake test'),
  prompt: 'A lift descends at 3.0 m/s. As it brakes, the floor pushes up on a 50 kg rider with a constant 565.5 N. How long until it stops? Use g = 9.81 m/s². Answer in s.',
  answer: { value: -BRAKING_LIFT.u / stopA, tolerance: 0.01, unit: 's' },
  hint: 'Take up as positive. Find the net force, then use the change in velocity.',
  missCues: [
    { value: BRAKING_LIFT.u / stopA, cue: 'Time must be positive. The final velocity is zero and the initial velocity is negative.' },
    { value: stopA, cue: 'That is the speed lost each second. How many seconds does it take to lose 3.0 m/s?' },
    { value: -BRAKING_LIFT.u * BRAKING_LIFT.mass / BRAKING_LIFT.reaction, cue: 'The floor’s push is not the resultant. Include the rider’s weight.' },
  ],
  feedback: 'The lift is travelling down but accelerating up.',
  why: 'Take up as positive. Weight = 50 × 9.81 = 490.5 N. The net force is 565.5 − 490.5 = 75 N up, so a = +1.5 m/s². From −3.0 m/s to rest takes 3.0 ÷ 1.5 = 2.0 s.',
};
export const dragLoad: ResponseScreen = {
  id: 'drag-load', kind: 'response',
  fig: study('drag-load', 'Two parachute drops'),
  prompt: 'A 2 kg load falls steadily at 8 m/s. A 9 kg load has twice the drag constant k. With D = kv² and no upthrust, find its terminal speed in m/s.',
  answer: { value: terminalVelocity(DELIVERIES.second, firstK * DELIVERIES.factor), tolerance: 0.05, unit: 'm/s' },
  hint: 'At steady speed, compare mg ÷ k for the two loads. Is that the ratio of speeds or squared speeds?',
  missCues: [
    { value: DELIVERIES.speed * DELIVERIES.second / (DELIVERIES.mass * DELIVERIES.factor), cue: 'That factor applies to v². How does it change v?' },
    { value: terminalVelocity(DELIVERIES.second, firstK), cue: 'The second canopy has twice the drag constant. Account for both changes.' },
    { value: DELIVERIES.speed, cue: 'Mass and drag constant have changed by different factors.' },
  ],
  feedback: 'A wider canopy only partly offsets the extra weight.',
  why: 'At terminal speed kv² = mg. The mass increases by 9 ÷ 2, while k doubles. So v² increases by (9 ÷ 2) ÷ 2 = 2.25. Multiply 8 m/s by √2.25 = 1.5 to get 12 m/s.',
};
