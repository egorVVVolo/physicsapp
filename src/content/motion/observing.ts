import { rate, outAndBack, travelTime, gradient, trolley } from '../../physics/motion-lab.ts';
import { choice, challenge, explain, graph, lab, lesson, note, number } from './author.ts';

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
