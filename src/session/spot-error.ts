import { STORY_TRIES, type Outcome, type Phase } from './logic.ts';

type SpotErrorLine = { id: string; wrong?: boolean };

export function resumeSpotError(
  lines: readonly SpotErrorLine[], savedMisses: readonly string[] | undefined, outcome: Outcome | undefined, phase: Phase,
): { missed: string[]; selected: string | null; status: 'answering' | 'right' | 'revealed' } {
  const validMisses = new Set(lines.filter(line => !line.wrong).map(line => line.id));
  const missed = savedMisses?.filter(id => validMisses.has(id)) ?? [];
  if (outcome === 'independent' || outcome === 'assisted') {
    return { missed, selected: lines.find(line => line.wrong)?.id ?? null, status: 'right' };
  }
  if (outcome === 'revealed' || missed.length >= (phase === 'check' ? 1 : STORY_TRIES)) {
    return { missed, selected: missed.at(-1) ?? null, status: 'revealed' };
  }
  // The learner already saw the hint; preserve the spent attempt and let them try the other lines.
  return { missed, selected: null, status: 'answering' };
}
