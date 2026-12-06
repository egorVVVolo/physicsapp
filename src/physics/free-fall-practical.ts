import { G, position } from './kinematics.ts';

export const dropHeights = [0.20, 0.50, 0.80, 1.30, 1.80] as const;
export type DropPlotPoint = { readonly timeSquared: number; readonly height: number };
export type DropReading = DropPlotPoint & { readonly time: number };

const fall = { s0: 0, u: 0, a: G };

/** Time from release at rest to the plate, in seconds; height is in metres. */
export function dropDuration(height: number): number {
  'worklet';
  return Math.sqrt(2 * height / G);
}

/** Physical playback follows the unrounded flight and clamps at impact. Downward is positive. */
export function dropSample(height: number, elapsed: number) {
  'worklet';
  const duration = dropDuration(height);
  const landed = elapsed >= duration;
  const time = Math.max(0, Math.min(elapsed, duration));
  return { time, distance: landed ? height : position(time, fall), landed };
}

/**
 * The deterministic timer rounds to 1 ms. Squaring the recorded, not true, time
 * reproduces the table; repeats at a fixed height yield the same rounded number.
 * A positive timer offset makes every t² too large at the same height, lowering
 * each 2h/t² and, for the practical's +20 ms example, lowering the fitted value too.
 */
export function measureDrop(height: number, timeOffset = 0): DropReading {
  const time = Math.round(Math.max(0, dropDuration(height) + timeOffset) * 1000) / 1000;
  const timeSquared = Math.round(time ** 2 * 1e4) / 1e4;
  return { height, time, timeSquared };
}

export const dropReadings = dropHeights.map(height => measureDrop(height));

/** Least-squares fit for height = gradient × t². Enforce the zero-height, zero-time intercept. */
export function fitThroughOrigin(points: readonly DropPlotPoint[]): number {
  let cross = 0;
  let square = 0;
  for (const point of points) {
    cross += point.timeSquared * point.height;
    square += point.timeSquared ** 2;
  }
  if (square === 0) throw new RangeError('Fit needs a point away from the origin');
  return cross / square;
}

const maxLineTimeSquared = 0.36;

/** Pick two points within this group's recorded range, then use their displayed coordinates to mark the slope. */
export function dropLineFor(points: readonly DropPlotPoint[]) {
  const maxRecordedTimeSquared = points.reduce((largest, point) => Math.max(largest, point.timeSquared), 0);
  const ceiling = Math.min(maxLineTimeSquared, maxRecordedTimeSquared);
  const nearestHundredth = Math.round(ceiling * 100);
  const lineFarTimeSquared = (nearestHundredth / 100 <= ceiling ? nearestHundredth : nearestHundredth - 1) / 100;
  if (lineFarTimeSquared <= 0) throw new RangeError('Fit needs a recorded t² of at least 0.01 s²');

  const endHeight = Math.round(fitThroughOrigin(points) * lineFarTimeSquared * 100) / 100;
  const readings = [
    { height: 0, timeSquared: 0 },
    { height: endHeight, timeSquared: lineFarTimeSquared },
  ] as const satisfies readonly DropPlotPoint[];
  const [start, end] = readings;
  const gradient = (end.height - start.height) / (end.timeSquared - start.timeSquared);
  return { readings, gradient, estimate: 2 * gradient };
}

export const dropGradientTolerance = 0.10;
export const dropEstimateTolerance = 2 * dropGradientTolerance;

export function matchesDropGradient(value: number, gradient: number): boolean {
  return Math.abs(value - gradient) <= dropGradientTolerance + 1e-12;
}

export function matchesDropEstimate(value: number, estimate: number): boolean {
  return Math.abs(value - estimate) <= dropEstimateTolerance + 1e-12;
}
