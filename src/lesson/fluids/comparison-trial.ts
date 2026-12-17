import type { DunkFig, ExploreScreen, TubeFig } from '../../content/types.ts';
import { WARM } from '../../content/viscous-drag.ts';
import { dunkNumbers, BANDS, timedDrop } from '../../figures/fluids-layout.ts';
import { glycerolViscosity } from '../../physics/viscosity.ts';

export function fluidComparison(id: string, screen: ExploreScreen) {
  if (id === 'density-upthrust' && screen.id === 'deeper' && screen.fig.kind === 'dunk') {
    const fig = screen.fig;
    return { kind: 'depth' as const, fig, first: fig.h * 100, second: 6 };
  }
  if (id === 'viscosity' && screen.id === 'warm' && screen.fig.kind === 'tube') {
    const fig = screen.fig;
    return { kind: 'warm' as const, fig, first: fig.T, second: WARM.to };
  }
  return undefined;
}

export type FluidComparison = NonNullable<ReturnType<typeof fluidComparison>>;
export const distance = BANDS[1] - BANDS[0];
export const WARM_REPLAY_SPEED = 4;
export const rangeProgress = (part: number) => Math.min(1, Math.max(0, part));
export function depthTrial(fig: DunkFig, depth: number) {
  const { under, reading, U } = dunkNumbers(fig, depth);
  return { overflow: under * 1e6, meter: reading, upthrust: U };
}

/** A playback frame uses the same start/stop times as the model and the reading.
 * Replay can be faster than real time without changing what the timer measures. */
export function warmTrial(fig: TubeFig, T: number, part: number) {
  const eta = glycerolViscosity(T);
  const { start, total } = timedDrop(fig.balls[0], fig.rho, eta);
  const timer = total * rangeProgress(part);
  return { eta, total, timer, at: start + timer, replaySeconds: total / WARM_REPLAY_SPEED };
}
