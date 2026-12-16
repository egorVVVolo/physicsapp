import type { ExploreScreen } from '../../content/types.ts';

type Endpoints = Readonly<{ stop: number; rebound: number }>;
type Observations = Readonly<{ stop: boolean; rebound: boolean }>;

/** The wall ledger at these authored settings gives two distinct final readings. */
export function reboundEndpointTarget(lessonId: string, { id, fig, slider }: ExploreScreen): Endpoints | undefined {
  if (lessonId !== 'momentum' || id !== 'bounce' || fig.kind !== 'wall' ||
      fig.ledger !== 'shown' || fig.trolleys.length !== 1 || fig.trolleys[0] !== 'A' ||
      slider.min !== 0 || slider.max !== fig.u || !Number.isFinite(fig.u) || fig.u <= 0) return;
  return { stop: slider.min, rebound: slider.max };
}

// Rendering the initial 0 is not a learner action and does not populate this record.
export const noReboundObservations: Observations = { stop: false, rebound: false };

export function observeRebound(seen: Observations, endpoints: Endpoints, setting: number): Observations {
  if (setting === endpoints.stop && !seen.stop) return { ...seen, stop: true };
  if (setting === endpoints.rebound && !seen.rebound) return { ...seen, rebound: true };
  return seen;
}

export function bothReboundsObserved(seen: Observations): boolean {
  return seen.stop && seen.rebound;
}
