import { forceExample, routeExample, routeTransfer } from '../../physics/vector-lesson.ts';
import { components, sizeAtRightAngles } from '../../physics/vectors.ts';
import { gFromGradient, position } from '../../physics/kinematics.ts';
import { flightTime } from '../../physics/projectile.ts';
import { gradient, rate, triangle } from '../../physics/motion-lab.ts';
import { challenge, choice, explain, graph, lab, lesson, note, number } from './author.ts';

const routeHeading = Math.round(routeExample.headingDegrees!);
const routeDistance = routeExample.magnitude.toFixed(1);
const transferHeading = Math.round(routeTransfer.headingDegrees!);
const transferDistance = routeTransfer.magnitude.toFixed(1);

export const vectors = {
  ...lesson('adding-vectors', 'R² = x² + y²', 'Add vectors tip to tail. Resolve a vector by projecting it onto perpendicular axes.', [
    lab('path', 'map', 'Where does the route end?',
      'A survey robot travels 4 m east, then 3 m at 60° north of east. Predict its final position.',
      'Read the route.'),
    note('geometry',
      'Set a scale: 1 cm on paper represents 1 m on the ground. Draw 4 cm east. Start the 3 cm arrow at its tip and measure 60° from east there. Keep the second arrow’s length and direction when you move it.',
      `Join the original start to the new tip. That direct arrow is the resultant. A ruler should read about ${routeDistance} cm, or ${routeDistance} m on the ground. From an east line through the original start, measure about ${routeHeading}° north of east.`),
    number('base',
      'A boat goes 6 km east and then 8 km north. Calculate the magnitude of the resultant displacement in km.',
      sizeAtRightAngles(6, 8), 'km',
      'The two legs form a right triangle. √(6² + 8²) = 10 km. Only use Pythagoras directly on the legs when they are perpendicular.',
      'Join the starting point to the final point. Are the given legs perpendicular?'),
    lab('project', 'components', 'A force, two components',
      `A line pulls with ${forceExample.magnitude} N at ${forceExample.references[0].degrees}° north of east.`,
      'Try a new angle.'),
    choice('turn',
      'A 10 m displacement is 30° east of north. Which expression gives its east component?',
      '10 sin 30°',
      [
        ['10 cos 30°', 'The marked angle touches the north axis. The east component is opposite the marked angle.', 'X-TRIG'],
        ['10 ÷ sin 30°', 'The east component is a projection. Its length cannot exceed the whole arrow.'],
      ],
      'Draw perpendicular projections. The angle is measured from north, so the east component is opposite: 10 sin 30° = 5 m.'),
    lab('relabel', 'components', 'Change the reference axis',
      'The pull is unchanged. Measure its direction from north this time.',
      'Try the challenge.'),
    challenge(
      'Two displacement arrows have lengths 5 m and 3 m. Determine the minimum possible magnitude of their resultant in metres.',
      'Try placing the second arrow exactly opposite the first.',
      'The shortest possible resultant is 2 m. The 3 m arrow cancels that much of the 5 m arrow when they point in opposite directions.'),
  ], [
    number('north-ref','A glider travels 18 km at 30° east of north. Find the eastward displacement in km.',triangle(18,30,true).east,'km','East is opposite the angle. 18 sin 30° = 9 km.','Locate the angle relative to the axis.'),
    number('result','A mapping robot ends 5 m west and 12 m south of its origin. Calculate the magnitude of its displacement in metres.',sizeAtRightAngles(5,12),'m','The signs give direction. The magnitude is √(5² + 12²) = 13 m.','Use perpendicular components.'),
    explain('oblique','Describe how to find the resultant of two displacements at 70° using a scale drawing.', 'I used a consistent scale and direction, placed the arrows tip to tail, and measured the start-to-finish arrow.','Choose a scale, draw the first vector and translate the second to its tip without rotating it. Measure the resultant length and direction from the original tail to the final tip.'),
    explain('scaled-route',
      'An inspection rover travels 5 m north, then 4 m at 30° south of west. On paper use 1 cm to represent 1 m. Draw the route to scale and measure its resultant. Enter the magnitude in metres and the direction in degrees anticlockwise from east.',
      'Drawing check: use the stated scale for both legs, place them tip to tail, and draw the resultant from the first tail to the last tip. Measure its angle from east at that first tail.',
      `Your 5 cm north arrow ends where the 4 cm arrow starts. Point the second arrow 30° south of west. The resultant ends northwest of the start, about ${transferDistance} m away at ${transferHeading}° anticlockwise from east.`),
  ], {
    kind: 'vectors', header: 'Survey route', grid: 1, unit: 'm', compass: true,
    legs: [
      { ...routeExample.first, label: 'First leg' },
      { ...routeExample.second, label: 'Second leg' },
    ],
    resultant: 'shown', angle: 'shown',
  }),
  minutes: 8,
  chapters: [
    { title: 'Build a route', from: 'path' },
    { title: 'Resolve a force', from: 'project' },
    { title: 'Change the reference', from: 'turn' },
  ],
};

export const projectiles = lesson('one-clock','x = uₓt','Horizontal and vertical motion share a time. With negligible drag, only the vertical velocity changes.',[
  lab('pair','bench','One release, one clock','At the same instant, one ball rolls horizontally off a shelf while another drops from rest. Both begin with zero vertical velocity and the same downward acceleration.', 'Scrub the fall. Compare the balls against each horizontal guide.'),
  note('components','With negligible air resistance, x = uₓt and Δy = uᵧt − ½gt² for up positive. Find the time from the vertical motion, then apply it to the horizontal motion.'),
  number('base','A parcel leaves a horizontal conveyor at 3 m/s. It takes 0.60 s to reach the floor. Calculate its horizontal travel in metres.',3*.6,'m','Horizontal speed remains 3 m/s, giving 1.8 m.','Use the same flight time in both directions.'),
  lab('level','flight','Launch from level ground','Two balls leave at the same speed, one at 30° and one at 60°. At the launch height the lower angle gains horizontal speed and loses flight time in just the right proportion.', 'Compare both landing marks with the landing surface at launch level.'),
  choice('turn','Lower the landing surface while keeping the launch point fixed. Which equal-range assumption has changed?', 'The balls now land below the height from which they were launched',
    [['Gravity becomes weaker for the high arc','Both balls still have the same downward acceleration.','K-ACC-DIR'],['Horizontal velocity decreases with height','There is no horizontal acceleration in this model.']], 'The extra falling time changes the two horizontal distances differently. Complementary angles guarantee equal ranges only at equal launch and landing heights.'),
  lab('ledge','flight','Lower the landing surface','Keep both launch speeds at 12 m/s. The two velocities keep their horizontal components while the balls fall further.', 'Lower the landing surface by 4 m. Compare the new landing marks.'),
  challenge('A ball is carried horizontally and released inside a steadily moving train. Where does it land relative to its release point on the carriage floor?', 'Which horizontal velocity does it inherit at release?', 'Directly below its release point in the carriage frame, ignoring air currents. Both the ball and the floor retain the train’s horizontal velocity.'),
],[
  number('time','A ball rolls horizontally from a 1.25 m ledge. Use g = 10 m/s². Calculate its flight time in seconds.',flightTime({u:3,angle:0,h:1.25},10),'s','1.25 = ½ × 10 × t². Take the positive root, 0.50 s.','Use the vertical fall.'),
  number('range','A horizontal launch has speed 7 m/s. A camera measures 0.40 s from release to landing. Find its range in metres.',7*.4,'m','Range = 7 × 0.40 = 2.8 m.','Horizontal speed stays constant.'),
  explain('shelf','Two balls roll from the same shelf at different horizontal speeds. Explain why they land at the same time if drag is negligible.', 'I identified equal initial vertical velocities, equal heights and equal vertical acceleration.','The balls have the same vertical initial conditions and the same g. Their different horizontal velocities change range but do not enter the vertical fall equation.'),
],{kind:'graph',header:'Horizontal velocity',y:'v',lines:[{id:'A',trip:{u:3,phases:[{dt:2,a:0}]}}],tMax:2,tTick:.5,yMax:4,yTick:1});

export const workout = lesson('motion-workout','Δx = ∫v dt','Use the units, axes and physical conditions to decide which method a new situation needs.',[
  note('brief','Work through six unfamiliar measurements. Choose your own method and include the requested units. Keep paper handy for a sketch. Written answers have a mark point for you to check after writing.'),
],[
  number('inspection','A cable inspector travels 480 m in 80 s, waits 40 s, then travels 120 m in 30 s. Find the mean speed over the full inspection in m/s.',rate(600,150),'m/s','Use the whole 600 m and all 150 s, including the stop.','Include time spent at rest.'),
  {...number('encoder','An encoder records the velocity below. Determine the displacement in the first 4 s in metres.',position(4,{s0:0,u:2,a:1}),'m','The trapezium has parallel sides 2 and 6 m/s, separated by 4 s. Its area is 16 m.','Read the axes.'),fig:graph('v','Encoder recording',2,1,4,8,2)},
  number('sled','A test sled reaches 14 m/s from rest over 49 m. Its acceleration is constant. Determine the acceleration in m/s².',14**2/(2*49),'m/s²','Time is absent. v² − u² = 2aΔx gives 2 m/s².','Choose a constant-acceleration equation.'),
  number('beacon','A beacon is 20 m from the origin at 30° west of north. East is positive. Give its eastward component in metres.',-components(20,30).across,'m','The east component is negative. Its magnitude is 20 sin 30° = 10 m.','Draw the marked angle.'),
  number('drop-data','A drop rig gives (t², h) readings (0.05 s², 0.246 m) and (0.25 s², 1.226 m). Estimate g in m/s² from the gradient.',gFromGradient(gradient(.05,.246,.25,1.226)),'m/s²','Δh/Δ(t²) = 0.980/0.20 = 4.9 m/s². For release from rest this is half of g.','Inspect the horizontal quantity.'),
  explain('film','A ball rolls from a moving trolley. Its path looks vertical in one camera and curved in another. Explain how both films can be correct if the trolley moves steadily.', 'I identified the two observer velocities and explained that both cameras still see the same vertical acceleration.','A camera moving with the ball’s horizontal velocity sees no horizontal displacement. A stationary camera sees horizontal motion during free fall, producing a curved path.'),
],graph('v','Encoder recording',2,1,4,8,2));
