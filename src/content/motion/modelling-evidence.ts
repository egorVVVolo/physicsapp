// Inputs printed on the question paper. Keep computed velocities, slopes and
// accelerations out of both the artwork's labels and its spoken equivalent.
export const westboundRun = {
  entryVelocity: -10, acceleration: 2, displacement: -11,
} as const;

export const dropFitPoints = [
  { id: 'A', timeSquared: .04, height: .196 },
  { id: 'B', timeSquared: .16, height: .784 },
] as const;

// Individual simulated readings. A and B above are interpolated points on the
// least-squares line through all five, not places where a drop was recorded.
export const dropFitReadings = [
  { timeSquared: .02, height: .120 },
  { timeSquared: .06, height: .250 },
  { timeSquared: .10, height: .490 },
  { timeSquared: .14, height: .730 },
  { timeSquared: .18, height: .860 },
] as const;
