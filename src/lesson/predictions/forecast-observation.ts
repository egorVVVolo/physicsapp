import type { LiftFig, Option, PredictScreen, TankFig } from '../../content/types.ts';
import { RHO_WATER } from '../../physics/fluids.ts';

export type ForecastObservation = { kind: 'density'; fig: TankFig } | { kind: 'lift'; fig: LiftFig };
const positive = (n: number) => Number.isFinite(n) && n > 0;

/** Exact authored, unrevealed experiments only; a similar figure is not an opt-in. */
export function forecastObservation(lessonId: string, screen: Pick<PredictScreen, 'id' | 'fig'>): ForecastObservation | undefined {
  if (screen.id !== 'hook') return;
  const fig = screen.fig;
  if (lessonId === 'density-upthrust' && fig?.kind === 'tank' && fig.at === 'boat' &&
    !fig.drop && !fig.pushed && !fig.levels && !fig.compare &&
    [fig.boat, fig.area, fig.water, fig.block.m, fig.block.rho].every(positive) && fig.block.rho > RHO_WATER) {
    return { kind: 'density', fig };
  }
  if (lessonId === 'normal-reaction' && fig?.kind === 'lift' && fig.motion?.u === 0 &&
    positive(fig.a) && positive(fig.m) && !fig.reading && !fig.values && !fig.candidates &&
    fig.comparisonSpeed === undefined && fig.forces.length === 0) {
    return { kind: 'lift', fig };
  }
}

/** A remembered but removed choice is not a committed forecast. “I’m not sure” is. */
export type Forecast = Readonly<Pick<Option, 'id' | 'label'>>;
export function forecastChoice(options: readonly Option[], optionId: string | null): Forecast | undefined {
  const option = options.find(option => option.id === optionId);
  return option && { id: option.id, label: option.label };
}
