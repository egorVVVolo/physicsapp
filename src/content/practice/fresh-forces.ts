import { acceleration, normalInLift, resultant } from '../../physics/dynamics.ts';
import { author, type FreshItem } from './motion/fresh-author.ts';

const body = author('free-body'), mass = author('f-ma');
const normal = author('normal-reaction'), drag = author('terminal-velocity');

const ring = { kind: 'forces', shape: 'ring', axis: 'horizontal', negative: 9, positive: 13 } as const;
const glider = { kind: 'forces', axis: 'horizontal', negative: 4, positive: 10, kg: 2 } as const;
const parcel = { kind: 'forces', axis: 'vertical', negative: 50, positive: 35, kg: 5 } as const;
const pod = { kind: 'forces', axis: 'vertical', negative: 36, positive: 9, result: 'Drag reaches 36 N' } as const;
// At 3 m/s the drag on the pod is 9 N. Use its present drag to infer k, not its weight.
const podK = pod.positive / 3 ** 2;

export const forcesItems: readonly FreshItem[] = [
  body('body-wall', {
    family: 'static-friction-on-vertical-wall', title: 'Pinned in place', representation: 'reasoning',
    mistake: 'friction-always-horizontal',
    prompt: 'A horizontal push holds a book still against a wall. Which way does friction act on the book?',
    options: [
      ['Away from the wall', 'That is the normal force. Friction acts along the surface.'],
      ['Up the wall'],
      ['Down the wall', 'Weight already pulls down. What stops the book sliding?'],
    ], right: 1,
    hint: 'Imagine the wall suddenly became frictionless. Which way would the book slip?',
    feedback: 'Friction prevents the downward slip.',
    why: 'The push and the wall’s normal force balance horizontally. Friction acts up the wall to balance the book’s weight.',
  }),
  body('body-ring', {
    family: 'missing-equilibrium-cord', title: 'The third cord', representation: 'word', visual: ring,
    mistake: 'add-opposing-pulls',
    prompt: 'A third cord must balance these pulls on a ring. What tension does it need in N?',
    value: ring.positive - ring.negative, unit: 'N',
    cues: [
      [22, 'The two cords pull in opposite directions. How much cancels?'],
      [13, 'A cord already pulls to the left. Include its contribution.'],
      [-4, 'Tension is a magnitude. Use the sign to find the direction only.'],
    ],
    hint: 'Find the unbalanced part of the stronger pull.',
    feedback: 'The third cord only has to cancel the remaining pull.',
    why: 'The first two cords pull with 13 − 9 = 4 N to the right overall. The third cord needs 4 N of tension and must pull left.',
  }),
  body('body-tray', {
    family: 'combined-system-internal-contact', title: 'Breakfast tray', representation: 'reasoning',
    mistake: 'internal-force-on-whole-system',
    prompt: 'You carry a mug on a tray. Which force drops out when you draw the mug and tray as one system?',
    options: [
      ['Mug on tray'],
      ['Hands on tray', 'Your hands are outside the chosen system.'],
      ['Earth on mug', 'The Earth is outside the system. Does the mug still have weight?'],
    ], right: 0,
    hint: 'Draw a loop around the mug and tray. Which contact lies inside it?',
    feedback: 'The mug and tray push on each other inside the system.',
    why: 'The mug pushes down on the tray and the tray pushes up on the mug. Those internal forces cancel for the pair. The hands and Earth still act from outside.',
  }),

  mass('mass-race', {
    family: 'simultaneous-change-of-mass-and-drive', title: 'Uneven race', representation: 'reasoning',
    mistake: 'mass-alone-sets-acceleration',
    prompt: 'Cart B has twice A’s mass and three times A’s net force. Which cart gains speed faster from rest?',
    options: [
      ['Cart A', 'A is lighter, but compare the force on each kilogram.'],
      ['They tie', 'For a tie, force and mass would have to grow by the same factor.'],
      ['Cart B'],
    ], right: 2,
    hint: 'Try 1 kg and 1 N for A. What would B have?',
    feedback: 'The net force grows by a larger factor than the mass.',
    why: 'Acceleration is net force divided by mass. B gets three times the force for twice the mass, so its acceleration is 3 ÷ 2 = 1.5 times A’s.',
  }),
  mass('mass-glider', {
    family: 'leftward-glider-signed-acceleration', title: 'Gliding left', representation: 'word', visual: glider,
    mistake: 'sign-from-current-motion',
    prompt: 'The glider moves left. Right is positive. Find its signed acceleration in m/s².',
    value: acceleration(glider.positive - glider.negative, glider.kg), unit: 'm/s²',
    cues: [
      [-3, 'Left gives the sign of velocity. Which way does the larger force act?'],
      [5, 'The rightward pull is only one of the forces.'],
      [7, 'The arrows point opposite ways. Give each force a sign.'],
      [6, 'That is the net force. How many kilograms share it?'],
    ],
    hint: 'Find the signed resultant before dividing by the mass.',
    feedback: 'Rightward acceleration slows the leftward glide.',
    why: 'The net force is 10 − 4 = +6 N. Dividing by 2 kg gives +3 m/s². The glider can still move left as it slows.',
  }),
  mass('mass-supply', {
    family: 'infer-load-from-repeated-pull', title: 'Mystery load', representation: 'word',
    mistake: 'combined-mass-as-extra-load',
    prompt: 'A 4 kg robot accelerates at 6 m/s². With cargo the same net force gives 4 m/s². Find the cargo mass in kg.',
    value: resultant(4, 6) / 4 - 4, unit: 'kg',
    cues: [
      [6, 'That is the mass of the robot and cargo together.'],
      [24, 'That number is the force in newtons. Now use the loaded run.'],
      [4, 'Doubling the mass would halve the acceleration. Did it halve?'],
    ],
    hint: 'Find the common net force from the first run.',
    feedback: 'Find the loaded mass, then subtract the robot’s own mass.',
    why: 'The net force is 4 × 6 = 24 N. The loaded mass is 24 ÷ 4 = 6 kg. The robot accounts for 4 kg, leaving 2 kg of cargo.',
  }),

  normal('normal-gym', {
    family: 'force-plate-centre-of-mass', title: 'Jump training', representation: 'reasoning',
    mistake: 'scale-gives-velocity',
    prompt: 'As a gymnast jumps, the force plate reads more than her weight. What must her centre of mass do?',
    options: [
      ['Move up', 'She could be landing and still moving down.'],
      ['Accelerate up'],
      ['Gain speed', 'While landing, an upward push can slow her descent.'],
    ], right: 1,
    hint: 'Compare the upward force from the plate with the downward force of gravity.',
    feedback: 'The plate tells you which way velocity is changing.',
    why: 'The upward force is larger, so the net force and acceleration point up. She could be pushing off or slowing down as she lands.',
  }),
  normal('normal-parcel', {
    family: 'infer-lift-acceleration-from-two-readings', title: 'Parcel lift', representation: 'word', visual: parcel,
    mistake: 'normal-is-net-force',
    prompt: 'A parcel rides on a lift floor. Up is positive. Find the lift’s signed acceleration in m/s².',
    value: acceleration(parcel.positive - parcel.negative, parcel.kg), unit: 'm/s²',
    cues: [
      [3, 'Check which arrow is longer and which direction is positive.'],
      [7, 'That uses the floor’s push alone. Gravity acts as well.'],
      [-10, 'That would be free fall. The floor is still pushing up.'],
      [-15, 'That is the signed net force. Use the parcel’s mass.'],
    ],
    hint: 'The parcel and lift accelerate together. Add the vertical forces with signs.',
    feedback: 'The floor supports only part of the parcel’s weight.',
    why: 'The parcel feels 35 N up and 50 N down. Its net force is −15 N, so the lift’s acceleration is −15 ÷ 5 = −3 m/s².',
  }),
  normal('normal-cat', {
    family: 'support-at-an-interior-contact', title: 'Cat in a lift', representation: 'word',
    mistake: 'floor-reading-as-contact',
    prompt: 'A 3 kg cat rides a 2 kg box accelerating up at 2 m/s². g = 10 m/s². How hard does the cat press on the box in N?',
    value: normalInLift(3, 2, 10), unit: 'N',
    cues: [
      [60, 'That is the floor’s push on the whole stack. Isolate the cat.'],
      [30, 'That balances the cat’s weight. It also needs to accelerate up.'],
      [6, 'That is the cat’s net force. Include its weight too.'],
      [24, 'A push smaller than the cat’s weight would accelerate it down.'],
    ],
    hint: 'Draw the forces on the cat alone. Then use the contact pair.',
    feedback: 'The cat pushes down as hard as the box pushes up on it.',
    why: 'The cat weighs 30 N and needs a net 3 × 2 = 6 N up. The box pushes up with 36 N, so the cat presses down on the box with 36 N.',
  }),

  drag('drag-ballast', {
    family: 'terminal-fall-shedding-ballast', title: 'Drop the ballast', representation: 'reasoning',
    mistake: 'upward-force-instantly-reverses-motion',
    prompt: 'A parachute at terminal speed drops ballast without a push. Drag is unchanged at first. What happens to the parachute?',
    options: [
      ['Slows as it falls'],
      ['Starts rising', 'An upward acceleration takes time to change a downward velocity.'],
      ['Keeps its speed', 'The drag is the same at first. What happened to the weight?'],
    ], right: 0,
    hint: 'The forces balanced before the release. Compare them just afterwards.',
    feedback: 'With less weight, the same drag is enough to slow the fall.',
    why: 'The parachute keeps its downward velocity at release. Drag now exceeds the reduced weight, so it accelerates upwards and its downward speed falls.',
  }),
  drag('drag-pod', {
    family: 'terminal-speed-from-force-snapshot', title: 'Falling pod', representation: 'word', visual: pod,
    mistake: 'linear-speed-from-drag-ratio',
    prompt: 'The pod falls at 3 m/s in still air. Drag is proportional to speed squared. Find its terminal speed in m/s.',
    value: Math.sqrt(pod.negative / podK), unit: 'm/s',
    cues: [
      [12, 'That multiplies speed by the drag ratio. Drag depends on speed squared.'],
      [3, 'At this speed the two forces still differ.'],
      [2, 'That is a speed multiplier. Apply it to the present speed.'],
    ],
    hint: 'Find how many times larger drag must become to balance the weight.',
    feedback: 'Doubling speed makes the drag four times as large.',
    why: 'Drag must rise from 9 N to 36 N, a factor of 4. Since drag scales with speed squared, the speed doubles from 3 to 6 m/s.',
  }),
  drag('drag-tunnel', {
    family: 'terminal-speed-in-moving-air', title: 'Wind tunnel', representation: 'word',
    mistake: 'terminal-speed-relative-to-ground',
    prompt: 'Air rising at 15 m/s holds a skydiver still. At 12 m/s with the same pose, find the steady speed down the tunnel in m/s.',
    value: 15 - 12, unit: 'm/s',
    cues: [
      [15, 'That is the required speed relative to the air, not the room.'],
      [27, 'Moving down already increases the air speed past the skydiver.'],
      [12, 'That measures the air relative to the room. Consider the skydiver too.'],
      [-3, 'Sinking gives the direction. Enter the speed as a magnitude.'],
    ],
    hint: 'At steady speed, the same weight still needs the same drag. Think relative to the air.',
    feedback: 'The fall makes up for the weaker updraught.',
    why: 'To balance weight, air must still pass the skydiver at 15 m/s. The air rises at 12 m/s, so the skydiver must sink at 15 − 12 = 3 m/s relative to the room.',
  }),
];
