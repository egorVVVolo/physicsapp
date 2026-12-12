// Deterministic order of answer options: the same every time a screen is shown, different between screens.

/** Course-wide salt. Changing it reorders every screen's options. */
export const SALT = 'v1';

/** FNV-1a, 32-bit. */
export function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** mulberry32: a small seeded generator of numbers in [0, 1). */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Options in display order. `salt` changes the order (review uses the date). 'unsure' always stays last. */
export function shuffled<T extends { id: string }>(items: readonly T[], key: string, salt = SALT): T[] {
  const unsure = items.filter((o) => o.id === 'unsure');
  const rest = items.filter((o) => o.id !== 'unsure');
  const next = rng(hash(key + '|' + salt));
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  return [...rest, ...unsure];
}

/**
 * The chips of a build step in display order: shuffled, and never with the right chip of the first box in front
 * (written in box order, the right chips would otherwise often lead the row, in the order of the boxes).
 */
export function shuffledChips<T extends { id: string }>(chips: readonly T[], boxes: Record<string, string>, key: string, alternate?: Record<string, string>): T[] {
  const out = shuffled(chips, key + '|chips');
  const first = Object.values(boxes)[0];
  const shown = out.length > 1 && out[0].id === first ? [...out.slice(1), out[0]] : out;
  // Preserve every other dated row, including those beginning with just one valid alternative chip.
  if (!alternate || !Object.values(alternate).every((id, i) => shown[i]?.id === id)) return shown;
  const other = Object.values(alternate)[0];
  const shift = shown.findIndex(chip => chip.id !== first && chip.id !== other);
  return shift > 0 ? [...shown.slice(shift), ...shown.slice(0, shift)] : shown;
}
