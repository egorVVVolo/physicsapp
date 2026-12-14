import { kineticEnergy } from '../../physics/energy.ts';
import { fixed } from '../../physics/format.ts';
import { tripDistance, tripDisplacement } from '../../physics/kinematics.ts';
import { stickVelocity } from '../../physics/momentum.ts';
import { stiffnessFromPair } from '../../physics/springs.ts';
import { keepUnitsIn } from '../units.ts';

export type UnitOneItem = {
  readonly id: string;
  readonly levelId: string;
  readonly label: string;
  readonly lessonId: string;
  readonly prompt: string;
  readonly options: readonly { readonly id: string; readonly label: string; readonly hint?: string }[];
  readonly correctId: string;
  readonly why: string;
};

const puck = { u: -6, phases: [{ dt: 4, a: 2 }] };
const distance = tripDistance(0, 4, puck);
const joined = stickVelocity(3, 2, 1, -4);
const remaining = 100 * kineticEnergy(1, 4) / kineticEnergy(1, 8);
const stiffness = fixed(stiffnessFromPair(3, 0.12, 7, 0.14), 0);

// One sample per section. These are lesson pointers, not scored Practice items.
export const unitOneCheck: readonly UnitOneItem[] = keepUnitsIn<readonly UnitOneItem[]>([
  {
    id: 'puck-turn', levelId: 'motion', label: 'Motion', lessonId: 'velocity-graph',
    prompt: 'A puck’s velocity rises uniformly from −6 m/s to +2 m/s in 4 s. How far does it travel?',
    options: [
      { id: 'gap', label: `${Math.abs(tripDisplacement(0, 4, puck))} m`, hint: 'That is the start-to-finish gap. Find each leg of the trip separately.' },
      { id: 'both-legs', label: `${distance} m` },
      { id: 'mean-speed', label: '16 m', hint: 'Averaging the two speeds misses the stop. When is the velocity zero?' },
    ],
    correctId: 'both-legs',
    why: `Velocity rises by 2 m/s each second, reaching zero at 3 s. Add both triangles on the velocity graph: 9 m + 1 m = ${distance} m.`,
  },
  {
    id: 'lowering-crate', levelId: 'forces', label: 'Forces', lessonId: 'f-ma',
    prompt: 'A cable lowers a crate at decreasing speed. Ignore drag. How does tension compare with the crate’s weight?',
    options: [
      { id: 'greater', label: 'Greater than its weight' },
      { id: 'equal', label: 'Equal to its weight', hint: 'Balanced forces would keep the crate moving at a steady speed.' },
      { id: 'less', label: 'Less than its weight', hint: 'The crate moves down. Which way must the net force act to slow it?' },
    ],
    correctId: 'greater',
    why: 'The crate moves down but accelerates up. The cable must pull up harder than gravity pulls down.',
  },
  {
    id: 'carts-stick', levelId: 'momentum-moments', label: 'Collisions', lessonId: 'collisions',
    prompt: 'On a smooth level track, two carts stick together: 3 kg at 2 m/s right, 1 kg at 4 m/s left. New velocity?',
    options: [
      { id: 'mean-velocity', label: '1 m/s left', hint: 'A simple average treats the carts as if they have equal masses.' },
      { id: 'unsigned', label: '2.5 m/s right', hint: 'The carts approach each other. Give their momenta opposite signs.' },
      { id: 'shared', label: `${joined} m/s right` },
    ],
    correctId: 'shared',
    why: `Take right as positive. Total momentum is 3 × 2 − 1 × 4 = +2 kg m/s. Divide by 4 kg to get ${joined} m/s right.`,
  },
  {
    id: 'skier-brakes', levelId: 'energy', label: 'Energy', lessonId: 'ke-gpe',
    prompt: 'A skier slows from 8 m/s to 4 m/s. What percentage of the initial kinetic energy is lost?',
    options: [
      { id: 'remaining', label: `${remaining}%`, hint: 'That is the energy left. What percentage is missing?' },
      { id: 'linear', label: '50%', hint: 'Speed halves. How does speed enter the kinetic energy equation?' },
      { id: 'lost', label: `${100 - remaining}%` },
    ],
    correctId: 'lost',
    why: `Kinetic energy depends on speed squared. The skier keeps (4/8)² = ${remaining}% of the original energy and loses ${100 - remaining}%.`,
  },
  {
    id: 'boat-load', levelId: 'fluids', label: 'Fluids', lessonId: 'density-upthrust',
    prompt: 'A boat floats in fresh water, then in denser seawater. Same load. How does the displaced water change?',
    options: [
      { id: 'floats', label: 'Same mass, less volume' },
      { id: 'fixed-hull', label: 'More mass, same volume', hint: 'The hull keeps its shape, but must the same part stay underwater?' },
      { id: 'less-both', label: 'Less mass, less volume', hint: 'Would a smaller weight of displaced water still support the same load?' },
    ],
    correctId: 'floats',
    why: 'The displaced water still weighs as much as the loaded boat. In denser water that mass takes up less space.',
  },
  {
    id: 'spring-readings', levelId: 'materials', label: 'Materials', lessonId: 'hooke',
    prompt: 'A spring obeys Hooke’s law. It is 12 cm long at 3 N and 14 cm at 7 N. What is its stiffness?',
    options: [
      { id: 'full-length', label: '50 N/m', hint: '14 cm is the entire length. How much longer did the spring get?' },
      { id: 'gradient', label: `${stiffness} N/m` },
      { id: 'full-load', label: '350 N/m', hint: 'The spring already carried 3 N. What extra force caused the stretch?' },
    ],
    correctId: 'gradient',
    why: `An extra 4 N stretches the spring by 2 cm. Divide the changes: 4 N / 0.02 m = ${stiffness} N/m.`,
  },
]);
