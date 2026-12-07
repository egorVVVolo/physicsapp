/** Disjoint touch bands around the visible column centres. The painted diagonal
 * overlaps, but adjacent targets never do. On exceptionally narrow panes keep the painted centres inside their own targets. */
export function columnTargets(centres: number[], room: number, step: number) {
  if (!centres.length) return [];
  const span = centres[centres.length - 1] - centres[0];
  const width = Math.min(room / centres.length, Math.max(44, step), centres.length > 2 ? span / (centres.length - 2) : room);
  const centre = (centres[0] + centres[centres.length - 1]) / 2;
  const left = Math.max(0, Math.min(room - width * centres.length, centre - (width * centres.length) / 2));
  return centres.map((_, i) => ({ left: left + i * width, width }));
}
