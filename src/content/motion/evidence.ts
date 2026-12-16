/** Authored observations, never a grading or progression key. */
export type MotionEvidenceId = 'drop-frames' | 'beacon-bearing' | 'carriage-strobe' | 'station-frames' | 'inspection-clock' | 'survey-turn'
  | 'westbound-gates' | 'drop-fit-points' | 'runway-side-view' | 'curved-brake-evidence';

/** Event times from the inspection log. The label and drawn duration share these boundaries. */
export const inspectionClock = [
  { phase: 'Moving', from: 0, to: 4 },
  { phase: 'Stopped', from: 4, to: 7 },
  { phase: 'Moving', from: 7, to: 10 },
] as const;
