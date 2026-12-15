import { complementaryFlights, sampleComplementary, type LandingDepth } from '../../physics/projectile-lesson.ts';

export const anglePlot = {
  width: 300,
  height: 190,
  origin: 38,
  ground: 159,
  scale: 13, // diagram units per metre, the same on both axes and both surfaces
} as const;

export const replayMsPerSecond = 1450; // slow enough to see the two distinct touchdowns
export type AngleStage = 0 | 1 | 2;

export function plotAngleX(metres: number) {
  'worklet';
  return anglePlot.origin + anglePlot.scale * metres;
}

export function plotAngleY(height: number, depth: LandingDepth) {
  'worklet';
  return anglePlot.ground - anglePlot.scale * (height + depth);
}

export function angleStageTime(depth: LandingDepth, stage: AngleStage) {
  const { shallow, steep } = complementaryFlights(depth);
  return stage === 0 ? 0 : stage === 1 ? shallow.landingTime : steep.landingTime;
}

/** One clock travels the same distance per second at either landing height. */
export function plotAngleClock(time: number) {
  'worklet';
  return 79 + 78 * time;
}

/** A replay observes the same clamped flight as the still diagrams. No new physics. */
export function angleReplayFrame(time: number, depth: LandingDepth) {
  'worklet';
  const { shallow, steep } = sampleComplementary(time, depth);
  return {
    shallow: { cx: plotAngleX(shallow.x), cy: plotAngleY(shallow.y, depth), landed: shallow.landed },
    steep: { cx: plotAngleX(steep.x), cy: plotAngleY(steep.y, depth), landed: steep.landed },
    clockX: plotAngleClock(steep.time),
  };
}
