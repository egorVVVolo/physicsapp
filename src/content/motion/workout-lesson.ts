import { beaconReading } from '../../physics/motion-evidence.ts';
import { components } from '../../physics/vectors.ts';
import { G, gFromGradient, position } from '../../physics/kinematics.ts';
import { gradient, rate } from '../../physics/motion-lab.ts';
import { projectilePosition } from '../../physics/projectile.ts';
import { inspectionClock, workoutCarts, workoutDrop, workoutWall } from '../../physics/motion-workout.ts';
import { choice, explain, graph, lesson, number } from './author.ts';

const firstFitCoordinate = 0.10;
const secondFitCoordinate = 0.30;
const firstFitHeight = (workoutDrop.originGradient * firstFitCoordinate).toFixed(2);
const secondFitHeight = (workoutDrop.originGradient * secondFitCoordinate).toFixed(2);
const firstDropReading = workoutDrop.readings[0];
const lastDropReading = workoutDrop.readings[workoutDrop.readings.length - 1];
const twiceRawTimeSlope = 2 * gradient(firstDropReading.time, firstDropReading.height, lastDropReading.time, lastDropReading.height);
const suppliedDropGradient = gradient(.05, .246, .25, 1.226);
const beaconComponents = components(beaconReading.distance, beaconReading.westOfNorth);
const beaconRoundedNorth = Math.round(beaconComponents.along * 10) / 10;
const beaconWrongComponent = 'That magnitude belongs to the north component. The question asks for the east–west component.';


const { launch: clearanceLaunch, distance: wallDistance, height: wallHeight } = workoutWall;
const wallTime = rate(wallDistance, clearanceLaunch.u);
const ballHeightAtWall = projectilePosition(wallTime, clearanceLaunch).y;
const wallClearance = ballHeightAtWall - wallHeight;
const dropAtWall = clearanceLaunch.h - ballHeightAtWall;

const leg = 6;
const elapsed = 4;
export const skate = {
  leg, elapsed, distance: 2 * leg, displacement: leg - leg,
  speed: rate(2 * leg, elapsed), velocity: rate(leg - leg, elapsed),
};

export const workout = {
  ...lesson('motion-workout', 'Δx = ∫v dt', 'Use the units, axes and physical conditions to decide which method a new situation needs.', [
    { id: 'brief', kind: 'text', title: 'Motion workout',
      body: [`10 mixed questions · ≈18 min\nWarm-up: the full trip takes ${elapsed} s. Which average is zero?`] },
  ], [
    { ...number('inspection',
      'A cable inspector travels 480 m in 80 s, waits 40 s, then travels 120 m in 30 s. Find the mean speed over the full inspection in m/s.',
      rate(inspectionClock.distance, inspectionClock.elapsed), 'm/s',
      'The two legs cover 600 m. The clock runs for 80 + 40 + 30 = 150 s, so 600 ÷ 150 = 4 m/s.',
      'How far did the inspector travel? How long did the whole inspection take?'),
      feedback: 'The clock keeps running for all 40 s of the stop.',
      missCues: [
        { value: 5, cue: 'The two legs take different times. Can you average their speeds directly?' },
        { value: 5.45, cue: 'That fits 110 s of motion. Should the clock pause during the wait?' },
        { value: 6, cue: 'That matches the first leg. Include the second leg and the wait too.' },
      ] },
    { ...number('encoder',
      'The graph shows a velocity recording. Determine the displacement in the first 4 s in metres.',
      position(4, { s0: 0, u: 2, a: 1 }), 'm',
      'The velocity is 2 m/s at the start and 6 m/s at the end. The area under the trace is a trapezium: ½ × (2 + 6) × 4 = 16 m.',
      'Which feature of a velocity–time graph has units of metres?'),
      fig: { ...graph('v', '', 2, 1, 4, 8, 2), colors: 'motion-lab' },
      feedback: 'Displacement is the area under the trace over the whole four seconds.',
      missCues: [
        { value: 6, cue: 'That matches the final speed. Displacement depends on the area across the whole interval.' },
        { value: 1, cue: 'That matches the gradient, which gives acceleration. Which graph measurement has units of metres?' },
        { value: 24, cue: 'That treats the final speed as constant. Check how the trace changes over the four seconds.' },
      ] },
    { ...number('sled',
      'A test sled reaches 14 m/s from rest over 49 m. Its acceleration is constant. Determine the acceleration in m/s².',
      14**2/(2*49), 'm/s²',
      'Use v² − u² = 2aΔx. With u = 0, divide 14² by 2 × 49 to obtain 2 m/s².',
      'Which constant-acceleration equation connects the two speeds and displacement without time?'),
      feedback: 'No time needed: twice the distance times the acceleration gives the change in speed squared.',
      missCues: [{ value: 4, cue: 'Check the factor multiplying acceleration and displacement in v² − u² = 2aΔx.' }] },
    { ...number('beacon', 'Find the signed east–west displacement component in metres. Take east as positive.',
      -beaconComponents.across, 'm',
      'The east component is negative. Its magnitude is 20 sin 30° = 10 m.', 'Which axis is the marked angle measured from?'),
      evidence: 'beacon-bearing',
      feedback: 'The marked bearing starts from north; the east–west component is opposite the marked angle and points west.',
      missCues: [
        { value: beaconComponents.across, cue: 'The magnitude is right, but west is negative on the stated axis.' },
        { value: -beaconComponents.along, cue: beaconWrongComponent },
        { value: beaconComponents.along, cue: beaconWrongComponent },
        { value: -beaconRoundedNorth, cue: beaconWrongComponent },
        { value: beaconRoundedNorth, cue: beaconWrongComponent },
      ] },
    { ...number('drop-data',
      'A ball is released from rest. The drop rig gives (t², h) readings (0.05 s², 0.246 m) and (0.25 s², 1.226 m). Estimate g in m/s² from the gradient.',
      gFromGradient(suppliedDropGradient), 'm/s²',
      'For release from rest, h = ½gt². The gradient Δh/Δ(t²) = 0.980/0.20 = 4.9 m/s², so g = 2 × 4.9 = 9.8 m/s².',
      'Inspect the horizontal quantity.'),
      feedback: 'The gradient has the units of g, but the drop equation makes it half of g.',
      missCues: [{ value: suppliedDropGradient, cue: 'That matches the gradient, which is half of g. Look for the factor in front of gt².' }],
    },
    explain('film',
      'A trolley rolls straight at constant speed. A ball is released without a push. Why is its path vertical to the trolley camera but curved to the ground camera? Ignore drag.',
      'I explained both views: zero horizontal velocity relative to the trolley, but the ball keeps its horizontal velocity while falling relative to the ground.',
      'At release the ball shares the trolley’s horizontal velocity. The trolley camera moves horizontally at the same velocity, so the ball has no horizontal motion in that view. In the ground camera the ball keeps its horizontal velocity while gravity accelerates it downwards. Both cameras measure the same vertical acceleration.'),
    explain('same-speed-or-place',
      'Two carts start at the same point at t = 0 and move east. From the graph, give the time they match speeds and the first time they meet again, both in seconds (only these times are marked).',
      'Method reminder (not marked): separate the graph’s height at an instant from the accumulated signed area since launch.',
      `The traces cross at ${workoutCarts.equalSpeedTime} s, so the carts have the same speed then. To compare positions, start at their common origin and add the signed area under each trace from launch. Cart A has travelled 4t metres and cart B has travelled t + ½t² metres. Equating the areas gives t = 0 or t = ${workoutCarts.catchTime} s. The first is launch; the other is when they meet again, ${workoutCarts.catchPosition} m from their start.`),
    { ...number('runway-clearance',
      `A ball launches horizontally at ${clearanceLaunch.u} m/s, ${clearanceLaunch.h} m above the floor. A ${wallHeight} m wall stands ${wallDistance} m ahead. How far above the wall top does the ball pass? Answer in metres. Use g = ${G} m/s²; ignore air resistance.`,
      wallClearance, 'm',
      `At the wall: t = ${wallDistance} ÷ ${clearanceLaunch.u} = ${wallTime} s.\n\nThe ball starts with no vertical speed. In those same ${wallTime} s it drops ½ × ${G} × ${wallTime}² = ${dropAtWall.toFixed(2)} m.\n\nHeight above floor: ${clearanceLaunch.h} − ${dropAtWall.toFixed(2)} = ${ballHeightAtWall.toFixed(2)} m.\nGap above wall: ${ballHeightAtWall.toFixed(2)} − ${wallHeight} = ${wallClearance.toFixed(2)} m.`,
      'At the wall, which two heights would you compare from the same floor?', .03),
      evidence: 'runway-side-view',
      feedback: 'Clearance is the vertical gap between the ball and the wall top at the instant the ball passes.',
      missCues: [
        { value: dropAtWall, cue: 'That matches the drop from release. Where does that leave the ball relative to the wall top?' },
        { value: ballHeightAtWall, cue: 'That matches the height above the floor. Where does the gap above the wall begin?' },
        { value: wallTime, cue: 'That number matches the travel time in seconds. How far does the ball fall during that time?' },
      ] },
    {...number('cp1-raw-g',
      'The ball is released from rest. Use all four raw readings. Plot height against time squared and draw a best-fit straight line on paper. Use two well-separated points on the line to estimate g in m/s². Only your numerical estimate is marked.',
      workoutDrop.originG, 'm/s²',
      `For the ideal release-from-rest model, h = ½gt². Two approximate readings from a fitted line are (${firstFitCoordinate.toFixed(2)} s², ${firstFitHeight} m) and (${secondFitCoordinate.toFixed(2)} s², ${secondFitHeight} m). They are points on the line, not two extra measurements. Double its gradient to get about 9.8 m/s².`,
      'Choose two far-apart points on the line you drew, and calculate rise over run.', .15),
      feedback: 'Double the gradient: it represents half of g.',
      missCues: [
        { value: workoutDrop.originGradient, cue: 'That matches the fitted gradient. What does it represent?' },
        { value: twiceRawTimeSlope, cue: 'That uses t. The horizontal axis should be time squared.' },
      ] },
    { ...choice('cp1-trigger',
      'Look at the three video frames. Which change removes the timing bias?',
      'Start the timer at release.',
      [
        ['Repeat each drop and take the mean.', 'Every reading would still include the extra time.'],
        ['Stop only after the ball clears the beam.', 'That would count an additional interval after the ball reaches the beam.'],
        ['Force the fitted line through the origin.', 'The origin is an ideal model condition. It does not repair incorrectly timed readings.'],
      ],
      'The measured time is too large at a fixed height, so the single-drop estimate 2h/t² is too low. Start the clock when the ball actually starts falling; still stop it when the leading edge first interrupts the beam.'), evidence: 'drop-frames' },
  ], graph('v', 'Encoder recording', 2, 1, 4, 8, 2)),
  minutes: 18,
};
