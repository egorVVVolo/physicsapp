/** Explicit section links open that section's first lesson; a regular visit opens the learner's next lesson. */
export function mapEntryTarget(
  list: ReadonlyArray<{ id: string; levelId: string }>, next: string, level?: string,
): { home: number; entry: number; requested: number } {
  const nextAt = next ? list.findIndex(item => item.id === next) : -1;
  const home = nextAt >= 0 ? nextAt : Math.max(0, list.length - 1);
  const requested = level === 'next' ? home : level ? list.findIndex(item => item.levelId === level) : -1;
  return { home, entry: requested >= 0 ? requested : home, requested };
}
