/** The opening instrument stretches past both sides of Frame's reading column. */
export function openingInstrumentWidth(viewport: number, contentMax: number, gutter: number, overhang: number) {
  return viewport > 2 * gutter ? Math.min(viewport - 2 * gutter, contentMax) + 2 * overhang : 0;
}

/** A stable opening budget, not a feedback loop between a scaled picture and page measurement.
 * Frame can still paginate when the actual heading or caption wraps at enlarged system type. */
export function openingInstrumentRoom(height: number, scale: number, short: boolean, singleTitle: boolean) {
  const title = short ? (singleTitle ? 40 : 32) : 55;
  const caption = short ? 92 : 118;
  const header = 50;
  const footer = 76;
  const pagePadding = 22;
  const blockGaps = 32;
  return Math.max(218, height - header - footer - pagePadding - blockGaps - Math.ceil(Math.max(1, scale) * (title + caption)));
}
