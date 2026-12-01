import { cycleRide, rate, outAndBack, travelTime, gradient, chase, trolley } from '../../physics/motion-lab.ts';
import { choice, challenge, explain, graph, lab, lesson, note, number } from './author.ts';

const timed = cycleRide(false), split = cycleRide(true);
export const average = lesson('average-speed', 'v̄ = distance ÷ time', 'A steady rider at your average speed covers the same distance in the same elapsed time.', [
  lab('ride', 'cycle', 'One ride, two riders', 'The cyclist changes speed. The faded rider keeps a speed you choose. Give them the same starting point and the same finish line.', 'Adjust the faded rider and play the ride. Try to make both front wheels finish together.'),
  lab('worked', 'cycle', 'Six seconds on the clock', 'Three seconds at 2 m/s covers 6 m. Three more at 6 m/s adds 18 m. A steady rider covering the same 24 m in 6 s travels at 4 m/s. That is the average speed.', 'Set the twin to 4 m/s and replay. Watch where the orange section ends.'),
  lab('base', 'cyclePractice', 'Find the steady twin', 'A new run covers 30 m. The rider spends three seconds at each speed, first 2 m/s and then 8 m/s.', 'Tune the twin until both wheels finish together.'),
  number('record', 'A film trolley covers 35 m in 7 s. Give its average speed in m/s.', rate(35,7), 'm/s', 'A steady trolley covering 5 m each second travels 35 m in 7 s.', 'Divide the whole distance by the elapsed time.'),
  choice('turn', 'Keep the 24 m road and the 2 and 6 m/s speeds. Now change speed halfway along the road. Who finishes first?', 'The steady 4 m/s twin',
    [['Both finish together','Which speed now occupies more seconds?', 'K-SPEED-VEL'],['The changing rider','Time the first 12 m at the lower speed.']], 'The changing rider spends longer at the slow speed. The steady twin finishes in 6 s.'),
  lab('switch', 'cycleSwitch', 'What did “half” measure?', 'Switch between equal times and equal distances. The track and both riding speeds stay fixed. Only the point where the rider changes pace moves.', 'Compare the two time ribbons. Replay either ride.'),
  number('split-time', 'A rider covers 12 m at 2 m/s and 12 m at 6 m/s. What is the average speed in m/s?', split.mean, 'm/s', 'The legs take 6 s and 2 s. The full 24 m takes 8 s, giving 3 m/s.', 'Calculate the time of each leg before combining them.'),
  challenge('A bike must average 4 m/s over two equal lengths. The first is ridden at 2 m/s. What return speed would work?', 'Imagine each length is 12 m. How much time may the entire ride take?', 'The 24 m trip allows 6 s. The first 12 m already takes all 6 s. No finite return speed can meet the target.'),
], [
  choice('courier-method','A courier covers 600 m in 120 s, waits 60 s and covers another 300 m in 60 s. Which calculation measures the whole order?', '900 ÷ (120 + 60 + 60)',
    [['900 ÷ (120 + 60)','Which interval would that omit?'],['(600 ÷ 120 + 300 ÷ 60) ÷ 2','Where does waiting enter that average?']], 'The order runs from departure to delivery, including the wait.'),
  number('courier-value', 'A courier travels 900 m. The order takes 240 s including waiting. Calculate the average speed in m/s.', rate(900,240), 'm/s', '900 m ÷ 240 s = 3.75 m/s.', 'Use the elapsed time.'),
  explain('courier-display','The courier’s app pauses during a wait and shows 5 m/s. Explain why this exceeds the whole-order average.', 'My answer says that pausing removes time while the measured distance stays the same.', 'Both methods count 900 m. The app divides by 180 moving seconds; the order lasted 240 seconds. The smaller denominator gives a larger speed.'),
], graph('s','The steady twin',timed.mean,0,timed.total,timed.length,6));

export const direction = lesson('distance-direction','v̄ = Δx / Δt','Distance adds every leg. Displacement points from the starting position to the ending position.',[
  lab('route','route','Two records of one walk','A counter records every metre. A second instrument draws one arrow from the start to your present position. Choose east as positive.', 'Move the walker out and back. Watch the counter and the arrow.'),
  note('names','Distance and speed are scalars. Displacement and velocity are vectors. In one dimension a sign tells us their direction. A bold symbol or an arrow above a letter denotes a vector.'),
  number('base','A runner goes 18 m east and 7 m west. Give the displacement in metres with east positive.',18-7,'m','The final position is 11 m east of the start.','Subtract the westward leg.'),
  choice('turn','A walker leaves a gate and returns to it. Which pair of averages is possible?', 'Positive average speed and zero average velocity',
    [['Both zero','The counter continued to run.', 'K-DIST-DISP'],['Both positive','Where does the displacement arrow end?']], 'Distance is positive. Displacement is zero because the endpoints coincide.'),
  lab('return','route','A vanishing arrow','At the turning point the displacement is largest. On the way home distance increases as displacement shrinks.', 'Scrub to 10 s and compare both records.'),
  challenge('Could the size of average velocity ever exceed average speed for the same trip?', 'Compare the direct line between the endpoints with the route taken.', 'No. The straight-line distance between endpoints cannot exceed the route length. Both averages use the same time.'),
],[
  number('loop','A surveyor walks 12 m east and 12 m west in 10 s. Calculate average speed in m/s.',rate(outAndBack(10).distance,10),'m/s','24 m of walking in 10 s gives 2.4 m/s.','Add the lengths.'),
  number('west','A shuttle travels 15 m west in 5 s. East is positive. Give its average velocity in m/s.',rate(-15,5),'m/s','A negative displacement over a positive time gives −3 m/s.','Use the signed displacement.'),
  explain('reverse','You reverse the positive axis. Explain what happens to the measured distance and the displacement component.', 'I kept the distance unchanged and reversed the sign of the displacement component.','Changing an axis changes the coordinate description. It cannot change the path length or which way the object actually went.'),
],{kind:'track',runners:[{id:'A',trip:{u:2,phases:[{dt:6,a:0}]}}],tEnd:6,plus:'east',at:'end',disp:'shown',numbers:true});

export const positionGraph = lesson('position-graph','v = Δx / Δt','The slope of a position graph gives velocity. A tangent measures it at one instant.',[
  lab('trace','position','Leave a trace','Move a trolley through its run. Each instant leaves a dot at its time and position. Read time across and position up.', 'Drag the time control to draw the trace.'),
  lab('tangent','slope','Zoom in on an instant','A chord connects two moments and gives average velocity. A tangent follows the direction of the curve at one point. Its slope gives instantaneous velocity.', 'Move the point and compare the tangent with the fixed chord.'),
  number('base','A lift moves from position 8 m to position 2 m between 1 s and 4 s. Find its average velocity in m/s.',gradient(1,8,4,2),'m/s','The rise is −6 m over 3 s. The slope is −2 m/s.','Use changes on both axes.'),
  choice('turn','Two position–time traces meet. One climbs steeply and the other slopes down. What must be true?', 'The bodies share a position at that instant',
    [['Their velocities are equal','Look at the slopes at the intersection.','K-SPEED-VEL'],['They stay together after crossing','Follow the two lines past that instant.']], 'Equal height on an x–t graph means equal position. The slopes here have opposite signs.'),
  lab('two-traces','crossing','Meet for one instant','Both trolleys pass the same marker when their position traces intersect. The curves continue with different slopes, so the trolleys immediately separate.', 'Stop at 2 s and read both positions. Step forward to see which way each trolley moves.'),
  note('same-place','Draw a horizontal line at a fixed position. Two intersections with one curved trace mean the same body visited that place twice.'),
  challenge('A position graph has no numbered scales. Can you tell which of two bodies moves faster at their crossing?', 'Both traces use the same axes. Compare the sizes of their slopes.', 'Yes, if one tangent is visibly steeper in magnitude. The missing scales prevent a numerical speed but cancel in a comparison.'),
],[
  {...number('read-slope','Read the mean velocity from 0 to 4 s on this position graph. Give the answer in m/s.',rate(trolley(4).x,4),'m/s','The rise is 16 m in 4 s. The mean is 4 m/s.','Read the endpoints.'), fig:graph('s','Trolley position',0,2,4,16,4)},
  number('tangent-data','A tangent on an x–t graph goes through (2 s, 5 m) and (5 s, 20 m). Find the instantaneous velocity in m/s.',gradient(2,5,5,20),'m/s','The tangent rises 15 m in 3 s, giving 5 m/s.','Use two points on the tangent.'),
  explain('flat','A position trace is horizontal for two seconds at x = 7 m. Describe the motion.', 'I said the body stays at 7 m and has zero velocity during the interval.','Its position is unchanged over a non-zero time, so the slope and velocity are zero.'),
],graph('s','Trolley position',0,2,4,16,4));

export const velocityGraph = lesson('velocity-graph','Δx = area under v–t','The height gives velocity, the slope gives acceleration, and signed area gives displacement.',[
  lab('area','velocity','Build a journey from strips','A strip of width one second and height 3 m/s represents 3 m of displacement. When the strip lies below zero its displacement is negative.', 'Move through the journey and watch the signed area accumulate.'),
  note('acceleration','Acceleration is change of velocity per second. It is the slope of a v–t trace. On an a–t graph the signed area gives the change in velocity. A varying slope means the acceleration changes.'),
  number('base','A cart moves at +3 m/s for 4 s, then −2 m/s for 3 s. Find the displacement in metres.',3*4-2*3,'m','The two signed areas are +12 m and −6 m.','Keep the sign when adding the areas.'),
  choice('turn','A and B start together. A travels steadily at 6 m/s. B accelerates from rest at 2 m/s². When their velocities first match, what happens to the gap?', 'It reaches its maximum',
    [['It becomes zero','Compare the distances accumulated before that instant.','K-DIST-DISP'],['It starts growing faster','Which body was gaining, and which gains next?']], 'A was pulling away. After their speeds match B gains. Their equal speeds mark the largest separation.'),
  lab('gap','chase','Equal speeds, different places','Use the time cursor to compare the separation and the two velocities. The catch occurs when the areas under the velocity traces match.', 'Find the largest gap, then run on until the positions match.'),
  challenge('A v–t curve bends upwards and becomes steeper. How could you estimate the changing acceleration?', 'Draw a short tangent at each time of interest.', 'Take the slope of each tangent. A steeper positive slope corresponds to larger positive acceleration; a single chord gives only the average.'),
],[
  number('gap-value','A travels at 6 m/s while B starts beside it from rest at 2 m/s². Calculate their separation after 3 s in metres.',chase(3).leader-chase(3).follower,'m','A covers 18 m and B covers 9 m. The gap is 9 m.','Compare the areas of the rectangle and triangle.'),
  {...number('a-area','The acceleration graph shows a constant value for 4 s. Calculate the change in velocity in m/s.',2*4,'m/s','The area is 2 m/s² × 4 s = 8 m/s.','Read the height and width.'),fig:graph('a','Accelerometer trace',0,2,4,4,1)},
  explain('negative-area','A v–t trace crosses below zero. Explain how to find the total distance travelled.', 'I add the magnitudes of areas on both sides of the time axis.','Separate the intervals at zero velocity. Each area gives a signed displacement. Add their absolute sizes for distance.'),
],graph('v','Accelerating follower',0,2,6,12,3));
