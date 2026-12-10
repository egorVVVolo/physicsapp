import { beaconReading } from '../../physics/motion-evidence.ts';
import { components } from '../../physics/vectors.ts';
import { G, gFromGradient, position } from '../../physics/kinematics.ts';
import { gradient, rate } from '../../physics/motion-lab.ts';
import { projectilePosition } from '../../physics/projectile.ts';
import { workoutCarts, workoutDrop, workoutWall } from '../../physics/motion-workout.ts';
import { choice, explain, graph, lesson, number } from './author.ts';

const firstFitCoordinate = 0.10;
const secondFitCoordinate = 0.30;
const firstFitHeight = (workoutDrop.originGradient * firstFitCoordinate).toFixed(2);
const secondFitHeight = (workoutDrop.originGradient * secondFitCoordinate).toFixed(2);

const { launch: clearanceLaunch, distance: wallDistance, height: wallHeight } = workoutWall;
const wallTime = rate(wallDistance, clearanceLaunch.u);
const ballHeightAtWall = projectilePosition(wallTime, clearanceLaunch).y;
const wallClearance = ballHeightAtWall - wallHeight;
const dropAtWall = clearanceLaunch.h - ballHeightAtWall;

export const workout = {
  ...lesson('motion-workout', 'Δx = ∫v dt', 'Use the units, axes and physical conditions to decide which method a new situation needs.', [
    { id: 'brief', kind: 'text', title: 'Motion workout',
      body: ['10 mixed questions · about 18 minutes.\nKeep paper handy for sketches and working.'] },
  ], [
    number('inspection','A cable inspector travels 480 m in 80 s, waits 40 s, then travels 120 m in 30 s. Find the mean speed over the full inspection in m/s.',rate(600,150),'m/s','Use the whole 600 m and all 150 s, including the stop.','Include time spent at rest.'),
    {...number('encoder','The graph shows a velocity recording. Determine the displacement in the first 4 s in metres.',position(4,{s0:0,u:2,a:1}),'m','The trapezium has parallel sides 2 and 6 m/s, separated by 4 s. Its area is 16 m.','Read the axes.'),fig: { ...graph('v', '', 2, 1, 4, 8, 2), colors: 'motion-lab' }, feedback: 'The trapezium under the trace from 0 s to 4 s gives a displacement of 16 m.'},
    number('sled','A test sled reaches 14 m/s from rest over 49 m. Its acceleration is constant. Determine the acceleration in m/s².',14**2/(2*49),'m/s²','Time is absent. v² − u² = 2aΔx gives 2 m/s².','Choose a constant-acceleration equation.'),
    { ...number('beacon', 'Find the signed east–west displacement component in metres. Take east as positive.',
      -components(beaconReading.distance, beaconReading.westOfNorth).across, 'm',
      'The east component is negative. Its magnitude is 20 sin 30° = 10 m.', 'Which axis is the marked angle measured from?'),
      evidence: 'beacon-bearing' },
    number('drop-data','A drop rig gives (t², h) readings (0.05 s², 0.246 m) and (0.25 s², 1.226 m). Estimate g in m/s² from the gradient.',gFromGradient(gradient(.05,.246,.25,1.226)),'m/s²','Δh/Δ(t²) = 0.980/0.20 = 4.9 m/s². For release from rest this is half of g.','Inspect the horizontal quantity.'),
    explain('film','A ball rolls from a moving trolley. Its path looks vertical in one camera and curved in another. Explain how both films can be correct if the trolley moves steadily.', 'I identified the two observer velocities and explained that both cameras still see the same vertical acceleration.','A camera moving with the ball’s horizontal velocity sees no horizontal displacement. A stationary camera sees horizontal motion during free fall, producing a curved path.'),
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
      'Use all four raw readings. Plot height against time squared and draw a best-fit straight line on paper. Use two well-separated points to estimate g in m/s². Only your numerical estimate is marked.',
      workoutDrop.originG, 'm/s²',
      `For the ideal release-from-rest model, h = ½gt². Two approximate readings from a fitted line are (${firstFitCoordinate.toFixed(2)} s², ${firstFitHeight} m) and (${secondFitCoordinate.toFixed(2)} s², ${secondFitHeight} m). They are points on the line, not two extra measurements. Double its gradient to get about 9.8 m/s².`,
      'Choose two far-apart points on the line you drew, and calculate rise over run.', .15),
      feedback: 'The gradient of height against time squared is half of g. Double the gradient.'},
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
