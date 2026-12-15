import { signed } from '../../physics/format.ts';
import { balancingLoad, centreOfGravity, moment } from '../../physics/moments.ts';
import { momentum, speedFromMomentum, stickVelocity, totalMomentum } from '../../physics/momentum.ts';
import { author } from './motion/fresh-author.ts';

const mass = author('momentum');
const collide = author('collisions');
const turn = author('moments');
const balance = author('balance');

// The picture is the starting setting. B's new speed is for a second run.
const testRun = { kind: 'carts', left: { kg: 4, velocity: 3 }, right: { kg: 2, velocity: -4 }, target: 'zero' } as const;
const aMomentum = momentum(testRun.left.kg, testRun.left.velocity);
const cancelSpeed = speedFromMomentum(aMomentum, testRun.right.kg);
const puck = { grams: 200, velocity: -10 };
const puckP = momentum(puck.grams / 1000, puck.velocity);
const camera = { kg: 2, final: 1, change: 8 };
const finalP = momentum(camera.kg, camera.final);
const initialV = speedFromMomentum(finalP - camera.change, camera.kg);

const chase = { kind: 'carts', left: { kg: 1, velocity: 5 }, right: { kg: 3, velocity: 1 } } as const;
const chaseP = totalMomentum([chase.left, chase.right].map(cart => ({ m: cart.kg, v: cart.velocity })));
const jointV = stickVelocity(chase.left.kg, chase.left.velocity, chase.right.kg, chase.right.velocity);
const headOnV = stickVelocity(chase.left.kg, chase.left.velocity, chase.right.kg, -chase.right.velocity);
const contact = { light: 2, heavy: 6, gain: 3 };
const lightGain = momentum(contact.light, contact.gain);
const heavyLoss = speedFromMomentum(lightGain, contact.heavy);

const clip = { force: 6, arm: 2 } as const;
const shorterArm = clip.arm / 2;
const rail = { kind: 'balance', left: clip, right: { force: 3, arm: 3 }, leftAfter: shorterArm } as const;
const leftTurn = moment(rail.left.force, shorterArm);
const rightTurn = moment(rail.right.force, rail.right.arm);
const hook = { force: 20, right: 3, up: 4 };
const lid = { target: 12, cm: 50 };
const lever = lid.cm / 100;
const push = lid.target / lever;

const stage = { kind: 'balance', left: { force: 8, arm: 1.5 }, right: { force: null, arm: 2 }, balanced: true } as const;
const stageMoment = moment(stage.left.force, stage.left.arm);
const lamp = balancingLoad([{ W: stage.left.force, at: -stage.left.arm }], stage.right.arm, 0);
// In equilibrium, the weight and resultant of the scale readings share a line of action.
const scales = { left: 30, right: 10, span: 4 };
const scaleMoment = moment(scales.right, scales.span);
const centre = centreOfGravity([{ W: scales.left, at: 0 }, { W: scales.right, at: scales.span }]);

export const momentumItems = [
  mass('mv-meter', {
    family: 'weigh-and-sign-a-puck', title: 'Ice cam', representation: 'reasoning', mistake: 'P-SCALAR',
    prompt: `A ${puck.grams} g puck slides left at ${-puck.velocity} m/s. Right is positive. Which momentum should the camera report?`,
    options: [
      [`${signed(-puckP, 0)} kg m/s`, 'The size fits. Which direction does the camera call positive?'],
      [`${signed(puckP, 0)} kg m/s`],
      [`${signed(momentum(puck.grams, puck.velocity), 0)} kg m/s`, 'The mass is in grams. What number would it be in kilograms?'],
    ], right: 1,
    hint: 'Put the mass in kilograms and give the velocity a sign.',
    feedback: 'The direction sets the sign. The mass sets the scale.',
    why: `${puck.grams} g is ${puck.grams / 1000} kg. The puck moves left, so its velocity is ${signed(puck.velocity, 0)} m/s. Its momentum is ${puck.grams / 1000} × (${signed(puck.velocity, 0)}) = ${signed(puckP, 0)} kg m/s.`,
  }),
  mass('mv-cancel', {
    family: 'tune-one-speed-for-zero-total', title: 'Tune cart B', representation: 'word', mistake: 'P-SPEED-ONLY',
    visual: testRun,
    prompt: 'First run shown. Keep A unchanged. What new speed in m/s must B have to the left for zero total momentum?',
    value: cancelSpeed, unit: 'm/s',
    cues: [
      [testRun.left.velocity, 'Matching speeds only works for equal masses. Which cart is lighter?'],
      [-testRun.right.velocity, 'That is B’s current speed. Compare the sizes of the two momenta.'],
      [-cancelSpeed, 'Left gives a negative velocity. The question asks for speed, its magnitude.'],
      [aMomentum, 'That is the momentum size B needs. How much mass carries it?'],
    ],
    hint: 'Find A’s momentum. B needs the same amount in the opposite direction.',
    feedback: 'The lighter cart must move faster for the two momenta to cancel.',
    why: `Take right as positive. A carries ${testRun.left.kg} × (+${testRun.left.velocity}) = +${aMomentum} kg m/s. B needs −${aMomentum} kg m/s, so set its speed to ${aMomentum} ÷ ${testRun.right.kg} = ${cancelSpeed} m/s left.`,
  }),
  mass('mv-rewind', {
    family: 'undo-signed-momentum-change', title: 'Missing first frame', representation: 'word', mistake: 'P-SCALAR',
    prompt: `A ${camera.kg} kg camera cart ends at +${camera.final} m/s after a momentum change of +${camera.change} kg m/s. Find its initial velocity in m/s.`,
    value: initialV, unit: 'm/s',
    cues: [
      [-initialV, 'Would starting at that positive velocity leave room for a gain this large?'],
      [camera.final + camera.change / camera.kg, 'Adding the gain goes forward in time. You have the last frame.'],
      [camera.change / camera.kg, 'That is the change in velocity. The final velocity is not zero.'],
    ],
    hint: 'Find the final momentum, then undo the change before dividing by the mass.',
    feedback: 'The cart started in the negative direction and reversed.',
    why: `The final momentum is +${finalP} kg m/s. Undo the gain: ${finalP} − ${camera.change} = ${signed(finalP - camera.change, 0)} kg m/s. Divide by ${camera.kg} kg for an initial velocity of ${signed(initialV, 0)} m/s.`,
  }),

  collide('collision-catch', {
    family: 'couple-while-overtaking', title: 'Catch and lock', representation: 'word', mistake: 'P-SPEED-KEPT',
    visual: chase,
    prompt: 'A locks onto B on a smooth level track. Right is positive. Find their joint velocity in m/s.',
    value: jointV, unit: 'm/s',
    cues: [
      [(chase.left.velocity + chase.right.velocity) / 2, 'That average gives both carts equal weight. Look at their masses.'],
      [chaseP, 'That is the total momentum. Which mass moves after the catch?'],
      [chase.left.velocity, 'A must speed B up. Can A keep all its own momentum?'],
      [headOnV, 'Check both arrows. Do the carts approach head-on or travel the same way?'],
    ],
    hint: 'Both carts are already moving. Add their signed momenta, then share the total across both masses.',
    feedback: 'Their shared speed is closer to the heavier cart’s speed.',
    why: `Both carts move right. Their total momentum stays at ${chase.left.kg} × ${chase.left.velocity} + ${chase.right.kg} × ${chase.right.velocity} = +${chaseP} kg m/s. Divide by the combined ${chase.left.kg + chase.right.kg} kg to get +${jointV} m/s.`,
  }),
  collide('collision-push', {
    family: 'one-contact-two-velocity-changes', title: 'Bumper test', representation: 'reasoning', mistake: 'P-SAME-SPEED-APART',
    prompt: `On a smooth level track, a ${contact.light} kg cart gains ${contact.gain} m/s to the right in a collision. How does the ${contact.heavy} kg cart’s velocity change?`,
    options: [
      [`${contact.gain} m/s left`, 'Equal pushes act for the same time. Do equal pushes give equal accelerations here?'],
      [`${heavyLoss} m/s right`, 'If both changes point right, what pushes the pair to the right?'],
      [`${heavyLoss} m/s left`],
    ], right: 2,
    hint: 'The changes in momentum cancel. Divide the heavier cart’s change by its own mass.',
    feedback: 'The same contact gives the heavier cart a smaller velocity change.',
    why: `The carts exchange equal and opposite impulses. The lighter cart gains ${contact.light} × ${contact.gain} = ${lightGain} kg m/s right, so the heavier cart changes velocity by ${lightGain} ÷ ${contact.heavy} = ${heavyLoss} m/s left.`,
  }),
  collide('collision-edge', {
    family: 'detect-a-missing-external-push', title: 'Outside the frame', representation: 'reasoning', mistake: 'P-ALWAYS',
    prompt: 'Two pucks collide. Total momentum stays rightwards but falls from 9 to 6 kg m/s. Which way was the net external impulse?',
    options: [
      ['Left'],
      ['Right', 'The pair is still moving right. Which way did its total momentum change?'],
      ['No external impulse', 'The pucks’ mutual pushes cancel for the pair. Compare the two totals.'],
    ], right: 0,
    hint: 'Take right as positive. Compare the momentum after contact with the momentum before it.',
    feedback: 'An impulse can point against the motion without reversing it.',
    why: 'Take right as positive. The change is +6 − 9 = −3 kg m/s. The pucks’ pushes cancel for the pair, so an outside impulse must have acted left.',
  }),

  turn('moment-slide', {
    family: 'reverse-a-turn-by-sliding-one-load', title: 'Slide the clip', representation: 'reasoning', mistake: 'M-BIG-FORCE',
    visual: rail,
    prompt: `Move the ${rail.left.force} N load halfway to the pivot. Which way will the light beam turn when released?`,
    options: [
      ['Anticlockwise', 'The heavier load moved closer to the pivot. Recalculate its turning effect.'],
      ['Clockwise'],
      ['Neither', 'Compare force times distance on each side after the move.'],
    ], right: 1,
    hint: 'Halve only the left distance. Which side now has the larger moment?',
    feedback: 'Sliding the heavier load inwards lets the lighter load win.',
    why: `The left arm shrinks to ${shorterArm} m, giving ${rail.left.force} × ${shorterArm} = ${leftTurn} N m anticlockwise. The right still gives ${rail.right.force} × ${rail.right.arm} = ${rightTurn} N m clockwise. The net turn is clockwise.`,
  }),
  turn('moment-crane', {
    family: 'vertical-load-on-offset-hook', title: 'Mini crane', representation: 'word', mistake: 'M-POINT',
    prompt: `A ${hook.force} N weight hangs from a hook ${hook.right} m right of a pivot and ${hook.up} m above it. Find the moment’s size in N\u00a0m.`,
    value: moment(hook.force, hook.right), unit: 'N m',
    cues: [
      [moment(hook.force, hook.up), 'That length is parallel to the pull. Look across the force line.'],
      [moment(hook.force, Math.hypot(hook.right, hook.up)), 'The diagonal reaches the hook. Is it perpendicular to the pull?'],
      [-moment(hook.force, hook.right), 'The clockwise sense is useful, but the question asks for size only.'],
    ],
    hint: 'Draw a vertical line through the hook. Take the shortest route from the pivot to this line.',
    feedback: 'Raising the hook alone would not change the moment of this weight.',
    why: `The force line is vertical, so the horizontal gap of ${hook.right} m is the lever arm. The weight gives a clockwise moment of ${hook.force} × ${hook.right} = ${moment(hook.force, hook.right)} N m.`,
  }),
  turn('moment-hatch', {
    family: 'find-the-perpendicular-lifting-force', title: 'Open the hatch', representation: 'word', mistake: 'M-UNIT',
    prompt: `A hatch needs a ${lid.target} N m moment. You pull at right angles to it, ${lid.cm} cm from the hinge. Find the force in N.`,
    value: push, unit: 'N',
    cues: [
      [lid.target / lid.cm, 'The target moment uses metres. What length did you divide by?'],
      [lid.target * lever, 'Force times arm gives moment. Which operation undoes that multiplication?'],
      [lid.target, 'That would work with a one-metre arm. Your hand is closer.'],
    ],
    hint: 'Convert the reach to metres. Find the force that gives the target when multiplied by that reach.',
    feedback: 'A half-metre reach takes twice the force of a one-metre reach.',
    why: `${lid.cm} cm is ${lever} m. To make ${lid.target} N m, pull with ${lid.target} ÷ ${lever} = ${push} N. Check: ${push} × ${lever} = ${moment(push, lever)} N m.`,
  }),

  balance('balance-stage', {
    family: 'find-the-stage-light-weight', title: 'Stage lights', representation: 'word', mistake: 'B-INVERSE',
    visual: stage,
    prompt: 'The bar balances. Ignore its weight. What does the lamp on the right weigh in N?',
    value: lamp, unit: 'N',
    cues: [
      [stage.left.force, 'Equal weights would need equal arms. Which lamp is further out?'],
      [stageMoment, 'That is a moment. Divide by the arm of the lamp you want.'],
      [stage.left.force / stage.right.arm, 'Use the left lamp’s distance as well as its weight.'],
    ],
    hint: 'Match the clockwise moment to the anticlockwise moment about the support.',
    feedback: 'The lamp on the longer arm can be lighter and still balance the bar.',
    why: `The left lamp gives ${stage.left.force} × ${stage.left.arm} = ${stageMoment} N m. The right lamp must give the same moment from ${stage.right.arm} m away, so it weighs ${stageMoment} ÷ ${stage.right.arm} = ${lamp} N.`,
  }),
  balance('balance-clip', {
    family: 'add-a-load-at-the-support', title: 'Clip at the pivot', representation: 'reasoning', mistake: 'M-THROUGH',
    prompt: 'A bar balances on one pivot. Clip a weight directly over the pivot. What changes?',
    options: [
      ['Only the support force'],
      ['Support force and net moment', 'How far is the new weight’s line of action from the pivot?'],
      ['Neither', 'The extra load still pulls down. What must hold it up?'],
    ], right: 0,
    hint: 'Check the vertical forces and the turning effects separately.',
    feedback: 'A force at the pivot adds weight without adding a turning effect.',
    why: 'The weight acts through the pivot, so its moment is zero. The bar still balances, but the upward support force must increase by the added weight.',
  }),
  balance('balance-scales', {
    family: 'recover-centre-from-two-readings', title: 'Find the balance point', representation: 'word', mistake: 'B-SHARED',
    prompt: `Scales under a level ${scales.span} m beam read ${scales.left} N at the left end and ${scales.right} N at the right. Find its centre of gravity in m from the left.`,
    value: centre, unit: 'm',
    cues: [
      [scales.span / 2, 'A central weight would give equal readings. Check the two scales.'],
      [scales.span - centre, 'That distance starts at the right. The left scale carries more weight.'],
      [scales.span, 'That is the full span. A load at the far end would leave the left scale empty.'],
    ],
    hint: 'Add the readings to find the weight. Balance moments about the left end.',
    feedback: 'The larger reading is on the side nearer the centre of gravity.',
    why: `The beam weighs ${scales.left + scales.right} N. About the left end, the right scale gives ${scales.right} × ${scales.span} = ${scaleMoment} N m. The beam’s weight must act ${scaleMoment} ÷ ${scales.left + scales.right} = ${centre} m from the left.`,
  }),
];
