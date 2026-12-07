import { tripDisplacement, type Trip } from '../../physics/kinematics.ts';
import { flightTime } from '../../physics/projectile.ts';
import { complementaryFlights, shelfExperiment, trayTransfer } from '../../physics/projectile-lesson.ts';
import { challenge, choice, explain, lab, lesson, note, number } from './author.ts';

const cameraDuration = .4;
const cameraTrace: Trip = { u: 7, phases: [{ dt: cameraDuration, a: 0 }] };

const levelLaunch = complementaryFlights(0);
const lowerLaunch = complementaryFlights(4);
const trayTime = trayTransfer.landingTime.toFixed(3);
const trayOffset = trayTransfer.range.toFixed(3);
const trayMinimum = trayTransfer.minOffset.toFixed(2);
const trayMaximum = trayTransfer.maxOffset.toFixed(2);

export const projectiles = {
  ...lesson('one-clock', 'x = uₓt', 'Horizontal and vertical motion share a time. With negligible drag, only the vertical velocity changes.', [
    lab('pair', 'bench', 'Which ball lands first?',
      'Two balls leave the same shelf at the same instant, one rolled horizontally and one released from rest. Ignore air resistance.',
      'Use the shared time.'),
    note('components',
      `Both leave from the same height with uᵧ = 0. Take up as positive: Δy = uᵧt − ½gt². With g = ${shelfExperiment.g} m/s², each drops ${shelfExperiment.height} m when ½gt² = ${shelfExperiment.height}, at t = ${shelfExperiment.landingTime.toFixed(2)} s.`,
      `Keep that same time for the horizontal motion. The launched ball moves x = uₓt = ${shelfExperiment.horizontalSpeed} × ${shelfExperiment.landingTime.toFixed(2)} = ${shelfExperiment.range.toFixed(1)} m while the dropped ball has uₓ = 0. For a launch angled upwards, keep the uᵧt term in the vertical equation; the two directions still share the same t.`),
    number('base',
      'A parcel leaves a horizontal conveyor at 3 m/s. It takes 0.60 s to reach the floor. Calculate its horizontal travel in metres.',
      3 * .6, 'm',
      'Use the time the parcel spends falling: it is also the time it moves horizontally. With no horizontal acceleration, x = 3 × 0.60 = 1.8 m.',
      'The horizontal motion does not have a separate clock.'),
    lab('level', 'flight', 'Two launches, level ground',
      `Two balls launch at 12 m/s, one at ${levelLaunch.shallow.angle}° and one at ${levelLaunch.steep.angle}° above horizontal. Both return to launch height. Ignore air resistance.`,
      'Change the landing height.'),
    choice('turn',
      'Lower the landing surface while keeping the launch point fixed. Which equal-range assumption has changed?',
      'The balls now land below the height from which they were launched',
      [
        ['Gravity becomes weaker for the high arc', 'Both balls still have the same downward acceleration.', 'K-ACC-DIR'],
        ['Horizontal velocity decreases with height', 'There is no horizontal acceleration in this model.'],
      ],
      'The balls land below launch. Flight ends at Δy = −h rather than Δy = 0, so the equal-range argument no longer applies.'),
    lab('ledge', 'flight', 'Lower the landing surface',
      `Keep the launch speeds and angles. The landing surface is now ${lowerLaunch.shallow.depth} m below the launch point.`,
      'Try a moving observer.'),
    challenge(
      'Inside a train moving steadily in a straight line, hold a ball at rest relative to the carriage, then release it. Ignore air resistance. Relative to the point on the carriage floor directly below its release point, how far does it travel horizontally before landing? Enter the distance in metres.',
      'What is the ball’s horizontal velocity relative to the carriage at the instant you release it?',
      '0 m. In the carriage frame the ball has zero horizontal velocity at release, and there is no horizontal acceleration. In the ground frame the ball and the point on the floor keep the same horizontal velocity, so there is no horizontal separation.'),
  ], [
    number('time','A ball rolls horizontally from a 1.25 m ledge. Use g = 10 m/s². Calculate its flight time in seconds.',flightTime({u:3,angle:0,h:1.25},10),'s','1.25 = ½ × 10 × t². Take the positive root, 0.50 s.','Use the vertical fall.'),
    {
      ...number('range', 'Use the camera trace to find the ball’s horizontal range in metres.',
        tripDisplacement(0, cameraDuration, cameraTrace), 'm',
        'The horizontal velocity stays at 7 m/s for 0.40 s. The area under the trace is 7 × 0.40 = 2.8 m.',
        'Read the velocity and the duration. What does their product measure?'),
      fig: {
        kind: 'graph', colors: 'motion-lab', header: 'Horizontal velocity · release to landing', y: 'v',
        lines: [{ id: '', trip: cameraTrace }], tMax: cameraDuration, tTick: .1, yMax: 8, yTick: 1,
      },
    },
    explain('shelf','Two balls roll from the same shelf at different horizontal speeds. Explain why they land at the same time if drag is negligible.', 'I identified equal initial vertical velocities, equal heights and equal vertical acceleration.','The balls have the same vertical initial conditions and the same g. Their different horizontal velocities change range but do not enter the vertical fall equation.'),
    explain('tray-transfer',
      `A small ball rolls off a workbench at ${trayTransfer.horizontalSpeed.toFixed(2)} m/s horizontally. Its release point is ${trayTransfer.releaseHeight.toFixed(3)} m above the floor; a receiving tray is ${trayTransfer.trayHeight.toFixed(3)} m above the floor. Its near and far edges are ${trayMinimum} m and ${trayMaximum} m horizontally from release. Use g = ${trayTransfer.g.toFixed(2)} m/s² and ignore air resistance. Calculate the time to reach tray height and the horizontal distance travelled in that time. Keep the unrounded time for the distance calculation. Give both final values to 3 significant figures.`,
      'Method check: subtract the two heights to find the vertical drop, take the positive time root, then use that same time for horizontal travel. Check the horizontal distance against the tray’s two edges.',
      `The ball falls ${trayTransfer.releaseHeight.toFixed(3)} − ${trayTransfer.trayHeight.toFixed(3)} = ${trayTransfer.depth.toFixed(3)} m to tray height. With uᵧ = 0 there is one post-release root: t = √(2 × ${trayTransfer.depth.toFixed(3)}/${trayTransfer.g.toFixed(2)}) ≈ ${trayTime} s. Then x = ${trayTransfer.horizontalSpeed.toFixed(2)}t ≈ ${trayOffset} m. This lies between ${trayMinimum} m and ${trayMaximum} m, so the ball reaches the tray.`),
  ], {
    kind: 'graph', header: 'Horizontal velocity', y: 'v',
    lines: [{ id: 'A', trip: { u: 3, phases: [{ dt: 2, a: 0 }] } }],
    tMax: 2, tTick: .5, yMax: 4, yTick: 1,
  }),
  minutes: 8,
  chapters: [
    { title: 'Share the clock', from: 'pair' },
    { title: 'Compare launches', from: 'level' },
    { title: 'Move the landing surface', from: 'turn' },
  ],
};
