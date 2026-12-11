export type ResultsView = {
  kind: 'summary' | 'all' | 'detail';
  lessonId?: string;
  returnTo?: 'summary' | 'all';
  anchorId?: string;
  firstHiddenId?: string;
};
export const overviewResults: ResultsView = { kind: 'summary' };

export function backInResults(view: ResultsView): ResultsView | null {
  if (view.kind === 'summary') return null;
  if (view.kind === 'detail' && view.returnTo === 'all') {
    return { kind: 'all', anchorId: view.anchorId, firstHiddenId: view.firstHiddenId };
  }
  return overviewResults;
}

type Budget = {
  /** Height below the shared heading. All heights include their own padding. */
  room: number;
  rows: number[];
  more: number;
  pager: number;
  notice: number;
  full: number;
  compact: number;
  /** Boundary recorded when opening the list. The recommendation disappears
   * on that page, so recomputing its first lesson from the new layout is wrong. */
  splitAt?: number;
};

export function resultPages({ room, rows, more, pager, notice, full, compact, splitAt }: Budget) {
  let count = Math.min(rows.length, 3);
  const remaining = () => room - notice - (count < rows.length ? more : 0)
    - rows.slice(0, count).reduce((a, b) => a + b, 0);
  while (count > 1 && remaining() < Math.min(compact, full)) count--;

  const starts: number[] = [];
  const split = splitAt && splitAt > 0 ? splitAt : count;
  let index = 0;
  while (index < rows.length) {
    starts.push(index);
    const limit = Math.min(rows.length, index + 6, index < split ? split : rows.length);
    // Always advance one row. An individual row larger than the viewport
    // remains reachable through the accessibility overflow fallback.
    let used = rows[index++] + (split < rows.length ? pager : 0);
    while (index < limit && used + rows[index] <= room) used += rows[index++];
  }
  return { count, starts, compact: compact < full && remaining() < full };
}

// The browser restores the first id of the old sheet. On rotation that
// lesson can move away from the one the learner actually opened.
export function anchorInResults(view: ResultsView, detail?: ResultsView) {
  if (view.kind === 'all' && detail?.kind === 'detail' && detail.returnTo === 'all'
    && detail.anchorId === view.anchorId && detail.firstHiddenId === view.firstHiddenId) {
    return detail.lessonId ?? view.anchorId;
  }
  return view.anchorId;
}
