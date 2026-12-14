type Treatment = { compact: boolean; phone: boolean; reading: boolean; lab: boolean };

/** Derive Flow's first SVG width from its known column, and let onLayout correct it for embedded variants. */
export function sheetBodyWidth(column: number | undefined, { compact, phone, reading, lab }: Treatment) {
  if (column === undefined || column <= 0) return 0;
  const overhang = compact ? 0 : 12;
  const inset = reading ? 0 : phone && !compact ? 6 : 10;
  return Math.max(0, column + 2 * (overhang - inset - (lab ? 0 : 1)));
}
