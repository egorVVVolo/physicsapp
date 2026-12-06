import { components } from '../../physics/vectors.ts';
import { gFromGradient, position } from '../../physics/kinematics.ts';
import { gradient, rate } from '../../physics/motion-lab.ts';
import { workoutCarts, workoutDrop } from '../../physics/motion-workout.ts';
import { choice, explain, graph, lesson, note, number } from './author.ts';

const firstFitCoordinate = 0.10;
const secondFitCoordinate = 0.30;
const firstFitHeight = (workoutDrop.originGradient * firstFitCoordinate).toFixed(2);
const secondFitHeight = (workoutDrop.originGradient * secondFitCoordinate).toFixed(2);

export const workout = {
  ...lesson('motion-workout', 'Δx = ∫v dt', 'Use the units, axes and physical conditions to decide which method a new situation needs.', [
    note('brief', 'Work through ten mixed checks. Keep paper handy for sketches and working. Give the units the question asks for. For written explanations, compare your answer with the mark point after you write it. Allow about 18 minutes.'),
  ], [
    number('inspection','A cable inspector travels 480 m in 80 s, waits 40 s, then travels 120 m in 30 s. Find the mean speed over the full inspection in m/s.',rate(600,150),'m/s','Use the whole 600 m and all 150 s, including the stop.','Include time spent at rest.'),
    {...number('encoder','An encoder records the velocity below. Determine the displacement in the first 4 s in metres.',position(4,{s0:0,u:2,a:1}),'m','The trapezium has parallel sides 2 and 6 m/s, separated by 4 s. Its area is 16 m.','Read the axes.'),fig:graph('v','Encoder recording',2,1,4,8,2)},
    number('sled','A test sled reaches 14 m/s from rest over 49 m. Its acceleration is constant. Determine the acceleration in m/s².',14**2/(2*49),'m/s²','Time is absent. v² − u² = 2aΔx gives 2 m/s².','Choose a constant-acceleration equation.'),
    number('beacon','A beacon is 20 m from the origin at 30° west of north. East is positive. Give its eastward component in metres.',-components(20,30).across,'m','The east component is negative. Its magnitude is 20 sin 30° = 10 m.','Draw the marked angle.'),
    number('drop-data','A drop rig gives (t², h) readings (0.05 s², 0.246 m) and (0.25 s², 1.226 m). Estimate g in m/s² from the gradient.',gFromGradient(gradient(.05,.246,.25,1.226)),'m/s²','Δh/Δ(t²) = 0.980/0.20 = 4.9 m/s². For release from rest this is half of g.','Inspect the horizontal quantity.'),
    explain('film','A ball rolls from a moving trolley. Its path looks vertical in one camera and curved in another. Explain how both films can be correct if the trolley moves steadily.', 'I identified the two observer velocities and explained that both cameras still see the same vertical acceleration.','A camera moving with the ball’s horizontal velocity sees no horizontal displacement. A stationary camera sees horizontal motion during free fall, producing a curved path.'),
    explain('same-speed-or-place',
      'Two carts start at the same point at t = 0 and move east. From the graph, give the time they match speeds and the first time they meet again, both in seconds (only these times are marked).',
      'Method reminder (not marked): separate the graph’s height at an instant from the accumulated signed area since launch.',
      `The traces cross at ${workoutCarts.equalSpeedTime} s, so the carts have the same speed then. To compare positions, start at their common origin and add the signed area under each trace from launch. Cart A has travelled 4t metres and cart B has travelled t + ½t² metres. Equating the areas gives t = 0 or t = ${workoutCarts.catchTime} s. The first is launch; the other is when they meet again, ${workoutCarts.catchPosition} m from their start.`),
    choice('cp1-raw-axes',
      'A ball falls from rest. Which axes give a straight line with gradient g/2?',
      'Drop height on the vertical axis; time squared on the horizontal axis.',
      [
        ['Drop height on the vertical axis; elapsed time on the horizontal axis.', 'The height does not grow in direct proportion to elapsed time.'],
        ['Time squared on the vertical axis; drop height on the horizontal axis.', 'These variables can also form a straight line, but this arrangement makes the gradient the reciprocal of the one used to estimate g from height.'],
        ['Drop height squared on the vertical axis; elapsed time on the horizontal axis.', 'Square the time, not the height.'],
      ],
      'Draw height against time squared so that the gradient measures the drop height per unit of squared time. A ball released from rest is expected to follow this linear relationship.'),
    number('cp1-raw-g',
      'Use all four raw readings shown. Square each measured time. Sketch the best-fit straight line on paper with drop height on the vertical axis and time squared on the horizontal axis. Use two well-separated points on your line to estimate g in m/s². Only your numerical estimate is marked here.',
      workoutDrop.originG, 'm/s²',
      `For the ideal release-from-rest model, h = ½gt². Two approximate readings from a fitted line are (${firstFitCoordinate.toFixed(2)} s², ${firstFitHeight} m) and (${secondFitCoordinate.toFixed(2)} s², ${secondFitHeight} m). They are points on the line, not two extra measurements. Double its gradient to get about 9.8 m/s².`,
      'Choose two far-apart points on the line you drew, and calculate rise over run.', .15),
    choice('cp1-trigger',
      'A slow-motion video shows the timer starts 30 ms before the ball actually falls. It stops correctly when the ball first breaks the light beam. Which change removes this timing bias?',
      'Synchronise the start trigger with the instant the ball is released.',
      [
        ['Repeat each drop five more times and take the mean.', 'Every reading would still include the extra time.'],
        ['Stop the timer when the ball has cleared the beam.', 'That would count an additional interval after the ball reaches the beam.'],
        ['Keep the timer and force the fitted line through the origin.', 'The origin is an ideal model condition. It does not repair incorrectly timed readings.'],
      ],
      'The measured time is too large at a fixed height, so the single-drop estimate 2h/t² is too low. Start the clock when the ball actually starts falling; still stop it when the leading edge first interrupts the beam.'),
  ], graph('v', 'Encoder recording', 2, 1, 4, 8, 2)),
  minutes: 18,
};
