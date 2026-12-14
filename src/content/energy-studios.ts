// Two insertions per route: a model to test the prediction, and a fresh, unaided
// numerical problem before the existing Skill check. All quantities are SI.
import { kineticEnergy, potentialChange, speedFromKinetic } from '../physics/energy.ts';
import { efficiency } from '../physics/power.ts';
import { workDone } from '../physics/work.ts';
import type { RatedTestCar } from '../figures/energy-layout.ts';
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
  instruction: 'A moving case slides right. Swing the pull past 90°. Compare 60° with 120°. Read both work values.',
  fig: { kind: 'platform', header: 'Fixed pull', lanes: [{ name: 'TEST', how: 'pull', load: 'suitcase', angle: 30, F: 20 }],
    dist: 4, forces: true, split: true, work: 'shown' },
  slider: { min: 0, max: 180, step: 5, tick: 30, label: 'Pull from the direction of travel', unit: '°', symbol: 'θ', dp: 0, start: 30 },
  question: {
    prompt: 'The case moves 4 m right in both trials. How does the work at 60° compare with the work at 120°?',
    options: [
      { id: 'zero', label: 'Zero at both angles', hint: 'Only the setting at 90° has no horizontal part. Check where each arrow points along the floor.' },
      { id: 'positive', label: 'Equal and both positive', hint: 'At 120° the horizontal part pulls left, but the case goes right.' },
      { id: 'negative', label: 'Equal size, opposite signs', correct: true },
    ],
    right: 'The upward parts match. Along the floor, 10 N right does +40 J, while 10 N left does −40 J. It is the horizontal part that changes sign.',
  },
};

const barrierCar = { kind: 'kinetic', m: 400, v: 10, square: 'shown', energyCap: 25000 } satisfies RatedTestCar;

export const testTrack: ExploreScreen = {
  id: 'test-track', kind: 'explore',
  instruction: `Find the fastest whole speed within the ${barrierCar.energyCap / 1000} kJ cap.`,
  fig: barrierCar,
  slider: { min: 0, max: 20, step: 1, tick: 5, label: 'Test speed', unit: 'm s⁻¹', symbol: 'v', dp: 0, start: 10 },
  question: {
    prompt: 'Each cell is worth half as much for a 200 kg car. What is its fastest whole-number speed within 25 kJ?',
    options: [
      { id: 'half', label: '11 m s⁻¹', hint: 'That was best at 400 kg. At each speed the 200 kg car carries half as much energy.' },
      { id: 'fourth', label: '15 m s⁻¹', correct: true },
      { id: 'lost', label: '16 m s⁻¹', hint: 'Set the 400 kg car to 16. Half of its reading still exceeds 25 kJ.' },
    ],
    right: 'The 400 kg car can reach 11 m/s: 24.2 kJ. Halve the mass and the same square has half the energy. At 15 m/s the lighter car has 22.5 kJ; at 16 m/s it has 25.6 kJ.',
  },
};

export const dropBench: ExploreScreen = {
  id: 'drop-bench', kind: 'explore',
  instruction: 'Find when the camera fires: equal energy stores. Ignore drag.',
  fig: { kind: 'cliff', h: 10, u: 0, m: 1, stones: [{ id: 'D', angle: -90 }], follow: 'D' },
  slider: { min: 0, max: 1.4, step: 0.05, tick: 0.2, label: 'Time since release', unit: 's', symbol: 't', dp: 2, start: 0 },
  question: {
    prompt: 'Double the stone’s mass, not the height. When will the camera trigger now?',
    options: [
      { id: 'lost', label: 'Earlier', hint: 'A heavier stone has more weight but also more mass to accelerate. The fall is still at g.' },
      { id: 'ke', label: 'At the same time', correct: true },
      { id: 'heat', label: 'Later', hint: 'Both energy stores double at every point. Does that change when they are equal?' },
    ],
    right: 'The stores are equal after about 1.01 s: the stone has fallen halfway. Both stores double for the heavier stone. The ratio and the fall time stay the same.',
  },
};

export const gatePair: ExploreScreen = {
  id: 'gate-pair', kind: 'explore',
  instruction: 'Set the speed so the rider covers 8 m in one second. Note the drag, then plan a second timing gate.',
  fig: { kind: 'ride', k: 0.25, v: 4, perSecond: true },
  slider: { min: 2, max: 12, step: 1, tick: 2, label: 'Steady speed', unit: 'm s⁻¹', symbol: 'v', dp: 0, start: 4 },
  question: {
    prompt: 'At 8 m/s the drag is 16 N. The next gate is 16 m away, not 8 m. How do work and power (work per second) change?',
    options: [
      { id: 'force', label: 'Twice the work and power', hint: 'Doubling the distance also doubles the time. Compare joules per second.' },
      { id: 'steady', label: 'Same work and power', hint: 'The drag stays fixed, but it acts for 16 m instead of 8 m.' },
      { id: 'work', label: 'Twice the work, same power', correct: true },
    ],
    right: 'The longer trip draws 16 × 16 = 256 J in 2 s. The shorter trip draws 128 J in 1 s. The work doubles, but both need 128 W.',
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
