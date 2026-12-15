import { apparentWeight, massOf } from '../../physics/fluids.ts';
import { rate, rounded } from '../../physics/motion-lab.ts';
import { author, type FreshItem } from './motion/fresh-author.ts';

const float = author('density-upthrust');
const drag = author('viscosity');
const cylinder = { kind: 'cylinder', before: 40, after: 70 } as const;
const fall = { kind: 'fall', gap: 6, times: [2, 5, 8] } as const;

export const fluidsItems: readonly FreshItem[] = [
  float('float-stone', {
    family: 'cylinder-mass', title: 'The sunken stone', representation: 'word',
    mistake: 'final-reading-as-volume', visual: cylinder,
    prompt: 'A stone of density 3 g/cm³ sinks fully into the water. Find its mass in g.',
    value: rounded(massOf(3000, (cylinder.after - cylinder.before) * 1e-6) * 1000), unit: 'g',
    cues: [
      [210, 'The final reading includes the water that was already there.'],
      [30, 'That is a volume. How many grams are in each cubic centimetre?'],
      [10, 'Each cubic centimetre contributes 3 g. Count all those groups.'],
    ],
    hint: 'Which part of the final reading comes from the stone?',
    feedback: 'The rise in volume tells you how much space the stone takes up.',
    why: 'The stone displaces 70 − 40 = 30 cm³ of water. At 3 g per cm³, its mass is 3 × 30 = 90 g.',
  }),
  float('float-twins', {
    family: 'fraction-immersed', title: 'Two floats', representation: 'reasoning',
    mistake: 'whole-float-volume',
    prompt: 'Two equal-volume floats sit in the same water. Half of A and ¾ of B are submerged. Compare upthrusts.',
    options: [
      ['Both get the same', 'Only the part below the surface pushes water aside.'],
      ['B gets 1.5 times as much'],
      ['B gets twice as much', 'Twice the submerged volume of A would put all of B underwater.'],
    ], right: 1,
    hint: 'Count the submerged quarters of each float.',
    feedback: 'More water displaced means more upthrust.',
    why: 'A displaces two quarters of its volume and B displaces three. In the same water the upthrust ratio is 3 ÷ 2 = 1.5.',
  }),
  float('float-anchor', {
    family: 'tethered-buoy', title: 'Tied to the seabed', representation: 'word',
    mistake: 'tether-direction',
    prompt: 'A vertical rope holds a 9 N buoy still underwater. Upthrust is 15 N. Find the rope tension in N.',
    value: -apparentWeight(9, 15), unit: 'N',
    cues: [
      [24, 'Weight and upthrust act in opposite directions.'],
      [15, 'The buoy’s own weight already supplies some of the downward pull.'],
      [-6, 'The rope pulls down. Give the size of that pull as a positive number.'],
    ],
    hint: 'Which way would the buoy move if the rope broke?',
    feedback: 'The rope balances the lift left over after weight.',
    why: 'Water pushes up with 15 N. Weight pulls down with 9 N, so the rope must pull down with 15 − 9 = 6 N.',
  }),
  drag('drag-frames', {
    family: 'falling-bead-clock', title: 'A bead in oil', representation: 'word',
    mistake: 'clock-as-duration', visual: fall,
    prompt: 'The clock keeps running as a bead passes three marks. Find its steady speed in cm/s.',
    value: rate(2 * fall.gap, fall.times[2] - fall.times[0]), unit: 'cm/s',
    cues: [
      [1.5, 'The clock was already running when the bead crossed the first mark.'],
      [1, 'From the first mark to the last the bead crosses two gaps.'],
      [0.5, 'Seconds per centimetre is the other way round. Find centimetres per second.'],
    ],
    hint: 'How much time passes between two neighbouring marks?',
    feedback: 'Equal times for equal gaps support a steady speed.',
    why: 'Each 6 cm gap takes 3 s: first 5 − 2, then 8 − 5. The speed is 6 ÷ 3 = 2 cm/s.',
  }),
  drag('drag-tow', {
    family: 'tow-drag-product', title: 'Towing tiny spheres', representation: 'reasoning',
    mistake: 'stokes-radius-only',
    prompt: 'Two spheres move through the same oil in Stokes flow. B has twice A’s radius but half its speed. Compare drag.',
    options: [
      ['B has half the drag', 'B is slower, but its radius has changed too.'],
      ['B has twice the drag', 'Doubling the radius would do that at the same speed.'],
      ['Equal drag'],
    ], right: 2,
    hint: 'In Stokes’ law, which two factors change between the spheres?',
    feedback: 'At fixed viscosity, drag scales with radius times speed.',
    why: 'Stokes drag is 6πηrv. The radius doubles and speed halves, so the product rv stays the same.',
  }),
  drag('drag-bias', {
    family: 'viscosity-weight-bias', title: 'A missing force', representation: 'reasoning',
    mistake: 'weight-as-drag',
    prompt: 'A bead sinks in oil at terminal speed. Jo uses its weight as Stokes drag. How is the viscosity estimate affected?',
    options: [
      ['Too high'],
      ['Too low', 'Upthrust helps support the bead. Does drag have to balance all the weight?'],
      ['No change', 'Zero net force includes upthrust as well as drag and weight.'],
    ], right: 0,
    hint: 'Draw both upward forces. What share of the weight does drag balance?',
    feedback: 'Ignoring upthrust makes the oil seem too viscous.',
    why: 'Drag is weight minus upthrust. Using the full weight overstates drag. At the measured speed, η = drag ÷ (6πrv) is then too high.',
  }),
];
