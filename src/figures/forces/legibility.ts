/** A large measurement remains a large measurement on a narrow phone. */
export function primaryLabelSize(scale: number, inset = 1, nominal = 22) {
  return Math.max(nominal, 18 / ((scale || .85) * inset));
}

/** The tip keeps the measured value, not a minimum visual length.
 * Heads shrink with little forces so a near-zero force stays near zero. */
export function vectorInk(x0: number, y0: number, x: number, y: number, width = 4.8) {
  const length = Math.hypot(x - x0, y - y0);
  if (!length) return null;
  const dx = (x - x0) / length, dy = (y - y0) / length;
  const head = Math.min(16, 0.62 * length);
  const half = Math.min(8.5, 0.61 * head);
  const bx = x - dx * head, by = y - dy * head;
  return {
    tip: [x,y] as const, base: [bx,by] as const,
    left: [bx - dy * half, by + dx * half] as const, right: [bx + dy * half, by - dx * half] as const,
    shaft: Math.min(width, half * 0.95),
  };
}
