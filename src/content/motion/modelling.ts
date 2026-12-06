import { G, brakingDistance, gFromGradient, position, speedAfter, velocity } from '../../physics/kinematics.ts';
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
      `A ${trainLength} m train overtakes a cyclist. The train moves east at ${passingTrain} m/s and the cyclist moves east at ${cyclist} m/s, both relative to the ground. Calculate the time from the front of the train reaching the cyclist to its rear clearing the cyclist.`,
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

export const acceleration = lesson('constant-acceleration','v² = u² + 2aΔx','For constant acceleration, velocity changes linearly and displacement is the area under that line.',[
  lab('strip','equations','Build the braking graph','Start with velocity u. After t seconds at constant acceleration a, the change in velocity is at. The final height of the line is v = u + at.', 'Move the time cursor. Follow the top edge of the shaded region.'),
  note('area-rule','Split the area into a rectangle ut and a signed triangle ½at². Adding them gives Δx = ut + ½at². The same trapezium has area ½(u + v)t.','Eliminating t using v = u + at gives v² = u² + 2aΔx. All four equations assume constant acceleration. Choose one containing the known quantities and the unknown.'),
  number('base','A cart starts at 2 m/s and accelerates at 3 m/s² for 4 s. Calculate its displacement in metres.',position(4,{s0:0,u:2,a:3}),'m','The initial-speed rectangle is 8 m. The acceleration triangle adds 24 m.','Use the rectangle and triangle on the velocity graph.'),
  choice('turn','Two trolleys start braking at the same line at 4 and 8 m/s, both at −2 m/s². At the point where the slower one stops, how fast is the faster one going?', 'More than 4 m/s',
    [['Exactly 4 m/s','Equal distances do not mean equal braking times.','K-SPEED-VEL'],['It has already stopped','Compare the original areas under the velocity traces.']], 'The slower trolley stops after 4 m. For the faster one, v² = 64 − 16 = 48, so it is still moving at about 6.9 m/s.'),
  lab('measure','brakes','Brake from the same line','The distance needed to stop increases with the square of the initial speed. The mark is the stopping position of the slower trolley.', 'Scrub time. Compare the faster trolley’s speed as its nose crosses the mark.'),
  challenge('An unknown constant braking acceleration stops a cart from speed u in distance d. It starts again at 3u. How far does it travel before slowing to u?', 'Compare squared speeds in v² − u² = 2aΔx.', 'The squared-speed loss is 9u² − u² = 8u². Each loss of u² takes distance d, so the distance is 8d.'),
],[
  number('without-time','A tram brakes uniformly from 12 m/s at −3 m/s². Calculate its stopping distance in metres.',brakingDistance(12,-3),'m','Set v = 0 in v² = u² + 2aΔx. The stopping distance is 24 m.','Use the equation without time.'),
  number('gate','A cart enters a 4 m braking zone at 8 m/s and decelerates at 2 m/s². Calculate its exit speed in m/s to one decimal place.',speedAfter(8,-2,4)!,'m/s','v² = 8² − 2 × 2 × 4 = 48. Taking the positive root gives 6.9 m/s.','Use the displacement between the gates.',0.051),
  explain('assume','A motion sensor shows a curved v–t line. Explain why using a single constant a may give the wrong displacement.', 'I linked the changing slope to changing acceleration and displacement to area.','The slope and hence acceleration vary. The area under the actual curve can differ from the trapezium joining its endpoints.'),
],graph('v','A uniform stop',8,-2,4,8,2));

export const freeFall = lesson('measuring-g','g = 2 × slope of h–t²','For release from rest, h = ½gt². The gradient of h against t² is half the free-fall acceleration.',[
  lab('apex','throw','Stop the film at the top','Ignore air resistance. A ball leaves the hand moving up. Gravity changes its velocity downwards by the same amount each second, including at the highest point.', 'Step through the top. Compare the velocity and acceleration readouts.'),
  note('axis','With up positive, a = −g throughout the flight. Before the top v is positive, at the top v = 0, and after the top v is negative. At equal heights the speeds match if air resistance is negligible.'),
  number('base','A ball leaves the hand at 9.81 m/s vertically upwards. Take g = 9.81 m/s². Find its time to the top in seconds.',travelTime(9.81,G),'s','At the top v = 0, so t = u/g = 1.00 s.','Use v = u − gt.'),
  choice('turn','A camera records a dropped ball at several heights. Which axes give a straight line whose gradient is g/2?', 'Vertical drop height against elapsed time squared',
    [['Drop height against elapsed time','Doubling the time multiplies the drop distance by four.','X-HALF'],['Elapsed time squared against drop height','Swapping the axes inverts the gradient.']], 'Starting from rest, h = ½gt². Plotting h vertically against t² horizontally gives gradient ½g.'),
  lab('experiment','drop','Measure gravity','Release from at least three heights. The light gate times each drop to the nearest millisecond. Plot your measurements and find g from twice the slope.', 'Choose a height, release the ball and collect a new dot. Compare the fitted value with 9.81 m/s².'),
  challenge('A timer starts after the ball has already fallen a short way. Does h = ½gt² still describe the drop from the timer’s start?', 'What was the speed when that clock read zero?', 'No. The ball already had a downward speed. Measured from the timer’s start, the distance includes u₀t as well as ½gt².'),
],[
  number('fit','A best-fit line on an h against t² graph passes through (0.04 s², 0.196 m) and (0.16 s², 0.784 m). Find g in m/s².',gFromGradient(gradient(.04,.196,.16,.784)),'m/s²','The gradient is 0.588/0.12 = 4.9 m/s². Double it to obtain 9.8 m/s².','Use two well-separated points on the line.'),
  number('downward','A ball is released from rest. Up is positive. Take g = 9.81 m/s². Give its velocity after 0.50 s in m/s to two significant figures.',velocity(.5,{s0:0,u:0,a:-G}),'m/s','v = −gt = −4.905 m/s, or −4.9 m/s.','The velocity is downward.',.051),
  explain('systematic','The timer includes the same extra delay on every drop. Explain why repeated readings alone will not remove this error.', 'I identified a systematic time offset which remains when readings are averaged.','Repetition can reduce scatter, but the same offset affects every result. Check the release trigger against the instant the ball starts moving.'),
],{kind:'fallGraph',gradient:dropHeight(1)});
