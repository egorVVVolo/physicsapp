// SVG units vs actual screen points, and the shared full-width plot inside
// the two live Materials rigs. A thumbnail (scale 0) keeps its proportions.
export function instrumentReading(units: number, scale: number) {
  return Math.max(22, units, scale > 0 ? 18 / scale : 0);
}

export const SCOPE = { left: 55, right: 315, top: 98, bottom: 181 };
export function scopePoint(x: number, y: number, xMax: number, yMax: number) {
  return {
    x: SCOPE.left + x / xMax * (SCOPE.right - SCOPE.left),
    y: SCOPE.bottom - y / yMax * (SCOPE.bottom - SCOPE.top),
  };
}
