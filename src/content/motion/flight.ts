import { components, sizeAtRightAngles } from '../../physics/vectors.ts';
import { gFromGradient, position } from '../../physics/kinematics.ts';
import { flightTime } from '../../physics/projectile.ts';
import { gradient, rate, triangle } from '../../physics/motion-lab.ts';
import { challenge, choice, explain, graph, lab, lesson, note, number } from './author.ts';

export const vectors = lesson('adding-vectors','R² = x² + y²','Add vectors tip to tail. Resolve a vector by projecting it onto perpendicular axes.',[
  lab('path','map','Join the arrows','A survey drone flies east and then north. Slide the northward leg. The arrow from departure to arrival is the resultant displacement.', 'Move the second waypoint and follow the direct arrow.'),
  note('geometry','Draw each displacement to scale, starting the next arrow at the previous tip. This works at any angle. For perpendicular legs use Pythagoras to find the magnitude.'),
  number('base','A boat goes 6 km east and then 8 km north. Calculate the magnitude of the resultant displacement in km.',sizeAtRightAngles(6,8),'km','The two legs form a right triangle. √(6² + 8²) = 10 km.','Join the starting point to the final point.'),
  lab('project','components','Recover the two legs','A vector at angle θ above east has east component R cos θ and north component R sin θ. The component next to the marked angle uses cosine.', 'Rotate the vector. Switch the reference axis and inspect the angle arc.'),
  choice('turn','A 10 m displacement is 30° east of north. Which expression gives its east component?', '10 sin 30°',
    [['10 cos 30°','The marked angle touches the north axis.','X-TRIG'],['10 ÷ sin 30°','A component cannot be longer than the original arrow.']], 'The east component is opposite the angle measured from north. It is 5 m.'),
  note('relabel','Keep the same arrow and re-label its angle from east instead. The complementary angle is 60°. The same east component is 10 cos 60°.'),
  challenge('Two displacement arrows have lengths 5 m and 3 m. Can their resultant have length 1 m?', 'Try placing the second arrow exactly opposite the first.', 'The shortest possible resultant is 2 m, when they oppose one another. Rotating either arrow away from that alignment increases the magnitude.'),
],[
  number('north-ref','A glider travels 18 km at 30° east of north. Find the eastward displacement in km.',triangle(18,30,true).east,'km','East is opposite the angle. 18 sin 30° = 9 km.','Locate the angle relative to the axis.'),
  number('result','A mapping robot ends 5 m west and 12 m south of its origin. Calculate the magnitude of its displacement in metres.',sizeAtRightAngles(5,12),'m','The signs give direction. The magnitude is √(5² + 12²) = 13 m.','Use perpendicular components.'),
  explain('oblique','Describe how to find the resultant of two displacements at 70° using a scale drawing.', 'I used a consistent scale and direction, placed the arrows tip to tail, and measured the start-to-finish arrow.','Choose a scale, draw the first vector and translate the second to its tip without rotating it. Measure the resultant length and direction from the original tail to the final tip.'),
],{kind:'vectors',header:'Two displacements',grid:2,unit:'m',legs:[{east:6,north:0,label:'East'},{east:0,north:8,label:'North'}],resultant:'shown'});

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
