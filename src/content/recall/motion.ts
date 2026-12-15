import type { MotionId } from '../motion/outline.ts';
import { keepUnitsIn } from '../units.ts';

type Recall = { lead: string; evidence: string };

// Return to a shared experiment, not the learner’s answer or a future check.
// The matching story inputs and calculations are checked in motion.test.ts.
export const motionRecall: Record<string, Recall> = keepUnitsIn<Record<MotionId, Recall>>({
  'average-speed': {
    lead: 'A won by 1 s',
    evidence: 'Over 36 m, A took 8 s (4.5 m/s) and B took 9 s (4 m/s).',
  },
  'distance-direction': {
    lead: '12 m east',
    evidence: 'On the 20 m detour, 4 m north and 4 m south cancel out.',
  },
  'position-graph': {
    lead: 'Two slopes at 4 m',
    evidence: 'The lift passed that height going up at 1 m/s and down at 2 m/s.',
  },
  'velocity-graph': {
    lead: 'Net: 4 m right',
    evidence: 'The puck went 8 m right and 4 m left. It travelled 12 m.',
  },
  'another-seat': {
    lead: 'From the platform',
    evidence: 'On a train going 4 m/s east, a 1 m/s walk west looks like 3 m/s east.',
  },
  'constant-acceleration': {
    lead: '5 m to the buoy',
    evidence: 'The tug slowed steadily from 8 m/s to 2 m/s, covering 15 m in 3 s.',
  },
  'measuring-g': {
    lead: 'At the top: 0 m/s',
    evidence: 'Tossed straight up with no drag, the ball accelerates down at 9.81 m/s².',
  },
  'adding-vectors': {
    lead: 'About 6.1 m away',
    evidence: 'The robot went 4 m east, then 3 m at 60° north of east.',
  },
  'one-clock': {
    lead: 'Both land in 0.60 s',
    evidence: 'Both fall 1.8 m. One moves 2.4 m across at 4 m/s (no drag, g = 10 m/s²).',
  },
  'motion-workout': {
    lead: 'Mean velocity: 0 m/s',
    evidence: 'The skater returned to the start. 12 m in 4 s gives a mean speed of 3 m/s.',
  },
});
