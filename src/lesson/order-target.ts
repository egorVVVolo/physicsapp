// Follow the displayed shuffle, never the answer key. On removal the
// returned card itself is available again. A retry starts at the first
// remaining choice. Null means the order is full and ready to check.
export function orderTarget(pool: readonly { id: string }[], rows: readonly (string | null)[], edited?: string): string | null {
  const placed = new Set(rows);
  const index = Math.max(0, pool.findIndex(card => card.id === edited));
  // The next card slides into the gap. If there is none, stay on the
  // preceding one rather than rewinding to the first card.
  for (let i = index; i < pool.length; i++) if (!placed.has(pool[i].id)) return pool[i].id;
  for (let i = index - 1; i >= 0; i--) if (!placed.has(pool[i].id)) return pool[i].id;
  return null;
}
