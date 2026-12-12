// "Build the solution": the equation is split into text and boxes, the learner fills the boxes with chips,
// Check compares each box with its right chip. The app does the arithmetic (the result comes from src/physics).
// Pure functions, no React.
import type { BuildScreen } from '../content/types.ts';
import type { Outcome } from './logic.ts';
import { alternateMomentumBoxes, matchingMomentumBuild } from './momentum-build-orders.ts';

export type Piece = { text: string } | { box: string };

/** "W = {F} × {s}" → [{ text: 'W = ' }, { box: 'F' }, { text: ' × ' }, { box: 's' }]. */
export function parseEquation(eq: string): Piece[] {
  const pieces: Piece[] = [];
  const re = /\{([^{}]+)\}/g;
  let at = 0;
  for (let m = re.exec(eq); m; m = re.exec(eq)) {
    if (m.index > at) pieces.push({ text: eq.slice(at, m.index) });
    pieces.push({ box: m[1] });
    at = m.index + m[0].length;
  }
  if (at < eq.length) pieces.push({ text: eq.slice(at) });
  return pieces;
}

/** The box names of an equation, in order. */
export function boxesOf(eq: string): string[] {
  return parseEquation(eq).flatMap((p) => ('box' in p ? [p.box] : []));
}

/** Box name → the chip placed in it (null: empty). */
export type Filled = Record<string, string | null>;

export function emptyFilled(screen: BuildScreen): Filled {
  return Object.fromEntries(boxesOf(screen.equation).map((b) => [b, null]));
}

/**
 * Places a chip. Into `box` if given, otherwise into the first empty box. A chip already placed elsewhere moves.
 * Returns the same object when there is nowhere to put it.
 */
export function fillBox(filled: Filled, chipId: string, box?: string | null): Filled {
  const target = box ?? Object.keys(filled).find((b) => filled[b] === null);
  if (target === undefined || !(target in filled)) return filled;
  const next: Filled = {};
  for (const [b, c] of Object.entries(filled)) next[b] = c === chipId ? null : c;
  next[target] = chipId;
  return next;
}

/** Takes the chip out of a box. */
export function emptyBox(filled: Filled, box: string): Filled {
  return { ...filled, [box]: null };
}

export const allFilled = (filled: Filled): boolean => Object.values(filled).every((c) => c !== null);

/** Every box holds its right chip? `wrongBoxes`: the boxes that do not, in equation order. */
export function checkBuild(screen: BuildScreen, filled: Filled, buildKey?: string): { ok: boolean; wrongBoxes: string[] } {
  const target = matchingMomentumBuild(buildKey, screen, filled);
  const wrongBoxes = boxesOf(screen.equation).filter((b) => filled[b] !== target.boxes[b]);
  return { ok: wrongBoxes.length === 0, wrongBoxes };
}

/** The hint of the first wrong chip in the equation (or null when there is none). */
export function firstHint(screen: BuildScreen, filled: Filled, buildKey?: string): string | null {
  for (const b of checkBuild(screen, filled, buildKey).wrongBoxes) {
    const chip = screen.chips.find((c) => c.id === filled[b]);
    if (chip?.hint) return chip.hint;
  }
  return null;
}

/** Every box with its right chip: the solution shown after the last allowed miss. */
export function solvedFilled(screen: BuildScreen): Filled {
  return Object.fromEntries(boxesOf(screen.equation).map((b) => [b, screen.boxes[b]]));
}

export type BuildDraft = {
  equation: 'choosing' | 'retry' | 'reveal' | 'confirmed' | 'shown';
  equationMisses: string[];
  boxMisses: number;
  filled: Filled;
  status: 'answering' | 'retry' | 'right' | 'revealed';
};

const draftPrefix = 'build:v1:';
export const isBuildDraft = (value: string): boolean => typeof value === 'string' && value.startsWith(draftPrefix);
// The scoped marker distinguishes new equivalent-order checks from historical canonical-only verdicts.
export const writeBuildDraft = (draft: BuildDraft, termOrder?: string): string =>
  draftPrefix + JSON.stringify(termOrder ? { ...draft, termOrder } : draft);

function readBuildDraft(screen: BuildScreen, tries: number, saved: string | undefined, wrongEquations: Set<string>, buildKey?: string): BuildDraft | null {
  if (!saved || !isBuildDraft(saved)) return null;
  try {
    const { termOrder, ...draft } = JSON.parse(saved.slice(draftPrefix.length)) as BuildDraft & { termOrder?: unknown };
    if (termOrder !== undefined && (termOrder !== buildKey || !alternateMomentumBoxes(buildKey, screen))) return null;
    if (!draft || !['choosing', 'retry', 'reveal', 'confirmed', 'shown'].includes(draft.equation)
      || !Array.isArray(draft.equationMisses) || !draft.equationMisses.every(id => wrongEquations.has(id))
      || new Set(draft.equationMisses).size !== draft.equationMisses.length || draft.equationMisses.length > tries
      || !Number.isInteger(draft.boxMisses) || draft.boxMisses < 0 || draft.boxMisses > tries
      || !['answering', 'retry', 'right', 'revealed'].includes(draft.status)
      || !draft.filled || typeof draft.filled !== 'object' || Array.isArray(draft.filled)) return null;
    const boxIds = boxesOf(screen.equation);
    const chipIds = new Set(screen.chips.map(c => c.id));
    const chips = Object.values(draft.filled).filter(x => x !== null);
    if (Object.keys(draft.filled).length !== boxIds.length || !boxIds.every(id => Object.hasOwn(draft.filled, id))
      || !chips.every(id => chipIds.has(id)) || new Set(chips).size !== chips.length) return null;
    const filling = draft.equation === 'confirmed' || draft.equation === 'shown';
    const exhaustedEquation = draft.equation === 'reveal' || draft.equation === 'shown';
    if ((!screen.choose && draft.equation !== 'confirmed')
      || exhaustedEquation !== (draft.equationMisses.length === tries)
      || (draft.equation === 'retry' && !draft.equationMisses.length)
      || (!filling && (draft.status !== 'answering' || draft.boxMisses !== 0 || chips.length !== 0))) return null;
    const checked = draft.status !== 'answering';
    if ((checked && (!allFilled(draft.filled) || checkBuild(screen, draft.filled, termOrder ? buildKey : undefined).ok !== (draft.status === 'right')))
      || ((draft.status === 'revealed') !== (draft.boxMisses === tries))
      || (draft.status === 'retry' && !draft.boxMisses)) return null;
    // A once-rejected complete swap on a live retry can be confirmed, with its miss still counted.
    // Settled reveals/marks stay locked, never upgraded just by opening the lesson.
    if (!termOrder && draft.status === 'retry' && checkBuild(screen, draft.filled, buildKey).ok)
      return { ...draft, status: 'answering' };
    return draft;
  } catch {
    return null;
  }
}

/** Restore checked steps and the current box placements. Old saves only logged individual wrong IDs. */
export function restoreBuild(screen: BuildScreen, tries: number, saved?: string, historicalMisses: readonly string[] = [], outcome?: Outcome, buildKey?: string): BuildDraft {
  const wrongEquations = new Set(screen.choose?.options.filter(o => !o.correct).map(o => o.id));
  const draft = readBuildDraft(screen, tries, saved, wrongEquations, buildKey);
  if (draft) return draft;
  const blank: BuildDraft = {
    equation: screen.choose ? 'choosing' : 'confirmed', equationMisses: [], boxMisses: 0,
    filled: emptyFilled(screen), status: 'answering',
  };
  // When the old log can be explained entirely by wrong equations, and has
  // already recorded a reveal, we cannot prove the boxes were checked. Replay
  // the equation reveal rather than handing out the numerical answer for free.
  const possibleEquationMisses = [...new Set(historicalMisses)].filter(id => wrongEquations.has(id));
  const equationsOnly = possibleEquationMisses.length > 0 && historicalMisses.every(id => wrongEquations.has(id));
  if (outcome === 'revealed' && equationsOnly && possibleEquationMisses.length >= tries) {
    return { ...blank, equation: 'reveal', equationMisses: possibleEquationMisses.slice(0, tries) };
  }
  if (outcome) return { ...blank, equation: 'confirmed', filled: solvedFilled(screen), status: outcome === 'revealed' ? 'revealed' : 'right' };
  if (!historicalMisses.length) return blank;
  if (equationsOnly && possibleEquationMisses.length < tries) return { ...blank, equation: 'retry', equationMisses: possibleEquationMisses };
  // Multiple wrong chips may come from just one Check, and option/chip IDs
  // may overlap. Only count one proven chip Check; do not infer a reveal.
  const chipIds = new Set(screen.chips.map(c => c.id));
  if (historicalMisses.some(id => chipIds.has(id) && !wrongEquations.has(id))) {
    return { ...blank, equation: 'confirmed', boxMisses: Math.min(1, tries - 1) };
  }
  return blank;
}
