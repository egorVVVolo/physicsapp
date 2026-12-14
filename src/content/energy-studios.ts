// Two insertions per route: a model to test the prediction, and a fresh, unaided
// numerical problem before the existing Skill check. All quantities are SI.
import { kineticEnergy, potentialChange, speedFromKinetic } from '../physics/energy.ts';
import { efficiency } from '../physics/power.ts';
import { workDone } from '../physics/work.ts';
import type { ExploreScreen, ResponseScreen } from './types.ts';

// v2 saves include the Skill check divider, the optional challenge and the
// finished index. Indices before the prediction and all original graded IDs stay put.
export function studioRoute(oldStoryLength: number, withChallenge = false) {
  const end = oldStoryLength + 1 + 4 + Number(withChallenge);
  return {
    progressRevision: 1,
    resumeFrom: {
      revision: undefined,
      indices: Array.from({ length: end + 1 }, (_, i) => i + Number(i >= 2) + Number(i >= oldStoryLength)),
    },
  };
}

export const turnPull: ExploreScreen = {
  id: 'turn-pull', kind: 'explore',
  instruction: 'A moving case slides right. Swing the pull past 90°. Find a setting where the pull takes energy out.',
  fig: { kind: 'platform', header: 'Fixed pull', lanes: [{ name: 'TEST', how: 'pull', load: 'suitcase', angle: 30, F: 20 }],
    dist: 4, forces: true, split: true, work: 'shown' },
  slider: { min: 0, max: 180, step: 5, tick: 30, label: 'Pull from the direction of travel', unit: '°', symbol: 'θ', dp: 0, start: 30 },
  question: {
    prompt: 'At 120° the case still slides right. What is the sign of the work done by the pull?',
    options: [
      { id: 'zero', label: 'Zero', hint: 'At 90° the pull is vertical. At 120° which way does its horizontal part point?' },
      { id: 'positive', label: 'Positive', hint: 'The case goes right. Compare that with the horizontal part of the force.' },
      { id: 'negative', label: 'Negative', correct: true },
    ],
    right: 'The pull has a 10 N component to the left. Over 4 m to the right it does −40 J of work.',
  },
};

export const testTrack: ExploreScreen = {
  id: 'test-track', kind: 'explore',
  instruction: 'Tune this 400 kg test car to 20 kJ of kinetic energy. Now halve its speed. How much energy remains?',
  fig: { kind: 'kinetic', m: 400, v: 4, square: 'shown' },
  slider: { min: 0, max: 20, step: 1, tick: 5, label: 'Test speed', unit: 'm s⁻¹', symbol: 'v', dp: 0, start: 4 },
  question: {
    prompt: 'At 10 m s⁻¹ the test car has 20 kJ. How much does it have at 5 m s⁻¹?',
    options: [
      { id: 'half', label: '10 kJ', hint: 'Both sides of the square shrink. Compare the area, not just its width.' },
      { id: 'fourth', label: '5 kJ', correct: true },
      { id: 'lost', label: '15 kJ', hint: 'That is the energy removed. Look at the area still filled.' },
    ],
    right: 'Half the width and half the height leave a quarter of the area: 5 kJ. For mass m and speed v, Ek = ½mv².',
  },
};

export const dropBench: ExploreScreen = {
  id: 'drop-bench', kind: 'explore',
  instruction: 'Drop a stone from rest without air resistance. Stop at 1.00 s and compare its two energy stores.',
  fig: { kind: 'cliff', h: 10, u: 0, m: 1, stones: [{ id: 'D', angle: -90 }], follow: 'D' },
  slider: { min: 0, max: 1.4, step: 0.05, tick: 0.2, label: 'Time since release', unit: 's', symbol: 't', dp: 2, start: 0 },
  question: {
    prompt: 'At 1.00 s the stone is about halfway down. What happened to the energy it lost in height?',
    options: [
      { id: 'lost', label: 'It left the system', hint: 'Compare the top of the combined column now and at release.' },
      { id: 'ke', label: 'It became kinetic energy', correct: true },
      { id: 'heat', label: 'It warmed the air', hint: 'This model leaves out drag. Which store gains as the speed rises?' },
    ],
    right: 'The 1 kg stone loses about 48 J of gravitational potential energy (GPE) and gains the same amount of kinetic energy.',
  },
};

export const gatePair: ExploreScreen = {
  id: 'gate-pair', kind: 'explore',
  instruction: 'Place the next road marker 8 m away by changing the speed. The rider passes one marker each second.',
  fig: { kind: 'ride', k: 0.25, v: 4, perSecond: true },
  slider: { min: 2, max: 12, step: 1, tick: 2, label: 'Steady speed', unit: 'm s⁻¹', symbol: 'v', dp: 0, start: 4 },
  question: {
    prompt: 'At 8 m s⁻¹ the drag is 16 N. How much work must the rider do against it each second?',
    options: [
      { id: 'force', label: '16 J', hint: 'That would cover one metre. How far does she go in a second?' },
      { id: 'steady', label: '0 J', hint: 'The forces balance, but she still moves against the air.' },
      { id: 'work', label: '128 J', correct: true },
    ],
    right: 'Each metre costs 16 J. In one second she covers 8 m, so she transfers 128 J. That rate is 128 watts.',
  },
};

const tug = { kind: 'energyTask', scene: 'return-tug', force: 50, angle: 60, distance: 6, drag: 35 } as const;
const boost = { kind: 'energyTask', scene: 'motor-boost', mass: 200, speed: 3, work: 1600 } as const;
const buffer = { kind: 'energyTask', scene: 'buffer-strip', mass: 5, speed: 2, rise: 2, distance: 3, drag: 4 } as const;
const pump = { kind: 'energyTask', scene: 'pump-audit', input: 7500, heating: 1200, sound: 300 } as const;

export const returnTug: ResponseScreen = {
  id: 'return-tug', kind: 'response', fig: tug,
  prompt: 'The sled slides right for 6 m on level snow. The rope and friction are the only forces doing work. Find the net work in J, including its sign.',
  answer: { value: workDone(tug.force, tug.distance, tug.angle) - workDone(tug.drag, tug.distance), unit: 'J', tolerance: 0.01 },
  hint: 'Resolve the rope along the snow. Which force takes energy away?',
  missCues: [
    { value: 150, cue: 'That covers the rope. Include the work done by friction.' },
    { value: 60, cue: 'Friction is larger than the forward pull. Does the sled gain or lose energy?' },
    { value: 90, cue: 'The 50 N rope slopes upward. How much of it points right?' },
    { value: 360, cue: 'The forces have opposite horizontal components. Should both works be positive?' },
    { value: 0, cue: 'Level snow fixes the height, not the speed.' },
  ],
  feedback: 'Friction takes out more energy than the rope supplies.',
  why: 'The rope pulls forwards with 50 cos 60° = 25 N, so it does +150 J. Friction does −35 × 6 = −210 J. Together they do −60 J: the sled slows down.',
};

export const motorBoost: ResponseScreen = {
  id: 'motor-boost', kind: 'response', fig: boost,
  prompt: 'A moving cart gets a boost on a level track. Ignore resistance and wheel rotation. Find the speed after the boost in m/s.',
  answer: { value: speedFromKinetic(boost.mass, kineticEnergy(boost.mass, boost.speed) + boost.work), unit: 'm/s', tolerance: 0.01 },
  hint: 'Count the kinetic energy already in the cart before adding the motor’s work.',
  missCues: [
    { value: 4, cue: 'That speed would fit a cart starting from rest. Check its entry speed.' },
    { value: 25, cue: 'You have found speed squared. What gives speed?' },
    { value: 7, cue: 'The motor adds energy. Combine the two energies before converting to speed.' },
    { value: 3, cue: 'That is the entry speed. The motor adds energy on the level track.' },
  ],
  feedback: 'The motor adds to the cart’s existing kinetic energy.',
  why: 'At entry, ½ × 200 × 3² = 900 J. The boost adds 1.60 kJ, so the cart leaves with 2500 J. Its speed is √(2 × 2500 ÷ 200) = 5 m/s.',
};

export const bufferStrip: ResponseScreen = {
  id: 'buffer-strip', kind: 'response', fig: buffer,
  prompt: 'A parcel slides down a smooth chute, then across a rough strip. Find its kinetic energy after the strip in J. Use g = 9.81 N kg⁻¹.',
  answer: { value: kineticEnergy(buffer.mass, buffer.speed) + potentialChange(buffer.mass, buffer.rise) - workDone(buffer.drag, buffer.distance), unit: 'J', tolerance: 0.051 },
  hint: 'Count the entry energy and the drop. Friction acts only on the level strip.',
  missCues: [
    { value: 108.1, cue: 'That is the energy at the foot of the chute, before the rough strip.' },
    { value: 86.1, cue: 'The parcel is already moving at the top. Include that energy too.' },
    { value: 100.1, cue: 'Friction acts over the strip length, not over the drop.' },
    { value: 120.1, cue: 'The strip resists motion. What sign does its work have?' },
  ],
  feedback: 'The drop adds energy; the rough strip takes some back.',
  why: 'The parcel starts with ½ × 5 × 2² = 10 J. The drop adds 5 × 9.81 × 2 = 98.1 J. Friction removes 4 × 3 = 12 J, leaving 96.1 J.',
};

export const pumpAudit: ResponseScreen = {
  id: 'pump-audit', kind: 'response', fig: pump,
  prompt: 'A pump raises water. The meter shows all other transfers for one cycle. No energy stays in the pump. Find its efficiency in %.',
  answer: { value: 100 * efficiency(pump.input - pump.heating - pump.sound, pump.input), unit: '%', tolerance: 0.01 },
  hint: 'Use the same cycle for input and output. Which transfers do not lift water?',
  missCues: [
    { value: 20, cue: 'That is the share leaving as sound and heating. What share lifts water?' },
    { value: 0.8, cue: 'That is a fraction. Convert it to a percentage.' },
    { value: 84, cue: 'You allowed for heating. What about sound?' },
    { value: 96, cue: 'Some energy heats the surroundings, too. Include both non-useful transfers.' },
    { value: 125, cue: 'The pump cannot provide more useful energy than it takes in. Check the denominator.' },
  ],
  feedback: 'Both sound and heating reduce the share left to raise the water.',
  why: 'Input = 7.50 kJ = 7500 J. The water gains 7500 − 1200 − 300 = 6000 J. Its useful share is 6000 ÷ 7500 = 0.80, or 80%.',
};
