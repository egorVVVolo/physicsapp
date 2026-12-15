import { kineticEnergy } from '../../physics/energy.ts';
import { efficiency, inputFor, powerFromForce } from '../../physics/power.ts';
import { forceFromWork, workDone } from '../../physics/work.ts';
import { author, type FreshItem } from './motion/fresh-author.ts';

const work = author('work'), stores = author('ke-gpe');
const budget = author('conservation'), rate = author('power');

const brake = { kind: 'work', force: -7, distance: 4 } as const;
const lift = { kind: 'bars', unit: 'm', entries: [
  { label: 'Start', value: 4 }, { label: 'Peak', value: 9 }, { label: 'Finish', value: 7 },
] } as const;
const sled = { kind: 'bars', unit: 'J', entries: [
  { label: 'Start KE', value: 12 }, { label: 'GPE lost', value: 8 }, { label: 'Heating', value: 5 },
] } as const;
const fan = { kind: 'bars', unit: 'W', entries: [
  { label: 'Input', value: 50 }, { label: 'Heating', value: 20 },
] } as const;
const rise = workDone(12, lift.entries[2].value - lift.entries[0].value);
const exit = sled.entries[0].value + sled.entries[1].value - sled.entries[2].value;
const percent = 100 * efficiency(fan.entries[0].value - fan.entries[1].value, fan.entries[0].value);

export const energyItems: readonly FreshItem[] = [
  work('work-tray', {
    family: 'support-does-negative-work', title: 'Café shift', representation: 'reasoning',
    mistake: 'work-sign-from-force-alone',
    prompt: 'A waiter supports a tray with an upward force. When does this force do negative work on the tray?',
    options: [
      ['Lifting the tray', 'Here the force and the motion point the same way.'],
      ['Carrying it level', 'The motion is perpendicular to the support force.'],
      ['Lowering the tray'],
    ], right: 2,
    hint: 'Compare the direction of the hand’s force with the tray’s displacement.',
    feedback: 'The upward force opposes the downward movement.',
    why: 'When the tray moves down, the upward force does negative work. It does positive work on the way up and zero work during level motion.',
  }),
  work('work-brake', {
    family: 'signed-transfer-with-opposing-force', title: 'Brake test', representation: 'word', visual: brake,
    mistake: 'work-against-instead-of-work-by',
    prompt: 'Find the signed work done by the brake on the moving cart in J.',
    value: workDone(Math.abs(brake.force), brake.distance, 180), unit: 'J',
    cues: [
      [28, 'That is the energy removed. Check the sign of the work done by the brake.'],
      [-7, 'That is the force. How far does it act?'],
      [0, 'The forces could balance, but the question asks about the brake alone.'],
    ],
    hint: 'Compare the brake force arrow with the displacement arrow.',
    feedback: 'The brake takes energy from the cart.',
    why: 'The cart travels 4 m to the right while the brake pushes 7 N left. The work done by the brake is −7 × 4 = −28 J.',
  }),
  work('work-angle', {
    family: 'recover-rope-force-from-work', title: 'Rescue sled', representation: 'word',
    mistake: 'horizontal-component-as-tension',
    prompt: 'A rope at 60° above horizontal does 45 J of work as a sled moves 5 m horizontally. Find the constant tension in N.',
    value: forceFromWork(45, 5) / 0.5, unit: 'N',
    cues: [
      [9, 'That is just the horizontal component. The rope slopes upwards.'],
      [4.5, 'The whole pull must be larger than its horizontal part.'],
      [225, 'Divide the work by the distance to find the forward force.'],
    ],
    hint: 'Only half the tension pulls forward: cos 60° = ½.',
    feedback: 'The tension is twice its horizontal component.',
    why: 'The horizontal pull is 45 ÷ 5 = 9 N. At 60° that is half the tension, so the rope pulls with 18 N.',
  }),

  stores('stores-race', {
    family: 'equal-kinetic-energy-unequal-masses', title: 'Photo finish', representation: 'reasoning',
    mistake: 'speed-inverse-to-mass-for-equal-energy',
    prompt: 'Cart A has four times the mass of cart B. They have equal kinetic energy. What is A’s speed?',
    options: [
      ['A quarter of B’s', 'A quarter of the speed gives one sixteenth of the speed squared.'],
      ['Half B’s speed'],
      ['Twice B’s speed', 'A is already heavier. Would going faster keep the energies equal?'],
    ], right: 1,
    hint: 'To offset four times the mass, what must happen to speed squared?',
    feedback: 'Halving the speed cancels the effect of four times the mass.',
    why: 'In ½mv², A’s mass is four times as large. Its speed squared must be one quarter as large, so it travels at half B’s speed.',
  }),
  stores('stores-lift', {
    family: 'net-height-with-intermediate-peak', title: 'Camera crane', representation: 'word',
    visual: { ...lift, result: '+' + rise + ' J of GPE' }, mistake: 'peak-change-for-net-height',
    prompt: 'The camera weighs 12 N. Find the change in its GPE from start to finish in J.',
    value: rise, unit: 'J',
    cues: [
      [60, 'That gets the camera to the peak. Where does it finish?'],
      [84, 'Measure the change from the starting height, not the floor.'],
      [-24, 'That covers the descent from the peak. Include the climb too.'],
      [3, 'That is a height change. Use the camera’s weight as well.'],
    ],
    hint: 'Compare the first and last heights. The peak is a detour.',
    feedback: 'Only the net rise counts for the change in GPE.',
    why: 'The camera rises from 4 m to 9 m, then drops to 7 m. The net rise is 7 − 4 = 3 m, so its GPE increases by 12 × 3 = 36 J.',
  }),
  stores('stores-mass', {
    family: 'recover-mass-from-gain-in-kinetic-energy', title: 'Hidden mass', representation: 'word',
    mistake: 'square-speed-change',
    prompt: 'A robot gains 16 J of kinetic energy as it speeds up from 3 to 5 m/s. Find its mass in kg.',
    value: 16 / (kineticEnergy(1, 5) - kineticEnergy(1, 3)), unit: 'kg',
    cues: [
      [8, 'Square each speed before subtracting. Squaring the change gives a different result.'],
      [1, 'Check the factor of ½ in the kinetic energy formula.'],
      [1.28, 'The robot already had energy at 3 m/s. Use the increase.'],
    ],
    hint: 'Work out how much kinetic energy each kilogram gains.',
    feedback: 'Each kilogram gains 8 J during this speed change.',
    why: 'The gain per kilogram is ½ × (5² − 3²) = 8 J/kg. A gain of 16 J therefore needs 16 ÷ 8 = 2 kg.',
  }),

  budget('budget-rough', {
    family: 'equal-entry-and-exit-speed-with-heating', title: 'Rough track', representation: 'reasoning',
    mistake: 'same-speed-means-same-height',
    prompt: 'A sled coasts over rough snow. It finishes at its starting speed. Where must it finish?',
    options: [
      ['Lower than the start'],
      ['At the same height', 'At equal heights and speeds, what would supply the energy for heating?'],
      ['Higher than the start', 'Climbing and heating both need energy. What store would decrease?'],
    ], right: 0,
    hint: 'Friction warms the snow. The sled has kept all its kinetic energy.',
    feedback: 'The energy for heating comes from a drop in height.',
    why: 'Friction warms the sled and snow. With no change in kinetic energy, the energy for heating must come from a drop in height.',
  }),
  budget('budget-sled', {
    family: 'kinetic-energy-from-three-readings', title: 'Downhill run', representation: 'word',
    visual: { ...sled, result: 'Final KE: ' + exit + ' J' }, mistake: 'kinetic-gain-instead-of-final-store',
    prompt: 'A sled goes downhill. Heating is the only loss. Find its final kinetic energy in J.',
    value: exit, unit: 'J',
    cues: [
      [3, 'That is the gain in kinetic energy. The sled was moving at the start.'],
      [20, 'Some of that energy warms the sled and snow.'],
      [25, 'Heating takes energy out of the motion. Check its sign.'],
      [7, 'That subtracts heating from the starting energy. Include the drop in height.'],
    ],
    hint: 'The drop in GPE can add to motion or go into heating.',
    feedback: 'The sled keeps its starting KE and gains part of the lost GPE.',
    why: 'Of the 8 J released by the drop, 5 J goes into heating. The remaining 3 J adds to the initial 12 J, giving 15 J of kinetic energy.',
  }),
  budget('budget-ball', {
    family: 'rebound-height-from-dissipated-energy', title: 'One bounce', representation: 'word',
    mistake: 'lost-height-as-rebound-height',
    prompt: 'A 5 N ball is dropped from 4 m. The bounce dissipates 5 J. Ignore drag. How high does the ball rebound in m?',
    value: (workDone(5, 4) - 5) / 5, unit: 'm',
    cues: [
      [1, 'That is the height lost in the bounce. How much height remains?'],
      [4, 'A full return would leave no energy for heating or sound.'],
      [15, 'That is the energy available after the bounce. Convert it to height.'],
    ],
    hint: 'At the top the ball is still. Each metre of height stores 5 J.',
    feedback: 'The energy lost in the bounce costs one metre of height.',
    why: 'The ball starts with 5 × 4 = 20 J of GPE. After the bounce, 15 J remains. At the top, 5 × height = 15 J, so the height is 3 m.',
  }),

  rate('rate-lift', {
    family: 'one-lift-half-the-time', title: 'Faster hoist', representation: 'reasoning',
    mistake: 'shorter-time-means-greater-efficiency',
    prompt: 'A hoist repeats a lift from rest to rest in half the time. Same load, height and input energy. What doubles?',
    options: [
      ['Useful energy', 'The weight and the height have not changed.'],
      ['Efficiency', 'Compare the useful energy with the input energy. Does either change?'],
      ['Average useful power'],
    ], right: 2,
    hint: 'Which quantity measures useful energy per second?',
    feedback: 'The same useful work takes half as long.',
    why: 'The same gain in GPE takes half as long, so average useful power doubles. The ratio of useful energy to input energy stays the same.',
  }),
  rate('rate-fan', {
    family: 'useful-output-from-waste-power', title: 'Fan test', representation: 'word',
    visual: { ...fan, result: percent + '% useful' }, mistake: 'waste-fraction-as-efficiency',
    prompt: 'A fan moves air and wastes the rest of its input as heat. Find its efficiency in %.',
    value: percent, unit: '%',
    cues: [
      [40, 'That is the percentage wasted. The rest moves the air.'],
      [30, 'That is the useful power in watts. What fraction of the input is it?'],
      [0.6, 'Convert the fraction to a percentage.'],
      [250, 'That divides input by heating power. What fraction of the input moves air?'],
    ],
    hint: 'Subtract the heating power from the input before finding a percentage.',
    feedback: 'Three fifths of the electrical power moves air.',
    why: 'The fan delivers 50 − 20 = 30 W to the air. Efficiency = 30 ÷ 50 × 100% = 60%.',
  }),
  rate('rate-winch', {
    family: 'recover-input-from-force-and-speed', title: 'Tow cable', representation: 'word',
    mistake: 'apply-efficiency-backwards',
    prompt: 'A winch is 50% efficient. Its cable pulls with 40 N along the motion at 3 m/s. Find the input power in W.',
    value: inputFor(powerFromForce(40, 3), 0.5), unit: 'W',
    cues: [
      [120, 'That is the useful power at the cable. The motor needs more.'],
      [60, 'At 50% efficiency the input must exceed the useful output.'],
      [20, 'The 40 N reading is a force. Use the cable speed to find power.'],
    ],
    hint: 'Find the cable’s useful power from force and speed. It is half the input.',
    feedback: 'Half the input power reaches the cable.',
    why: 'The useful power is 40 × 3 = 120 W. That is half the input, so the winch takes 120 ÷ 0.5 = 240 W.',
  }),
];
