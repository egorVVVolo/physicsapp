import { dragConstantFor, terminalVelocity } from '../../physics/drag.ts';
import { acceleration, normalWithPull, resultant } from '../../physics/dynamics.ts';
import { kineticEnergy, speedFromKinetic } from '../../physics/energy.ts';
import { fixed } from '../../physics/format.ts';
import { balancingLoad, moment } from '../../physics/moments.ts';
import { momentum, momentumChange, speedFromMomentum, velocityAfter } from '../../physics/momentum.ts';
import { power } from '../../physics/power.ts';
import { workDone } from '../../physics/work.ts';
import type { MixCase } from './types';

const bagForce = resultant(3, 2);
const sledAcceleration = acceleration(18, 4 + 2);
// Any reference mass works: the pod weighs the same before and after deployment.
const newSpeed = terminalVelocity(1, 4 * dragConstantFor(1, 8));
const redMomentum = momentum(2, speedFromKinetic(2, 64));
const blueSpeed = speedFromMomentum(redMomentum, 4);
const uphillKE = kineticEnergy(2, 5);

export const mechanicsCases: readonly MixCase[] = [
  {
    lessonId: 'free-body',
    title: 'The tram ride',
    scene: 'A tram speeds up to the right on level track. A bag rides on the floor without slipping.',
    readings: ['Bag 3 kg', 'Tram 2 m/s²'],
    method: {
      question: 'What speeds up the bag?',
      options: [
        { label: 'The bag pushing the floor', cue: 'That force acts on the floor. Is the floor the object you’re tracking?' },
        { label: 'Floor friction on the bag' },
        { label: 'Nothing, since it never slips', cue: 'A slippery floor would slide out from under the bag. What prevents that?' },
      ],
      correct: 1,
      why: 'Static friction carries the bag along. It can act even when the surfaces do not slide.',
    },
    solve: {
      question: 'What horizontal force does the bag exert on the floor?',
      options: [
        { label: `${bagForce} N right`, cue: 'That’s the force on the bag. Swap which object receives the push.' },
        { label: '0 N', cue: 'No slipping means the bag shares the tram’s acceleration.' },
        { label: `${bagForce} N left` },
      ],
      correct: 2,
      why: 'The floor pushes the bag right with 3 × 2 = 6 N. The bag pushes back equally hard to the left.',
    },
  },
  {
    lessonId: 'f-ma',
    title: 'Snow train',
    scene: 'A towline pulls the lead sled horizontally. A light, taut cord links both sleds on smooth ice.',
    readings: ['Front 4 kg', 'Rear 2 kg', 'Towline 18 N'],
    method: {
      question: 'For which system is the towline pull the net force?',
      options: [
        { label: 'Front sled alone', cue: 'The linking cord pulls back on the front sled too.' },
        { label: 'Rear sled alone', cue: 'Only the linking cord reaches the rear sled.' },
        { label: 'Both sleds together' },
      ],
      correct: 2,
      why: 'The cord pulls the sleds in opposite directions. Its two forces cancel when you take both sleds together.',
    },
    solve: {
      question: 'What is the tension in the linking cord?',
      options: [
        { label: `${resultant(2, sledAcceleration)} N` },
        { label: `${resultant(4, sledAcceleration)} N`, cue: 'That’s the net force on the front sled. Which mass is the cord towing?' },
        { label: '18 N', cue: 'The towline speeds up both sleds. The cord only has to tow the rear one.' },
      ],
      correct: 0,
      why: 'Both accelerate at 18 ÷ 6 = 3 m/s². On the rear sled the cord alone supplies 2 × 3 = 6 N.',
    },
  },
  {
    lessonId: 'normal-reaction',
    title: 'Parcel trick',
    scene: 'A parcel rests on a scale. You pull straight up on a string tied to the parcel.',
    readings: ['Weight 50 N', 'Pull 20 N'],
    method: {
      question: 'What balances the parcel’s weight?',
      options: [
        { label: 'Scale and string together' },
        { label: 'The scale alone', cue: 'The string is taut. Which way does it pull on the parcel?' },
        { label: 'The string alone', cue: 'Compare the string’s pull with the full weight. Is it enough?' },
      ],
      correct: 0,
      why: 'The parcel stays at rest. The upward push from the scale and the pull from the string share the load.',
    },
    solve: {
      question: 'What does the scale read?',
      options: [
        { label: '70 N', cue: 'You pulled upwards. Would the parcel press harder on the scale?' },
        { label: `${normalWithPull(50, 20, 90)} N` },
        { label: '50 N', cue: 'That’s the parcel’s weight. The scale senses only the part it supports.' },
      ],
      correct: 1,
      why: 'The string supports 20 N of the 50 N load. That leaves 50 − 20 = 30 N on the scale.',
    },
  },
  {
    lessonId: 'terminal-velocity',
    title: 'Air brakes',
    scene: 'A pod falls steadily. Air brakes open, giving 4× the drag at each speed. Ignore upthrust.',
    readings: ['Start 8 m/s', 'Drag ∝ v²'],
    method: {
      question: 'What is true once the pod settles at a new steady speed?',
      options: [
        { label: 'Drag is four times its weight', cue: 'That’s true just as the brakes open. What happens as the pod slows?' },
        { label: 'Drag falls to zero', cue: 'The pod is still moving through the air. Would weight act alone?' },
        { label: 'Drag equals weight' },
      ],
      correct: 2,
      why: 'Steady falling means zero acceleration. The larger brakes must now balance the same weight.',
    },
    solve: {
      question: 'What is the new steady speed?',
      options: [
        { label: '2 m/s', cue: 'A quarter of the speed gives a sixteenth of the original speed squared.' },
        { label: `${fixed(newSpeed, 0)} m/s` },
        { label: '8 m/s', cue: 'At the old speed the brakes give too much upward force.' },
      ],
      correct: 1,
      why: 'To offset four times the drag, v² must fall to a quarter. That halves the speed from 8 to 4 m/s.',
    },
  },
  {
    lessonId: 'momentum',
    title: 'The return shot',
    scene: 'A goalie kicks a ball straight back. Take right as positive.',
    readings: ['Mass 0.5 kg', 'In +6 m/s', 'Out −2 m/s'],
    method: {
      question: 'What gives the ball’s change in momentum?',
      options: [
        { label: 'Mass × change in velocity' },
        { label: 'Mass × change in speed', cue: 'Speed alone misses a change of direction. Did the ball turn round?' },
        { label: 'Mass × final velocity', cue: 'That finds one momentum. What about the momentum before the kick?' },
      ],
      correct: 0,
      why: 'Use final velocity minus initial velocity, keeping both signs. The turn matters as much as the speed.',
    },
    solve: {
      question: 'What is the signed momentum change?',
      options: [
        { label: '−2 kg m/s', cue: 'The ball leaves to the left. Did you keep its outgoing velocity negative?' },
        { label: '+4 kg m/s', cue: 'Is the kick needed to send the ball back to the left positive or negative?' },
        { label: `${fixed(momentumChange(0.5, 6, -2), 0)} kg m/s` },
      ],
      correct: 2,
      why: 'The ball starts at +3 kg m/s and leaves at −1 kg m/s. The change is −1 − 3 = −4 kg m/s.',
    },
  },
  {
    lessonId: 'collisions',
    title: 'Spring release',
    scene: 'Two carts coast together on smooth ice. A light spring pushes them apart. The rear one stops.',
    readings: ['Rear 1 kg', 'Front 2 kg', 'Start 4 m/s'],
    method: {
      question: 'What stays the same for the pair as the spring opens?',
      options: [
        { label: 'Total kinetic energy', cue: 'The compressed spring held energy. Where can it go as the spring opens?' },
        { label: 'Total momentum' },
        { label: 'Sum of their speeds', cue: 'The two carts have different masses. Equal pushes need not change speeds equally.' },
      ],
      correct: 1,
      why: 'The spring pushes equally in opposite directions. No outside force changes the pair’s horizontal momentum.',
    },
    solve: {
      question: 'How fast does the front cart move after release?',
      options: [
        { label: `${velocityAfter(1, 4, 2, 4, 0)} m/s` },
        { label: '8 m/s', cue: 'The rear cart is lighter. Its lost momentum buys less speed for the heavier cart.' },
        { label: '4 m/s', cue: 'The rear cart has stopped. Which cart now carries its share of the momentum?' },
      ],
      correct: 0,
      why: 'Together they had (1 + 2) × 4 = 12 kg m/s. The 2 kg cart now carries it all, so it moves at 6 m/s.',
    },
  },
  {
    lessonId: 'moments',
    title: 'At the wheel',
    scene: 'Facing a wheel, you push up on its far left rim and down on its far right rim.',
    readings: ['Radius 0.2 m', 'Each hand 10 N'],
    method: {
      question: 'How do your two pushes turn the wheel?',
      options: [
        { label: 'Their turns cancel', cue: 'The pushes cancel as forces. Trace each rim point as the wheel turns.' },
        { label: 'Both turn it clockwise' },
        { label: 'Both turn it anticlockwise', cue: 'Picture a clock hand at three o’clock. Which way does its tip move next?' },
      ],
      correct: 1,
      why: 'The left rim rises as the right rim drops. Both hands help the same turn even though the net force is zero.',
    },
    solve: {
      question: 'How large is the total moment about the axle?',
      options: [
        { label: '2 N m', cue: 'That covers one hand. Is the second hand helping or opposing it?' },
        { label: '8 N m', cue: 'For each hand, measure from the axle to the rim, not all the way across.' },
        { label: `${2 * moment(10, 0.2)} N m` },
      ],
      correct: 2,
      why: 'Each hand contributes 10 × 0.2 = 2 N m clockwise. Together they give 4 N m.',
    },
  },
  {
    lessonId: 'balance',
    title: 'Cat seesaw',
    scene: 'A uniform plank balances level with a cat at the left end. The pivot is 1 m from that end.',
    readings: ['Length 3 m', 'Plank 40 N'],
    method: {
      question: 'Where should you place the plank’s own weight?',
      options: [
        { label: 'At the plank’s midpoint' },
        { label: 'At the pivot', cue: 'Moving the pivot would not move the plank’s centre of mass along the wood.' },
        { label: 'At the right end', cue: 'The plank has mass all along its length, including the part under the cat.' },
      ],
      correct: 0,
      why: 'Equal lengths of a uniform plank have equal mass, so its weight acts halfway between its ends.',
    },
    solve: {
      question: 'How much does the cat weigh?',
      options: [
        { label: `${balancingLoad([{ W: 40, at: 1.5 }], 0, 1)} N` },
        { label: '40 N', cue: 'Equal weights would balance only if both were equally far from the pivot.' },
        { label: '80 N', cue: 'The cat is farther from the pivot than the plank’s centre. Which can be lighter?' },
      ],
      correct: 0,
      why: 'The plank acts 0.5 m right of the pivot, the cat 1 m left. Balance gives 40 × 0.5 ÷ 1 = 20 N.',
    },
  },
  {
    lessonId: 'work',
    title: 'Corner on ice',
    scene: 'A puck slides along a track, first east, then north. A fan pushes due west the whole way.',
    readings: ['Push 5 N', 'East 3 m', 'North 4 m'],
    method: {
      question: 'On which leg does the fan do work?',
      options: [
        { label: 'Both legs', cue: 'The fan keeps pushing, but does the puck move along or against it on both legs?' },
        { label: 'North leg only', cue: 'A westward force is at right angles to north. Can it transfer energy there?' },
        { label: 'East leg only' },
      ],
      correct: 2,
      why: 'The fan opposes the eastward motion. On the north leg no part of its force acts along the motion.',
    },
    solve: {
      question: 'What is the total work done by the fan on the puck?',
      options: [
        { label: '+15 J', cue: 'A push against the motion takes energy out of the puck. Check the sign.' },
        { label: `${fixed(workDone(5, 3, 180) + workDone(5, 4, 90), 0)} J` },
        { label: '−35 J', cue: 'The puck travels 7 m in all. Which part is at right angles to the push?' },
      ],
      correct: 1,
      why: 'The fan does −5 × 3 = −15 J on the east leg and zero on the north leg.',
    },
  },
  {
    lessonId: 'ke-gpe',
    title: 'Side by side',
    scene: 'A red cart and a blue cart have equal momentum on parallel tracks.',
    readings: ['Red 2 kg', 'Blue 4 kg', 'Red KE 64 J'],
    method: {
      question: 'How fast is the blue cart compared with the red one?',
      options: [
        { label: 'Half as fast' },
        { label: 'Just as fast', cue: 'At the same speed the heavier cart would carry more momentum.' },
        { label: 'Twice as fast', cue: 'If both mass and speed double, what happens to their product?' },
      ],
      correct: 0,
      why: 'Momentum is mass times velocity. Doubling the mass means halving the speed to keep momentum unchanged.',
    },
    solve: {
      question: 'How much kinetic energy does the blue cart have?',
      options: [
        { label: '16 J', cue: 'Halving the speed quarters its square. The mass changed too.' },
        { label: '64 J', cue: 'Momentum uses speed once. Kinetic energy uses its square.' },
        { label: `${kineticEnergy(4, blueSpeed)} J` },
      ],
      correct: 2,
      why: 'In ½mv², blue has twice the mass but a quarter of the speed squared. Its energy is 64 × 2 ÷ 4 = 32 J.',
    },
  },
  {
    lessonId: 'conservation',
    title: 'Uphill glide',
    scene: 'A 2 kg sled coasts uphill. Friction warms the snow as it climbs.',
    readings: ['Start 5 m/s', 'GPE gain 9 J', 'Heating 7 J'],
    method: {
      question: 'What drains the sled’s kinetic energy?',
      options: [
        { label: 'Only climbing', cue: 'The snow warmed up. Which energy store paid for that?' },
        { label: 'Only heating', cue: 'Even on perfectly smooth snow, would the sled keep its speed uphill?' },
        { label: 'Climbing and heating' },
      ],
      correct: 2,
      why: 'Some motion energy becomes gravitational potential energy. Friction also transfers energy to the snow.',
    },
    solve: {
      question: 'How fast is the sled moving after this climb?',
      options: [
        { label: `${speedFromKinetic(2, uphillKE - 9 - 7)} m/s` },
        { label: `${speedFromKinetic(2, uphillKE - 9)} m/s`, cue: 'That would work on a perfectly smooth hill. Include the warming too.' },
        { label: '5 m/s', cue: 'The sled has no motor. How can it pay for the climb without slowing?' },
      ],
      correct: 0,
      why: 'It starts with ½ × 2 × 5² = 25 J. Now 25 − 9 − 7 = 9 J remains. With 2 kg, v² = 9, so v = 3 m/s.',
    },
  },
  {
    lessonId: 'power',
    title: 'Stage lift',
    scene: 'A crane lifts a stage prop, then holds it still in mid-air.',
    readings: ['Work 600 J', 'Lift 4 s', 'Hold 2 s'],
    method: {
      question: 'How does the hold affect the work done on the prop?',
      options: [
        { label: 'Adds to the lifting work', cue: 'The prop has stopped climbing. Is it still gaining height or speed?' },
        { label: 'Leaves it unchanged' },
        { label: 'Undoes the lifting work', cue: 'To reverse the lifting work the prop would have to move back down.' },
      ],
      correct: 1,
      why: 'The cable still pulls, but the prop does not move. The hold adds time without adding useful work.',
    },
    solve: {
      question: 'What is the average useful power over the lift and hold?',
      options: [
        { label: `${power(600, 4)} W`, cue: 'That’s the lifting power alone. The hold is part of the full run.' },
        { label: `${power(600, 4 + 2)} W` },
        { label: `${power(600, 2)} W`, cue: 'The hold lasted two seconds. How long did the crane spend lifting first?' },
      ],
      correct: 1,
      why: 'The crane does 600 J of useful work across 4 + 2 = 6 s. The average is 600 ÷ 6 = 100 W.',
    },
  },
];
