import { exitGate } from '../../physics/braking-formula.ts';
import { stationTrains } from '../../physics/motion-evidence.ts';
import { accelerationAreas, tugExample } from '../../physics/acceleration-lesson.ts';
import { G, brakingDistance, gFromGradient, position, speedAfter, timeAtRest, velocity } from '../../physics/kinematics.ts';
import { dropHeight, gradient, relativeSpeed, travelTime } from '../../physics/motion-lab.ts';
import { frameSample, observerTransfer, trainPass } from '../../physics/relative-motion.ts';
import { dropFitPoints, dropFitReadings, westboundRun } from './modelling-evidence.ts';
import { choice, challenge, explain, graph, lab, lesson, note, number } from './author.ts';

const cameraSecond = 1;
const platformReading = frameSample(cameraSecond, 'platform');
const carriageReading = frameSample(cameraSecond, 'carriage');
const ferrySpeed = 5;
const deckVelocity = -2;
const shoreVelocity = ferrySpeed + deckVelocity;
const { ahead: fasterTrain, camera: slowerTrain } = stationTrains;
const { length: trainLength, trainSpeed: passingTrain, cyclingSpeed: cyclist, gain: passSpeed } = trainPass;

export const anotherSeat = {
  ...lesson('another-seat', 'vrel = vbody − vobserver', 'Choose positive, put both velocities in the same frame, then subtract the observer’s velocity.', [
    lab('camera', 'frame', 'Same passenger, two cameras',
      'Watch the passenger and the lamp for one second from the platform. Then predict what the train camera will see.',
      'Compare the passenger and the lamp at the same instant.'),
    note('rule',
      `East is positive in both cameras. In one second the train moves ${platformReading.train.velocity} m east and the passenger walks ${Math.abs(carriageReading.passenger.velocity)} m west along it. From the platform the passenger moves ${platformReading.passenger.velocity} m east.`,
      `From the carriage, subtract the train’s change in position. The passenger moves +${platformReading.passenger.velocity} − ${platformReading.train.velocity} = −${Math.abs(carriageReading.passenger.velocity)} m. The lamp moves 0 − ${platformReading.train.velocity} = −${Math.abs(carriageReading.lamp.velocity)} m. The same subtraction works for velocities.`),
    { ...number('base',
      `A ferry travels east at ${ferrySpeed} m/s relative to shore. A walker heads west at ${Math.abs(deckVelocity)} m/s relative to the deck. Take east as positive. Calculate the walker’s velocity relative to shore.`,
      shoreVelocity, 'm/s',
      `In one second the deck carries the walker ${ferrySpeed} m east. Walking back ${Math.abs(deckVelocity)} m leaves a net ${shoreVelocity} m east. Relative to shore the velocity is (+${ferrySpeed}) + (−${Math.abs(deckVelocity)}) = +${shoreVelocity} m/s.`,
      'In one second, how far does the deck carry the walker? How far back does the walker go?'),
      feedback: 'The deck carries the walker east faster than they walk west.',
      missCues: [
        { value: ferrySpeed - deckVelocity, cue: 'The deck moves east and the walker heads west along it. Give those motions opposite signs.' },
        { value: deckVelocity, cue: 'That is the view from the deck. How far does the deck itself move in one second?' },
        { value: -shoreVelocity, cue: 'Compare the two speeds. Which direction wins, and which sign represents that direction?' },
      ],
    },
    choice('turn',
      'A passenger walks west in a train but moves east past the platform. What must be true?',
      'The eastbound train outpaces the westbound walk.',
      [
        ['The passenger must be changing direction.', 'Both cameras record the same instant. Could the two velocities differ just because the cameras move differently?', 'K-SIGN-CONV'],
        ['The train must be accelerating.', 'An eastward train velocity and a smaller westward walking velocity already give an eastward result.', 'K-SPEED-VEL'],
        ['The train and the passenger have equal speeds.', 'Equal speeds in opposite directions would cancel in the platform frame.', 'K-SIGN-CONV'],
      ],
      'The platform adds the train’s eastward velocity to the passenger’s westward velocity in the train. For the sum to point east, the eastward term must be larger.'),
    lab('replay', 'frame', 'Stay by the lamp',
      'Walk towards the tail. Can you keep the gap at zero as the train moves east?',
      'Change the walking speed, then compare both cameras at the same instant.'),
    challenge(
      `An inspection cart travels west at ${Math.abs(observerTransfer.observerVelocity)} m/s. Its camera sees a courier moving east at ${observerTransfer.bodyRelativeVelocity} m/s. Predict the courier’s signed velocity from the platform, with east positive.`,
      'You have the relative velocity. What signed observer velocity must you add to get back to the platform?',
      `Add the camera’s ground velocity to its reading: +${observerTransfer.bodyRelativeVelocity} + (−${Math.abs(observerTransfer.observerVelocity)}) = −${Math.abs(observerTransfer.bodyPlatformVelocity)} m/s. The courier is moving west relative to the platform.`),
  ], [
    { ...number('camera-speed',
      'A camera rides on the slower train. What velocity does it measure for the faster train? Take east as positive.',
      relativeSpeed(fasterTrain, slowerTrain), 'm/s',
      `The slower train carries the camera east. Subtract its +${slowerTrain} m/s from the faster train’s +${fasterTrain} m/s to get +${relativeSpeed(fasterTrain, slowerTrain)} m/s.`,
      'Follow the gap between the two fronts for one second. Which train carries the camera?'),
      evidence: 'station-frames',
      feedback: 'The gap grows eastwards in the slower train’s frame.',
      missCues: [
        { value: fasterTrain, cue: 'That is the faster train’s velocity from the station. The camera moves too.' },
        { value: slowerTrain + fasterTrain, cue: 'Both fronts move east. Does the faster one gain their combined travel or just the difference?' },
        { value: relativeSpeed(slowerTrain, fasterTrain), cue: 'That sign would put the faster train behind the camera after one second. Which front pulls ahead?' },
      ],
    },
    { ...number('overtake',
      `A ${trainLength} m train (${passingTrain} m/s) and a cyclist (${cyclist} m/s) both travel east. How long does the pass take?`,
      trainPass.duration, 's',
      `From the cyclist’s seat, the train gains ${passingTrain} − ${cyclist} = ${passSpeed} m each second. Its rear starts ${trainLength} m behind the cyclist and finishes level, so the pass takes ${trainLength} m ÷ ${passSpeed} m/s = ${trainPass.duration} s.`,
      'At the start, how far behind the cyclist is the rear of the train? How fast does that gap close?'),
      feedback: 'The rear catches the cyclist when the train has gained one full train length.',
      missCues: [
        { value: travelTime(trainLength, passingTrain), cue: 'That would work for a fixed post. The cyclist keeps moving while the train passes.' },
        { value: travelTime(trainLength, passingTrain + cyclist), cue: 'Add speeds for a head-on pass. Here both move east. How fast does the rear gain?' },
        { value: passSpeed, cue: 'That matches the relative speed in m/s. How long does it take to gain one train length?' },
      ],
    },
    explain('frame-sign',
      'A lamp fixed to the platform appears to move west in footage from an eastbound train. Explain this using signed velocities. Take east as positive.',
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
const { entryVelocity: tunnelInitialVelocity, acceleration: tunnelAcceleration, displacement: tunnelDisplacement } = westboundRun;
const tunnelExitVelocity = -speedAfter(tunnelInitialVelocity, tunnelAcceleration, tunnelDisplacement)!;
const tunnelExitSquared = tunnelInitialVelocity ** 2 + 2 * tunnelAcceleration * tunnelDisplacement;
const tramStop = { s0: 0, u: 12, a: -3 };
const tramStopDistance = brakingDistance(tramStop.u, tramStop.a);
const scanStartVelocity = 3;
const scanEndVelocity = -5;
const scanTime = 6;
const scanMeanVelocity = (scanStartVelocity + scanEndVelocity) / 2;
const scanDisplacement = scanMeanVelocity * scanTime;
const scanRun = { s0: 0, u: scanStartVelocity, a: (scanEndVelocity - scanStartVelocity) / scanTime };
const scanTurnaround = position(timeAtRest(scanRun)!, scanRun);
const scanDistance = scanTurnaround + (scanTurnaround - scanDisplacement);


export const acceleration = {
  ...lesson('constant-acceleration', 'v² = u² + 2aΔx', 'With constant acceleration, velocity changes linearly and displacement is the signed area under the trace.', [
    lab('strip', 'equations', 'How far in 3 s?',
      `A tug enters a test lane at ${tugExample.initialVelocity} m/s and slows steadily to ${tug.velocity} m/s in ${tug.time} s.`,
      'Build the area under the trace.'),
    note('area-rule',
      `Start with initial velocity u. Here a < 0, so trim the triangle: ${tug.initialRectangle} − ${Math.abs(tug.signedTriangle)} = ${tug.displacement} m.`,
      `Split at final velocity v: ${tug.finalRectangle} + ${tug.differenceTriangle} = ${tug.displacement} m. With constant acceleration the mean velocity is halfway between u and v.`,
      'Multiply the trapezium equation by 2a. Since at = v − u, 2aΔx = (u + v)(v − u) = v² − u².',
      'A scooter going from +6 to +2 m/s at −2 m/s² travels (2² − 6²) ÷ (−4) = 8 m. To find displacement this way, acceleration must not be zero.'),
    { ...number('base',
      'A cart starts at 2 m/s and accelerates at 3 m/s² for 4 s. Calculate its displacement in metres.',
      position(4, { s0: 0, u: 2, a: 3 }), 'm',
      'You know u, a and t. Use Δx = ut + ½at² without first finding v. The initial-speed rectangle is 8 m and the triangle adds 24 m, giving 32 m.',
      'Split the area under the velocity graph into a rectangle and a triangle.'),
      feedback: 'The rectangle gives 8 m. The triangle adds another 24 m.',
      missCues: [
        { value: 24, cue: 'That covers the acceleration alone. What does the initial speed contribute?' },
        { value: 8, cue: 'That covers the starting speed alone. Which area does the acceleration add?' },
        { value: 14, cue: 'That matches the final velocity in m/s. Which part of the graph gives metres?' },
        { value: 56, cue: 'Was the cart moving at its final speed the whole time?' },
      ] },
    choice('turn',
      `Two trolleys pass a line at the same instant, heading east at ${comparisonSlower} m/s and ${comparisonFaster} m/s. Each brakes at ${Math.abs(comparisonAcceleration)} m/s². At the instant the slower one stops at a mark, the faster one moves at ${fastAtSlowStop} m/s. How fast is it when it crosses that mark?`,
      `More than ${fastAtSlowStop} m/s.`,
      [
        [`Exactly ${fastAtSlowStop} m/s.`, 'That compares the two trolleys at the instant the slow one stops. Does the faster one reach the mark earlier or later?', 'K-V-DISTANCE'],
        ['It has already stopped.', 'The faster trolley starts with a larger squared speed. An equal braking distance removes the same amount of squared speed.', 'K-BRAKE-LINEAR'],
      ],
      `The slow trolley stops at ${comparisonSlower}² ÷ (2 × ${Math.abs(comparisonAcceleration)}) = ${comparisonMark} m. For the faster one at the ${comparisonMark} m mark, v² = ${comparisonFaster}² − 2 × ${Math.abs(comparisonAcceleration)} × ${comparisonMark} = ${comparisonExit ** 2} m²/s², so v = ${comparisonExit} m/s. At ${slowStopTime} s, when the slow one stops, the faster one is already past the mark and moving at ${fastAtSlowStop} m/s. Same place and same time are different comparisons.`),
    lab('measure', 'brakes', 'Double the speed',
      'Both brake at 2 m/s². How far does B go compared with A?',
      'Try a new stop.'),
    challenge(
      'From speed u, the cart needs distance d to stop. It now starts at 3u and brakes at the same constant rate. How many times d will it travel before its speed falls to u?',
      'You need a distance, not a time. Compare the falls in squared speed.',
      'The first run loses u² of squared speed in distance d. The second loses 9u² − u² = 8u². With the same braking acceleration, that is eight times as far: 8d.'),
  ], [
    { ...number('without-time',
      'A tram brakes uniformly from 12 m/s at −3 m/s². Calculate its stopping distance in metres.',
      tramStopDistance, 'm',
      '“Stopping” gives v = 0. No time is given, so use v² = u² + 2aΔx: 0 = 144 − 6Δx. The stopping distance is 24 m.',
      'Set the final velocity to zero. Which equation then gives distance without needing time?'),
      feedback: 'At the stop, the final velocity is zero. You can find distance without finding time first.',
      missCues: [
        { value: timeAtRest(tramStop)!, cue: 'Check the units of your calculation. Dividing a velocity by an acceleration gives a time, not a distance.' },
        { value: -tramStopDistance, cue: 'Stopping distance is a length, not signed. Check the sign of the braking acceleration on your axis.' },
      ],
    },
    { ...number('gate', 'A cart enters a 4 m braking zone at 8 m/s and decelerates at 2 m/s². Calculate its exit speed in m/s to one decimal place.',
      speedAfter(exitGate.initial, -exitGate.deceleration, exitGate.length)!, 'm/s',
      'v² = 8² − 2 × 2 × 4 = 48. Taking the positive root gives 6.9 m/s.',
      'Use the displacement between the gates.', exitGate.tolerance),
      workbench: 'braking-exit',
      feedback: 'The exit speed is lower than the entry speed, as expected while braking.' },
    explain('assume',
      'A motion sensor records a curved velocity–time trace. Explain why using a single constant acceleration may give the wrong displacement.',
      'My explanation says that the changing gradient means acceleration is not constant, and that displacement is the signed area under the actual curve.',
      'A single constant acceleration predicts a straight line. The curved trace has a changing gradient, and its signed area can differ from the area under the straight line joining its endpoints.'),
    {
      ...number('westbound-gate',
        'The rover accelerates uniformly and does not turn between these gates. East is positive. Find its signed exit velocity in m/s to one decimal place.',
        tunnelExitVelocity, 'm/s',
        `u = −${Math.abs(tunnelInitialVelocity)} m/s, a = +${tunnelAcceleration} m/s² and Δx = −${Math.abs(tunnelDisplacement)} m. Then v² = (−${Math.abs(tunnelInitialVelocity)})² + 2(+${tunnelAcceleration})(−${Math.abs(tunnelDisplacement)}) = ${tunnelExitSquared} m²/s². It has not turned, so take the negative root: v = −${Math.abs(tunnelExitVelocity).toFixed(1)} m/s.`,
        'Put east and west on one signed axis. Which sign belongs to the displacement during braking?', 0.051),
      evidence: 'westbound-gates',
      feedback: 'The rover is still moving west at the exit, so its velocity is negative with east positive.',
      missCues: [
        { value: -tunnelExitVelocity, cue: 'When you take the square root, use the rover’s direction at the exit to choose the sign.' },
        { value: tunnelExitSquared, cue: 'Check whether the equation has given you velocity squared or velocity.' },
      ],
    },
    { ...number('scan-displacement',
      `A carriage moves east at ${scanStartVelocity} m/s. With constant acceleration, ${scanTime} s later it moves west at ${Math.abs(scanEndVelocity)} m/s. East is positive. Find its signed displacement in metres.`,
      scanDisplacement, 'm',
      `The velocity changes linearly from +${scanStartVelocity} to −${Math.abs(scanEndVelocity)} m/s, so its mean velocity is (+${scanStartVelocity} − ${Math.abs(scanEndVelocity)}) ÷ 2 = −${Math.abs(scanMeanVelocity)} m/s. Over ${scanTime} s that gives −${Math.abs(scanDisplacement)} m. The carriage reverses: the area below zero (westward motion) outweighs the area above zero.`,
      'Put both velocities on the east-positive axis before finding their mean.'),
      feedback: 'The westward part outweighs the eastward part, so the net displacement is west.',
      missCues: [
        { value: (scanStartVelocity + Math.abs(scanEndVelocity)) / 2 * scanTime, cue: 'The two velocities point in opposite directions. Give them different signs before averaging.' },
        { value: -scanDisplacement, cue: 'On a velocity–time graph, area below zero subtracts from area above zero. Which area is bigger?' },
        { value: scanDistance, cue: 'That matches the length of the trip. For displacement, which leg counts against the other?' },
      ],
    },
  ], graph('v', 'Tug in the test lane', tugExample.initialVelocity, tugExample.acceleration, tugExample.duration, tugExample.initialVelocity, 2)),
  minutes: 8,
};

const launchSpeed = 9.81;
const timeToTop = timeAtRest({ s0: 0, u: launchSpeed, a: -G })!;
const droppedBall = { s0: 0, u: 0, a: -G };
const halfSecond = .5;
const fallingVelocity = velocity(halfSecond, droppedBall);

const [fitA, fitB] = dropFitPoints;
const fitGradient = gradient(fitA.timeSquared, fitA.height, fitB.timeSquared, fitB.height);

const firstDrop = dropFitReadings[0], lastDrop = dropFitReadings[dropFitReadings.length - 1];
const outerDropGradient = gradient(firstDrop.timeSquared, firstDrop.height, lastDrop.timeSquared, lastDrop.height);

export const freeFall = {
  ...lesson('measuring-g', 'g = 2 × slope of h–t²', 'For release from rest, h = ½gt². The gradient of h against t² is half the free-fall acceleration.', [
    lab('apex', 'throw', 'At the top',
      'A ball is thrown straight up. At its highest point, which way is its acceleration? Ignore air resistance.',
      'Check the frame.'),
    note('axis',
      'At the top, v = 0 for an instant. Gravity points down, so a = −g. What if down is positive?',
      'In the drop rig, down is positive. Use A and B on the fitted line: divide the rise in height by the run in time squared.',
      'Starting from rest, h = ½gt². So the gradient of height against time squared is g/2. Double the gradient to get g.'),
    { ...number('base',
      `A ball leaves the hand at ${launchSpeed} m/s vertically upwards. Take g = ${G} m/s². Find its time to the top in seconds.`,
      timeToTop, 's',
      'At the highest point velocity is zero. With up positive, v = u − gt, so 0 = 9.81 − 9.81t and t = 1.00 s.',
      'Set the final velocity to zero, not the acceleration.'),
      feedback: 'At the top, gravity has removed exactly the initial upward velocity.',
      missCues: [
        { value: 0, cue: 'The velocity reaches zero at the top. How long does gravity take to slow the ball to rest?' },
        { value: 2 * timeToTop, cue: 'That time includes the return to the hand. When does the ball stop rising?' },
      ],
    },
    choice('turn',
      'Balls drop from rest at different heights. Which axes give a straight line of gradient g/2?',
      'Vertical: height. Horizontal: time squared.',
      [
        ['Vertical: height. Horizontal: time.', 'Doubling the time multiplies the drop height by four, so those axes produce a curve.', 'X-HALF'],
        ['Vertical: time squared. Horizontal: height.', 'Swapping the axes gives the reciprocal gradient, 2/g.'],
      ],
      'Starting from rest, h = (g/2)t². That is a straight line through the origin in the ideal model, with the coefficient of t² as the gradient.'),
    lab('experiment', 'drop', 'Measure gravity',
      'Timer starts at release and stops at the first beam break.',
      'Use two well-separated points on the line.'),
    challenge(
      'If you use the full height in 2h/t², how will the late clock change your estimate of g?',
      'Both timers stop at the gate. Which part of the fall did the late timer miss?',
      'The same release-to-gate height paired with the shorter time makes 2h/t² too high. Even if you move the ruler to the late start, the ball already has a downward velocity. With down positive, its displacement from that start is u₀t + ½gt².'),
  ], [
    {
      ...number('fit',
        'Drops from rest: calculate g in m/s² using fit points A and B.',
        gFromGradient(fitGradient), 'm/s²',
        `Use A and B on the fitted line. The crosses are individual drops; joining the outer two need not follow the overall trend.\nRise: ${fitB.height.toFixed(3)} − ${fitA.height.toFixed(3)} = ${(fitB.height-fitA.height).toFixed(3)} m. Run: ${fitB.timeSquared.toFixed(2)} − ${fitA.timeSquared.toFixed(2)} = ${(fitB.timeSquared-fitA.timeSquared).toFixed(2)} s².\nGradient = rise ÷ run = ${fitGradient.toFixed(1)} m/s². Since h = ½gt², g = 2 × gradient = ${gFromGradient(fitGradient).toFixed(1)} m/s².`,
        'Use A and B. What does rise ÷ run give?'),
      feedback: 'The fitted line’s gradient is half of g.',
      missCues: [
        { value: fitGradient, cue: 'That matches the line’s gradient. Is it g or g/2?' },
        { value: gFromGradient(outerDropGradient), cue: 'That fits the two outer drops. Use the line instead.' },
      ],
      evidence: 'drop-fit-points',
    },
    { ...number('downward',
      `A ball is released from rest. Up is positive. Take g = 9.81 m/s². Give its velocity after ${halfSecond.toFixed(2)} s in m/s to two significant figures.`,
      fallingVelocity, 'm/s',
      'The ball starts from rest and accelerates downwards, so v = −gt = −4.905 m/s, or −4.9 m/s.',
      'Choose the sign using the given upwards axis.', .051),
      feedback: 'With up positive, the falling ball has a negative velocity.',
      missCues: [
        { value: -fallingVelocity, cue: 'The speed is right. Which way is the ball moving on the up-positive axis?' },
        { value: velocity(1, droppedBall), cue: 'That would be its velocity after a whole second. How long did it actually fall?' },
        { value: position(halfSecond, droppedBall), cue: 'That matches the displacement. Velocity changes by acceleration times time.' },
      ],
    },
    explain('systematic',
      'At a fixed height, the timer starts 30 ms before each release. Explain why averaging the readings does not remove this error.',
      'I explained that each time is 30 ms too long, so the mean still includes the same 30 ms.',
      'Repeating at the same height can reduce random scatter. It does not remove the 30 ms added to every time. With too much time in 2h/t², the single-drop estimate of g is too low. Check the release trigger against the first motion of the ball, and the stop trigger against the first break in the beam.'),
  ], { kind: 'fallGraph', gradient: dropHeight(1) }),
  minutes: 8,
};
