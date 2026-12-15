import { kineticEnergy, speedFromKinetic } from '../../physics/energy.ts';
import { fixed, signed } from '../../physics/format.ts';
import { tripDistance, tripDisplacement } from '../../physics/kinematics.ts';
import { stickVelocity } from '../../physics/momentum.ts';
import { extensionFor, stiffnessFromPair } from '../../physics/springs.ts';
import { keepUnitsIn } from '../units.ts';

export type CheckQuestion = {
  readonly id: string;
  readonly prompt: string;
  readonly options: readonly { readonly id: string; readonly label: string; readonly hint?: string }[];
  readonly correctId: string;
  readonly why: string;
  readonly takeaway: string;
};

export type UnitOneItem = CheckQuestion & {
  readonly levelId: string;
  readonly label: string;
  readonly lessonId: string;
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
    takeaway: 'Both legs add to the distance, even when velocity changes sign.',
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
    takeaway: 'To slow a downward motion, the net force must point up.',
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
    takeaway: 'The carts carry momentum in opposite directions.',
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
    takeaway: 'Halving the speed leaves a quarter of the kinetic energy.',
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
    takeaway: 'The same weight of denser water takes up less space.',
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
    takeaway: 'Use the change in length, not the whole length.',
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

// Practice after review is intentionally separate from the six-item receipt.
// The idea stays the same, but the learner must reason about a different case.
const glider = { u: 4, phases: [{ dt: 3, a: -2 }] };
const drift = signed(tripDisplacement(0, 3, glider), 0);
const speedFactor = speedFromKinetic(1, 9 * kineticEnergy(1, 1));
const unloaded = fixed(100 * (0.10 - extensionFor(2, stiffnessFromPair(2, 0.10, 6, 0.14))), 0);

export const unitOneCases = keepUnitsIn<Readonly<Record<string, CheckQuestion>>>({
  'puck-turn': {
    id: 'glider-return',
    prompt: 'A glider’s velocity falls uniformly from +4 m/s to −2 m/s in 3 s. What is its displacement?',
    options: [
      { id: 'final-sign', label: '−3 m', hint: 'The glider ends up moving backwards. Which leg covered more ground?' },
      { id: 'distance', label: `+${tripDistance(0, 3, glider)} m`, hint: 'That adds both legs. Does moving back increase your displacement?' },
      { id: 'net', label: `${drift} m` },
    ],
    correctId: 'net',
    takeaway: 'The part below zero cancels some of the forward displacement.',
    why: `At 2 s the glider turns. The first triangle gives +4 m and the second gives −1 m. Add the signed areas: ${drift} m.`,
  },
  'lowering-crate': {
    id: 'lift-brakes',
    prompt: 'You stand on scales in a lift going up. It slows. How does the upward push compare with your weight?',
    options: [
      { id: 'more', label: 'More', hint: 'You are moving up. Are you gaining or losing upward speed?' },
      { id: 'less', label: 'Less' },
      { id: 'same', label: 'Same', hint: 'Equal forces would keep you moving at constant speed.' },
    ],
    correctId: 'less',
    takeaway: 'To slow you on the way up, the net force must point down.',
    why: 'You accelerate downwards. Gravity pulls harder than the scales push up, so they read less than they did at rest.',
  },
  'carts-stick': {
    id: 'carts-cancel',
    prompt: 'Two carts stick together on a smooth level track: 1 kg at 6 m/s right, 3 kg at 2 m/s left. What happens next?',
    options: [
      { id: 'stationary', label: 'Stop' },
      { id: 'fast', label: 'Right', hint: 'The faster cart is lighter. Compare mass times velocity for each cart.' },
      { id: 'heavy', label: 'Left', hint: 'The heavier cart is slower. Does it carry more momentum?' },
    ],
    correctId: 'stationary',
    takeaway: 'Different speeds and masses can still give equal, opposite momenta.',
    why: `Take right as positive. Total momentum is 1 × 6 − 3 × 2 = 0 kg m/s. The carts stick, so both stop (${stickVelocity(1, 6, 3, -2)} m/s).`,
  },
  'skier-brakes': {
    id: 'bike-roll',
    prompt: 'A rider and bike now have 9 times their initial kinetic energy. How many times as fast are they moving?',
    options: [
      { id: 'linear', label: '9×', hint: 'Nine times the speed would give 81 times the kinetic energy.' },
      { id: 'root', label: `${speedFactor}×` },
      { id: 'square', label: '81×', hint: 'You squared the energy ratio. Which quantity is squared in ½mv²?' },
    ],
    correctId: 'root',
    takeaway: 'The mass stays the same, so the speed ratio squared must be nine.',
    why: `Kinetic energy is ½mv². The same mass moves ${speedFactor} times as fast because ${speedFactor} × ${speedFactor} = 9.`,
  },
  'boat-load': {
    id: 'dog-boards',
    prompt: 'An 8 kg dog boards a raft. Once it floats steadily again, how does the mass of displaced water change?',
    options: [
      { id: 'less', label: '−8 kg', hint: 'The raft must now support the dog too. Does it need less upthrust?' },
      { id: 'unchanged', label: '0 kg', hint: 'The raft keeps its shape. Does it sit at the same depth?' },
      { id: 'more', label: '+8 kg' },
    ],
    correctId: 'more',
    takeaway: 'A floating raft displaces the extra mass it carries.',
    why: 'The extra upthrust must balance the dog’s weight. The raft sinks a little deeper, displacing 8 kg more water.',
  },
  'spring-readings': {
    id: 'spring-rest',
    prompt: 'A spring obeys Hooke’s law. It is 10 cm long at 2 N and 14 cm at 6 N. How long is it unloaded?',
    options: [
      { id: 'first', label: '10 cm', hint: 'At 10 cm, the spring still has a 2 N load. Remove that load too.' },
      { id: 'change', label: '4 cm', hint: 'That is a change in length. How much does each newton add?' },
      { id: 'rest', label: `${unloaded} cm` },
    ],
    correctId: 'rest',
    takeaway: 'Work backwards from the shorter spring to find its unloaded length.',
    why: `An extra 4 N adds 4 cm, so each newton adds 1 cm. Take away the first 2 N: 10 cm − 2 cm = ${unloaded} cm.`,
  },
});
