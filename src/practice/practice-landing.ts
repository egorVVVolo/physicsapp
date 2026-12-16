import { eligibleLessons, type MixState } from './mixed-review.ts';

export function hasMixedReview(finished: ReadonlySet<string>) {
  return eligibleLessons(finished).length >= 2;
}

type Landing = {
  finished: ReadonlySet<string>;
  stored: MixState | null;
  activeFresh: boolean;
  hasFresh: boolean;
  freshHub?: boolean;
};

/** Read-only precedence after both stores have settled. The Mix store validates its own packet. */
export function practiceLanding({ finished, stored, activeFresh, hasFresh, freshHub = false }: Landing) {
  const eligible = eligibleLessons(finished);
  const mixCount = eligible.length;
  const showMix = mixCount >= 2;
  const mix = showMix && stored?.lessonIds.every(id => eligible.includes(id)) ? stored : null;
  const resumeMix = mix !== null && mix.stage !== 'complete' && (mix.answers.length > 0 || mix.draft !== null);
  const primary = activeFresh ? 'fresh'
    : resumeMix && (!freshHub || !hasFresh) ? 'mixed'
    : hasFresh ? 'fresh'
    : showMix ? 'mixed' : 'learn';
  return { primary, mixCount, mix, resumeMix } as const;
}
