/** A new link wins over a remembered row on resize. A fresh visit opens the learner's next lesson. */
export function mapEntryTarget(
  list: ReadonlyArray<{ id: string; levelId: string }>, next: string, level?: string, restoreId?: string,
): { home: number; entry: number; requested: number } {
  const nextAt = next ? list.findIndex(item => item.id === next) : -1;
  const home = nextAt >= 0 ? nextAt : Math.max(0, list.length - 1);
  const requested = level === 'next' ? home : level ? list.findIndex(item => item.levelId === level) : -1;
  const restored = restoreId ? list.findIndex(item => item.id === restoreId) : -1;
  return { home, entry: requested >= 0 ? requested : restored >= 0 ? restored : home, requested };
}
