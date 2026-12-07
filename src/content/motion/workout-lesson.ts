import { beaconReading, triggerLeadMs } from '../../physics/motion-evidence.ts';
import { components } from '../../physics/vectors.ts';
import { G, gFromGradient, position } from '../../physics/kinematics.ts';
import { gradient, rate } from '../../physics/motion-lab.ts';
import { projectilePosition } from '../../physics/projectile.ts';
import { workoutCarts, workoutDrop } from '../../physics/motion-workout.ts';
import { choice, explain, graph, lesson, number } from './author.ts';

const firstFitCoordinate = 0.10;
const secondFitCoordinate = 0.30;
const firstFitHeight = (workoutDrop.originGradient * firstFitCoordinate).toFixed(2);
const secondFitHeight = (workoutDrop.originGradient * secondFitCoordinate).toFixed(2);

const clearanceLaunch = { u: 8, angle: 0, h: 25 };
const wallDistance = 16;
const wallHeight = 3;
const wallTime = rate(wallDistance, clearanceLaunch.u);
const wallClearance = projectilePosition(wallTime, clearanceLaunch).y - wallHeight;

export const workout = {
  ...lesson('motion-workout', 'Δx = ∫v dt', 'Use the units, axes and physical conditions to decide which method a new situation needs.', [
    { id: 'brief', kind: 'text', title: 'Motion workout',
      body: ['10 mixed questions · about 18 minutes.\nKeep paper handy for sketches and working.'] },
  ], [
    number('inspection','A cable inspector travels 480 m in 80 s, waits 40 s, then travels 120 m in 30 s. Find the mean speed over the full inspection in m/s.',rate(600,150),'m/s','Use the whole 600 m and all 150 s, including the stop.','Include time spent at rest.'),
    {...number('encoder','The graph shows a velocity recording. Determine the displacement in the first 4 s in metres.',position(4,{s0:0,u:2,a:1}),'m','The trapezium has parallel sides 2 and 6 m/s, separated by 4 s. Its area is 16 m.','Read the axes.'),fig: { ...graph('v', '', 2, 1, 4, 8, 2), colors: 'motion-lab' }, feedback: 'The trapezium under the trace from 0 s to 4 s gives a displacement of 16 m.'},
    number('sled','A test sled reaches 14 m/s from rest over 49 m. Its acceleration is constant. Determine the acceleration in m/s².',14**2/(2*49),'m/s²','Time is absent. v² − u² = 2aΔx gives 2 m/s².','Choose a constant-acceleration equation.'),
    { ...number('beacon', 'Find the beacon’s eastward displacement component in metres. Take east as positive.',
      -components(beaconReading.distance, beaconReading.westOfNorth).across, 'm',
      'The east component is negative. Its magnitude is 20 sin 30° = 10 m.', 'Which axis is the marked angle measured from?'),
      evidence: 'beacon-bearing' },
    number('drop-data','A drop rig gives (t², h) readings (0.05 s², 0.246 m) and (0.25 s², 1.226 m). Estimate g in m/s² from the gradient.',gFromGradient(gradient(.05,.246,.25,1.226)),'m/s²','Δh/Δ(t²) = 0.980/0.20 = 4.9 m/s². For release from rest this is half of g.','Inspect the horizontal quantity.'),
    explain('film','A ball rolls from a moving trolley. Its path looks vertical in one camera and curved in another. Explain how both films can be correct if the trolley moves steadily.', 'I identified the two observer velocities and explained that both cameras still see the same vertical acceleration.','A camera moving with the ball’s horizontal velocity sees no horizontal displacement. A stationary camera sees horizontal motion during free fall, producing a curved path.'),
    explain('same-speed-or-place',
      'Two carts start at the same point at t = 0 and move east. From the graph, give the time they match speeds and the first time they meet again, both in seconds (only these times are marked).',
      'Method reminder (not marked): separate the graph’s height at an instant from the accumulated signed area since launch.',
      `The traces cross at ${workoutCarts.equalSpeedTime} s, so the carts have the same speed then. To compare positions, start at their common origin and add the signed area under each trace from launch. Cart A has travelled 4t metres and cart B has travelled t + ½t² metres. Equating the areas gives t = 0 or t = ${workoutCarts.catchTime} s. The first is launch; the other is when they meet again, ${workoutCarts.catchPosition} m from their start.`),
    number('runway-clearance',
      `A ball leaves a platform horizontally at ${clearanceLaunch.u} m/s, ${clearanceLaunch.h} m above the floor. A ${wallHeight} m wall stands ${wallDistance} m ahead. At the wall, how high is the ball above the top? Give your answer in metres. Use g = ${G} m/s² and ignore air resistance.`,
      wallClearance, 'm',
      `The ball reaches the wall after ${wallDistance} ÷ ${clearanceLaunch.u} = ${wallTime} s. It launched horizontally, so its vertical speed started at zero. It drops ½ × ${G} × ${wallTime}² = ${(clearanceLaunch.h - wallHeight - wallClearance).toFixed(2)} m. Subtract this drop and the wall height from the launch height: the clearance is ${wallClearance.toFixed(2)} m.`,
      'Find when the ball reaches the wall horizontally. Use that time to work out its drop, then compare its height with the top of the wall.', .03),
    {...number('cp1-raw-g',
      'Use all four raw readings shown. Square each measured time. Sketch the best-fit straight line on paper with drop height on the vertical axis and time squared on the horizontal axis. Use two well-separated points on your line to estimate g in m/s². Only your numerical estimate is marked here.',
      workoutDrop.originG, 'm/s²',
      `For the ideal release-from-rest model, h = ½gt². Two approximate readings from a fitted line are (${firstFitCoordinate.toFixed(2)} s², ${firstFitHeight} m) and (${secondFitCoordinate.toFixed(2)} s², ${secondFitHeight} m). They are points on the line, not two extra measurements. Double its gradient to get about 9.8 m/s².`,
      'Choose two far-apart points on the line you drew, and calculate rise over run.', .15),
      feedback: 'The gradient of height against time squared is half of g. Double the gradient.'},
    { ...choice('cp1-trigger',
      `The timer starts ${triggerLeadMs} ms before release. Inspect the video frames. Which change removes the timing bias?`,
      'Synchronise the start trigger with the instant the ball is released.',
      [
        ['Repeat each drop five more times and take the mean.', 'Every reading would still include the extra time.'],
        ['Stop the timer when the ball has cleared the beam.', 'That would count an additional interval after the ball reaches the beam.'],
        ['Keep the timer and force the fitted line through the origin.', 'The origin is an ideal model condition. It does not repair incorrectly timed readings.'],
      ],
      'The measured time is too large at a fixed height, so the single-drop estimate 2h/t² is too low. Start the clock when the ball actually starts falling; still stop it when the leading edge first interrupts the beam.'), evidence: 'drop-frames' },
  ], graph('v', 'Encoder recording', 2, 1, 4, 8, 2)),
  minutes: 18,
};
