import type { LessonRef } from '../types.ts';

export const outline = [
  ['average-speed', 'Average speed', [], 'Find the average speed of a trip with changing speeds and stops.', 'cycle'],
  ['distance-direction', 'Distance, displacement and direction', [4], 'Track how far you travel and where you finish.', 'vectors-signs'],
  ['position-graph', 'Reading a position graph', [2, 3], 'Trace a journey and measure the slope at an instant.', 'position'],
  ['velocity-graph', 'What a velocity graph tells you', [2, 3], 'Recover a journey from slopes and signed areas.', 'motion-graphs'],
  ['another-seat', 'Motion from another seat', [], 'Switch between a train window and the platform.', 'train'],
  ['constant-acceleration', 'Constant acceleration', [1, 2, 3], 'Build the motion equations from a velocity graph.', 'suvat'],
  ['measuring-g', 'Free fall and measuring g', [1, 11], 'Track a rising ball and measure gravity in a drop lab.', 'up-stop-down'],
  ['adding-vectors', 'Adding and resolving vectors', [4, 5, 6], 'Lay out a route and recover the legs of a vector.', 'resolving'],
  ['one-clock', 'Two motions, one clock', [7], 'Change a landing height and compare the two flights.', 'projectiles'],
  ['motion-workout', 'Motion workout', [1, 2, 3, 4, 5, 6, 7, 11], 'Choose your own method in an unseen mixed set.', 'workout'],
] as const;
export type MotionId = typeof outline[number][0];
export const motionRefs: LessonRef[] = outline.map(([id, title, spec, about]) => ({ id, title, spec: [...spec], about, ready: true }));
