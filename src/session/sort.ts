// The sort step: which items sit in the wrong bin. Pure, no React.
import type { SortScreen } from '../content/types.ts';
import type { Outcome } from './logic.ts';

/** Item id → the bin it was put in (null: still in the pool). */
export type Placed = Record<string, string | null>;

/** The ids of items in the wrong bin (or not placed), in the screen's order. */
export function wrongItems(screen: SortScreen, placed: Placed): string[] {
  return screen.items.filter((it) => placed[it.id] !== it.bin).map((it) => it.id);
}

/** Every item in its right bin. */
export function solvedPlaced(screen: SortScreen): Placed {
  return Object.fromEntries(screen.items.map((it) => [it.id, it.bin]));
}

/** A story retry created by Check, never an in-progress arrangement. */
export type SortCheck = { v: 1; placed: Record<string, string> };

export function readSortCheck(screen: SortScreen, value: unknown): SortCheck | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const { v, placed } = value as { v?: unknown; placed?: unknown };
  if (v !== 1 || !placed || typeof placed !== 'object' || Array.isArray(placed)) return null;
  const draft = placed as Record<string, unknown>;
  const bins = new Set(screen.bins.map(bin => bin.id));
  const entries = screen.items.map(item => [item.id, draft[item.id]] as const);
  if (Object.keys(draft).length !== entries.length || entries.some(([id, bin]) =>
    !Object.hasOwn(draft, id) || typeof bin !== 'string' || !bins.has(bin))) return null;
  const checked = Object.fromEntries(entries) as SortCheck['placed'];
  return wrongItems(screen, checked).length ? { v: 1, placed: checked } : null;
}

type Resume = {
  status: 'answering' | 'retry' | 'right' | 'revealed';
  placed: Placed;
  misses: number;
  wrong: string[];
  recoverReveal?: true;
};

/** A first-attempt log can contain several wrong cards, so only a repeat proves two separate attempts. */
export function restoreSort(
  screen: SortScreen, tries: number, saved: SortCheck | undefined, historical: readonly string[] | undefined,
  outcome: Outcome | undefined,
): Resume {
  const valid = new Set(screen.items.map(item => item.id));
  const history = (historical ?? []).filter(id => valid.has(id));
  const wrong = [...new Set(history)];
  if (outcome === 'independent' || outcome === 'assisted') {
    return { status: 'right', placed: solvedPlaced(screen), misses: outcome === 'assisted' ? 1 : 0, wrong: [] };
  }
  if (outcome === 'revealed') return { status: 'revealed', placed: solvedPlaced(screen), misses: tries, wrong };

  const times = new Map<string, number>();
  for (const id of history) times.set(id, (times.get(id) ?? 0) + 1);
  if (Math.max(0, ...times.values()) >= tries) {
    return { status: 'revealed', placed: solvedPlaced(screen), misses: tries, wrong, recoverReveal: true };
  }
  const checkpoint = readSortCheck(screen, saved);
  // A Check saves the packet and its wrong IDs together. Shape alone must not spend a try
  // or give away positions; fall back to the recorded misses if the evidence disagrees.
  if (checkpoint && tries > 1) {
    const checkedWrong = wrongItems(screen, checkpoint.placed);
    if (checkedWrong.length === wrong.length && checkedWrong.every(id => times.has(id))) {
      return { status: 'retry', placed: checkpoint.placed, misses: 1, wrong: checkedWrong };
    }
  }
  const placed = Object.fromEntries(screen.items.map(item => [item.id, null]));
  // The old per-item writes could be interrupted midway through a Check. Don't give away
  // any placements based on an incomplete miss list; keep the hint and the spent try.
  if (wrong.length) return { status: 'retry', placed, misses: 1, wrong };
  return { status: 'answering', placed, misses: 0, wrong: [] };
}
