import { sampleShelf, shelfExperiment } from './projectile-lesson.ts';

/** The camera looks across the flight. It is a position marker, not an obstacle. */
export const shelfCamera = {
  mark: 1.60,
  times: [0.30, 0.40, 0.55],
  heights: [0.80, 1.00, 1.80],
} as const;
export type ShutterTime = typeof shelfCamera.times[number];
export type ShutterHeight = typeof shelfCamera.heights[number];

const samePosition = (a: number, b: number) => Math.abs(a - b) < 1e-10;

/** Metres. Keep the signed miss and both vertical readings unrounded until display. */
export function cameraFrame(time: ShutterTime) {
  const { dropped, launched } = sampleShelf(time);
  const offset = launched.x - shelfCamera.mark;
  return {
    time, across: launched.x, offset,
    alignment: samePosition(offset, 0) ? 'on' : offset < 0 ? 'early' : 'late',
    fall: -dropped.y,
    height: shelfExperiment.height + launched.y,
  } as const;
}

// The shutter is timed from horizontal travel, not from the vertical answer.
const atMark = sampleShelf(shelfCamera.mark / shelfExperiment.horizontalSpeed);

export function heightReading(height: ShutterHeight) {
  if (samePosition(height, shelfExperiment.height + atMark.launched.y)) return 'correct';
  if (samePosition(height, -atMark.dropped.y)) return 'fall';
  return 'start';
}
