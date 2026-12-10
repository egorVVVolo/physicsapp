import type { MotionId } from '../content/motion/outline.ts';
import type { Outcome } from '../session/logic.ts';

type RetryCard = { card: MotionId; label: string };

// A card is offered only where its actual formula or reverse-side explanation helps.
// Key on the checked question: e.g. the Workout notebook card is not a projectile refresher.
const principles: ReadonlyArray<RetryCard & { questions: readonly string[] }> = [
  { card: 'average-speed', label: 'Review average speed', questions: [
    'average-speed/build-the-method', 'average-speed/turn', 'average-speed/recall-scale-trip',
    'average-speed/photo-speed-si', 'average-speed/inspection-window', 'motion-workout/inspection',
  ] },
  { card: 'distance-direction', label: 'Review distance and displacement', questions: [
    'distance-direction/turn', 'distance-direction/recall-crossing', 'distance-direction/yard-distance', 'distance-direction/yard-velocity',
  ] },
  { card: 'position-graph', label: 'Review position graph slopes', questions: [
    'position-graph/same-height-log', 'position-graph/stop-at-seven', 'position-graph/turn-or-cross',
  ] },
  { card: 'velocity-graph', label: 'Review velocity graphs', questions: [
    'velocity-graph/area-reasoning', 'velocity-graph/hoist-velocity-trace', 'velocity-graph/carriage-acceleration', 'motion-workout/encoder',
    'constant-acceleration/scan-displacement',
  ] },
  { card: 'another-seat', label: 'Review relative velocity', questions: [
    'another-seat/base', 'another-seat/camera-speed', 'another-seat/overtake',
  ] },
  { card: 'constant-acceleration', label: 'Review the no-time equation', questions: [
    'constant-acceleration/without-time', 'constant-acceleration/gate', 'constant-acceleration/westbound-gate', 'motion-workout/sled',
  ] },
  { card: 'measuring-g', label: 'Review the drop graph', questions: [
    'measuring-g/fit', 'motion-workout/drop-data', 'motion-workout/cp1-raw-g',
  ] },
  { card: 'adding-vectors', label: 'Review vector components', questions: [
    'adding-vectors/base', 'adding-vectors/north-ref', 'adding-vectors/result', 'motion-workout/beacon',
  ] },
  { card: 'one-clock', label: 'Review projectile motion', questions: [
    'one-clock/base', 'one-clock/time', 'one-clock/range', 'motion-workout/runway-clearance',
  ] },
];

export function retryCardFor(key: string, outcome: Outcome | undefined, earned: ReadonlySet<string>): RetryCard | undefined {
  if (outcome !== 'revealed' && outcome !== 'assisted') return;
  const entry = principles.find(group => group.questions.includes(key));
  if (entry && earned.has(entry.card)) return { card: entry.card, label: entry.label };
}
