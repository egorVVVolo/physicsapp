import { accelerationAreas, tugExample } from '../../physics/acceleration-lesson.ts';
import { G, brakingDistance, gFromGradient, position, speedAfter, timeAtRest, velocity } from '../../physics/kinematics.ts';
import { dropHeight, gradient, relativeSpeed, travelTime } from '../../physics/motion-lab.ts';
import { frameSample, observerTransfer } from '../../physics/relative-motion.ts';
import { choice, challenge, explain, graph, lab, lesson, note, number } from './author.ts';

const cameraSecond = 1;
const platformReading = frameSample(cameraSecond, 'platform');
const carriageReading = frameSample(cameraSecond, 'carriage');
const ferrySpeed = 5;
const deckVelocity = -2;
const fasterTrain = 18;
const slowerTrain = 12;
const trainLength = 60;
const passingTrain = 15;
const cyclist = 5;

export const anotherSeat = {
  ...lesson('another-seat', 'vrel = vbody − vobserver', 'Choose positive, put both velocities in the same frame, then subtract the observer’s velocity.', [
    lab('camera', 'frame', 'Same passenger, two cameras',
      'Play one second from the platform, then switch to the carriage without restarting. Follow the passenger.',
      'Compare the passenger and the lamp at the same instant.'),
    note('rule',
      `East is positive in both cameras. In one second the train moves ${platformReading.train.velocity} m east and the passenger walks ${Math.abs(carriageReading.passenger.velocity)} m west along it. From the platform the passenger moves ${platformReading.passenger.velocity} m east.`,
      `From the carriage, subtract the train’s change in position. The passenger moves +${platformReading.passenger.velocity} − ${platformReading.train.velocity} = −${Math.abs(carriageReading.passenger.velocity)} m. The lamp moves 0 − ${platformReading.train.velocity} = −${Math.abs(carriageReading.lamp.velocity)} m. The same subtraction works for velocities.`),
    number('base',
      `A ferry travels east at ${ferrySpeed} m/s relative to shore. A walker heads west at ${Math.abs(deckVelocity)} m/s relative to the deck. Take east as positive. Calculate the walker’s velocity relative to shore.`,
      relativeSpeed(ferrySpeed, -deckVelocity), 'm/s',
      `From the shore, the walker's velocity is (+${ferrySpeed}) + (−${Math.abs(deckVelocity)}) = +${relativeSpeed(ferrySpeed, -deckVelocity)} m/s. The deck reading is only the second term.`,
      'Write the deck’s velocity from the shore, then add the walker’s signed velocity from the deck.'),
    choice('turn',
      'A passenger walks west along a train, but a platform camera sees the passenger moving east. What must be true?',
      'The train travels east faster than the passenger walks west along it.',
      [
        ['The passenger must be changing direction.', 'Both cameras record the same instant. Could the two velocities differ just because the cameras move differently?', 'K-SIGN-CONV'],
        ['The train must be accelerating.', 'An eastward train velocity and a smaller westward walking velocity already give an eastward result.', 'K-SPEED-VEL'],
        ['The train and the passenger have equal speeds.', 'Equal speeds in opposite directions would cancel in the platform frame.', 'K-SIGN-CONV'],
      ],
      'The platform adds the train’s eastward velocity to the passenger’s westward velocity in the train. For the sum to point east, the eastward term must be larger.'),
    lab('replay', 'frame', 'Hold position over the platform',
      `The train heads east at ${platformReading.train.velocity} m/s. Find the walking speed that keeps the passenger at the same spot on the platform.`,
      'Change the walking speed, then compare both cameras at the same instant.'),
    challenge(
      `An inspection cart travels west at ${Math.abs(observerTransfer.observerVelocity)} m/s. Its camera sees a courier moving east at ${observerTransfer.bodyRelativeVelocity} m/s. Predict the courier’s signed velocity from the platform, with east positive.`,
      'You have the relative velocity. What signed observer velocity must you add to get back to the platform?',
      `Add the camera’s ground velocity to its reading: +${observerTransfer.bodyRelativeVelocity} + (−${Math.abs(observerTransfer.observerVelocity)}) = −${Math.abs(observerTransfer.bodyPlatformVelocity)} m/s. The courier is moving west relative to the platform.`),
  ], [
    number('camera-speed',
      `Two trains move east at ${fasterTrain} m/s and ${slowerTrain} m/s relative to a station. A camera is fixed inside the slower train. Take east as positive. Determine the faster train’s velocity from the camera.`,
      relativeSpeed(fasterTrain, slowerTrain), 'm/s',
      `The slower train carries the camera east. Subtract its +${slowerTrain} m/s from the faster train’s +${fasterTrain} m/s to get +${relativeSpeed(fasterTrain, slowerTrain)} m/s.`,
      'The slower train is the observer. Which of the two velocities belongs to it?'),
    number('overtake',
      `An eastbound ${trainLength} m train overtakes an eastbound cyclist. Their speeds relative to the ground are ${passingTrain} m/s and ${cyclist} m/s respectively. How much time passes between the two events shown?`,
      travelTime(trainLength, relativeSpeed(passingTrain, cyclist)), 's',
      `In the cyclist’s frame, the train moves at ${passingTrain} − ${cyclist} = ${relativeSpeed(passingTrain, cyclist)} m/s. One train length passes the fixed cyclist: ${trainLength} m ÷ ${relativeSpeed(passingTrain, cyclist)} m/s = ${travelTime(trainLength, relativeSpeed(passingTrain, cyclist))} s.`,
      'Work from the cyclist’s frame. How much of the train has to pass that fixed point?'),
    explain('frame-sign',
      'A lamp fixed to the platform appears to move west in footage taken from an eastbound train. Explain why.',
      'My explanation states that the lamp is stationary relative to the platform and subtracts the train’s positive velocity to obtain a negative lamp velocity in the train’s frame.',
      'In the platform frame the lamp has zero velocity. Relative to the moving camera it has 0 minus the train’s positive ground velocity. The negative sign means west.'),
  ], graph('s', 'Passenger relative to platform', platformReading.passenger.velocity, 0, 4, 12, 3)),
  minutes: 8,
};

const tug = accelerationAreas(tugExample.duration);
// Different from the independent gate test: this example compares a place with an instant.
const comparisonSlower = 6;
const comparisonFaster = 10;
const comparisonAcceleration = -2;
const comparisonMark = brakingDistance(comparisonSlower, comparisonAcceleration);
const comparisonExit = speedAfter(comparisonFaster, comparisonAcceleration, comparisonMark)!;
const slowStopTime = timeAtRest({ s0: 0, u: comparisonSlower, a: comparisonAcceleration })!;
const fastAtSlowStop = velocity(slowStopTime, { s0: 0, u: comparisonFaster, a: comparisonAcceleration });
const tunnelInitialVelocity = -10;
const tunnelAcceleration = 2;
const tunnelDisplacement = -11;
const tunnelExitVelocity = -speedAfter(tunnelInitialVelocity, tunnelAcceleration, tunnelDisplacement)!;
const tunnelExitSquared = tunnelInitialVelocity ** 2 + 2 * tunnelAcceleration * tunnelDisplacement;
const scanStartVelocity = 3;
const scanEndVelocity = -5;
const scanTime = 6;
const scanMeanVelocity = (scanStartVelocity + scanEndVelocity) / 2;
const scanDisplacement = scanMeanVelocity * scanTime;


export const acceleration = {
  ...lesson('constant-acceleration', 'v² = u² + 2aΔx', 'With constant acceleration, velocity changes linearly and displacement is the signed area under the trace.', [
    lab('strip', 'equations', 'How far in three seconds?',
      `A tug enters a test lane at ${tugExample.initialVelocity} m/s and slows steadily to ${tug.velocity} m/s in ${tug.time} s.`,
      'Build the area under the trace.'),
    note('area-rule',
      `Keep the tug at its initial velocity and it would travel ${tug.initialRectangle} m. But the velocity drops by ${tugExample.initialVelocity - tug.velocity} m/s. The triangular shortfall is ${Math.abs(tug.signedTriangle)} m, so the tug moves ${tug.initialRectangle} − ${Math.abs(tug.signedTriangle)} = ${tug.displacement} m forwards. That is Δx = ut + ½at². The minus sign comes from a, not from travelling backwards.`,
      `You can also split the actual area into a ${tug.finalRectangle} m rectangle and a ${tug.differenceTriangle} m triangle: still ${tug.displacement} m. Treat it as one trapezium and you get Δx = ½(u + v)t. With constant acceleration the trace is straight, so both splits work. Pick the relation that uses what you know. For u, a and t use the first; for u, v and t use the second.`,
      'What if time is missing? Multiply Δx = ½(u + v)t by 2a. Since at = v − u, this gives 2aΔx = (u + v)(v − u) = v² − u². If u and v are known and a is nonzero, this relation gives Δx. A scooter slowing from +6 to +2 m/s at −2 m/s² travels (2² − 6²) ÷ (−4) = 8 m.'),
    number('base',
      'A cart starts at 2 m/s and accelerates at 3 m/s² for 4 s. Calculate its displacement in metres.',
      position(4, { s0: 0, u: 2, a: 3 }), 'm',
      'You know u, a and t. Use Δx = ut + ½at² without first finding v. The initial-speed rectangle is 8 m and the triangle adds 24 m, giving 32 m.',
      'The final velocity is not given. Which area split uses only the starting velocity, acceleration and time?'),
    choice('turn',
      `Two trolleys cross a line at the same instant: ${comparisonSlower} m/s and ${comparisonFaster} m/s, both east. They brake at ${Math.abs(comparisonAcceleration)} m/s². When the slower trolley stops at a mark, the faster one is moving at ${fastAtSlowStop} m/s. What can you say about its speed when it crosses that mark?`,
      `More than ${fastAtSlowStop} m/s.`,
      [
        [`Exactly ${fastAtSlowStop} m/s.`, 'That compares the two trolleys at the instant the slow one stops. Does the faster one reach the mark earlier or later?', 'K-V-DISTANCE'],
        ['It has already stopped.', 'The faster trolley starts with a larger squared speed. An equal braking distance removes the same amount of squared speed.', 'K-BRAKE-LINEAR'],
      ],
      `The slow trolley stops at ${comparisonSlower}² ÷ (2 × ${Math.abs(comparisonAcceleration)}) = ${comparisonMark} m. For the faster one at the ${comparisonMark} m mark, v² = ${comparisonFaster}² − 2 × ${Math.abs(comparisonAcceleration)} × ${comparisonMark} = ${comparisonExit ** 2} m²/s², so v = ${comparisonExit} m/s. At ${slowStopTime} s, when the slow one stops, the faster one is already past the mark and moving at ${fastAtSlowStop} m/s. Same place and same time are different comparisons.`),
    lab('measure', 'brakes', 'Double the speed',
      'Both tugs brake at 2 m/s². How does doubling the starting speed change the stopping distance?',
      'Try a new stop.'),
    challenge(
      'A cart brakes from speed u to rest in distance d. Starting at 3u, it brakes with the same constant acceleration until its speed is u. Enter the multiple of d it travels on the second run.',
      'You need a distance, not a time. Compare the falls in squared speed.',
      'The first run loses u² of squared speed in distance d. The second loses 9u² − u² = 8u². With the same braking acceleration, that is eight times as far: 8d.'),
  ], [
    number('without-time',
      'A tram brakes uniformly from 12 m/s at −3 m/s². Calculate its stopping distance in metres.',
      brakingDistance(12, -3), 'm',
      '“Stopping” gives v = 0. No time is given, so use v² = u² + 2aΔx: 0 = 144 − 6Δx. The stopping distance is 24 m.',
      '“Stopping” tells you a final velocity. Which relation links the two velocities, acceleration and distance without using time?'),
    number('gate','A cart enters a 4 m braking zone at 8 m/s and decelerates at 2 m/s². Calculate its exit speed in m/s to one decimal place.',speedAfter(8,-2,4)!,'m/s','v² = 8² − 2 × 2 × 4 = 48. Taking the positive root gives 6.9 m/s.','Use the displacement between the gates.',0.051),
    explain('assume',
      'A motion sensor records a curved velocity–time trace. Explain why using a single constant acceleration may give the wrong displacement.',
      'My explanation says that the changing gradient means acceleration is not constant, and that displacement is the signed area under the actual curve.',
      'A single constant acceleration predicts a straight line. The curved trace has a changing gradient, and its signed area can differ from the area under the straight line joining its endpoints.'),
    number('westbound-gate',
      `A maintenance rover moves west at ${Math.abs(tunnelInitialVelocity)} m/s into a tunnel. Over the next ${Math.abs(tunnelDisplacement)} m it accelerates uniformly at ${tunnelAcceleration} m/s² east, without turning. Take east as positive. Calculate the rover’s signed exit velocity in m/s to one decimal place.`,
      tunnelExitVelocity, 'm/s',
      `u = −${Math.abs(tunnelInitialVelocity)} m/s, a = +${tunnelAcceleration} m/s² and Δx = −${Math.abs(tunnelDisplacement)} m. Then v² = (−${Math.abs(tunnelInitialVelocity)})² + 2(+${tunnelAcceleration})(−${Math.abs(tunnelDisplacement)}) = ${tunnelExitSquared} m²/s². It has not turned, so take the negative root: v = −${Math.abs(tunnelExitVelocity).toFixed(1)} m/s.`,
      'Put east and west on one signed axis. Which sign belongs to the displacement during braking?', 0.051),
    number('scan-displacement',
      `An inspection carriage initially runs east along a conveyor at ${scanStartVelocity} m/s. Its acceleration is constant. After ${scanTime} s it is moving west at ${Math.abs(scanEndVelocity)} m/s. Take east as positive. Calculate its signed displacement over those ${scanTime} s in metres.`,
      scanDisplacement, 'm',
      `The velocity changes linearly from +${scanStartVelocity} to −${Math.abs(scanEndVelocity)} m/s, so its mean velocity is (+${scanStartVelocity} − ${Math.abs(scanEndVelocity)}) ÷ 2 = −${Math.abs(scanMeanVelocity)} m/s. Over ${scanTime} s that gives −${Math.abs(scanDisplacement)} m. The carriage reverses: the area below zero (westward motion) outweighs the area above zero.`,
      'These two velocities point in opposite directions. How should that affect your calculation of the net change in position?'),
  ], graph('v', 'A uniform stop', 8, -2, 4, 8, 2)),
  minutes: 8,
};

export const freeFall = {
  ...lesson('measuring-g', 'g = 2 × slope of h–t²', 'For release from rest, h = ½gt². The gradient of h against t² is half the free-fall acceleration.', [
    lab('apex', 'throw', 'At the top',
      'A ball is thrown straight up. At its highest point, which way is its acceleration? Ignore air resistance.',
      'Check the frame.'),
    note('axis',
      'Take up as positive. At the top v = 0 for an instant. The velocity is positive just before and negative just after; it keeps changing downwards. Gravity gives a = −g throughout the flight.',
      'In the drop rig, take down as positive. The same downward acceleration is now +g, so h = ½gt² from rest. The gradient from A to B is (1.50 − 0.50) ÷ (0.30 − 0.10) = 5.0 m/s². The graph gives g/2. Double the gradient: g = 10 m/s².'),
    number('base',
      'A ball leaves the hand at 9.81 m/s vertically upwards. Take g = 9.81 m/s². Find its time to the top in seconds.',
      travelTime(9.81, G), 's',
      'At the highest point velocity is zero. With up positive, v = u − gt, so 0 = 9.81 − 9.81t and t = 1.00 s.',
      'Set the final velocity to zero, not the acceleration.'),
    choice('turn',
      'A camera times balls dropped from rest at several heights. Which axes give a straight line whose gradient is g/2?',
      'Drop height on the vertical axis; time squared on the horizontal axis.',
      [
        ['Drop height on the vertical axis; elapsed time on the horizontal axis.', 'Doubling the time multiplies the drop height by four, so those axes produce a curve.', 'X-HALF'],
        ['Time squared on the vertical axis; drop height on the horizontal axis.', 'Swapping the axes gives the reciprocal gradient, 2/g.'],
      ],
      'Starting from rest, h = (g/2)t². That is a straight line through the origin in the ideal model, with the coefficient of t² as the gradient.'),
    lab('experiment', 'drop', 'Measure gravity',
      'For each drop, the timer starts at release and stops when the ball first breaks the light gate. Estimate g from the graph of height against time squared.',
      'Use two well-separated points on the line.'),
    challenge(
      'The timer starts just after the ball has started falling instead of at release. Can you use h = ½gt² for the drop height measured from when this late timer starts?',
      'Was the ball at rest when the late timer read zero?',
      'No. The ball already has a downward velocity when this clock starts. With down positive, the height fallen after this start is u₀t + ½gt². The u₀t term is zero only for an interval starting from rest. If you instead keep the same release-to-gate height, a late start records a shorter time and makes 2h/t² too high.'),
  ], [
    number('fit',
      'A best-fit line on an h against t² graph passes through (0.04 s², 0.196 m) and (0.16 s², 0.784 m). Find g in m/s².',
      gFromGradient(gradient(.04, .196, .16, .784)), 'm/s²',
      'The line rises by 0.784 − 0.196 = 0.588 m over 0.16 − 0.04 = 0.12 s². The gradient is 4.9 m/s². Double it to obtain 9.8 m/s².',
      'Find rise over run with two widely spaced points on the line, not two scattered readings.'),
    number('downward',
      'A ball is released from rest. Up is positive. Take g = 9.81 m/s². Give its velocity after 0.50 s in m/s to two significant figures.',
      velocity(.5, { s0: 0, u: 0, a: -G }), 'm/s',
      'The ball starts from rest and accelerates downwards, so v = −gt = −4.905 m/s, or −4.9 m/s.',
      'Choose the sign using the given upwards axis.', .051),
    explain('systematic',
      'The timer includes the same extra delay on every drop. Explain why repeated readings alone will not remove this error.',
      'I identified a systematic time offset which remains when readings are averaged.',
      'The same delay is added to every reading, so the average still has that delay. At a fixed height this makes the single-drop estimate 2h/t² too low. Check the release trigger against the instant the ball starts moving, and the gate trigger against the first interruption of the beam.'),
  ], { kind: 'fallGraph', gradient: dropHeight(1) }),
  minutes: 8,
};
