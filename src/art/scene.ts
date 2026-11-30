// The light 3D of version 5 (approved in prototypes/v5-*.html): an isometric scene built from solids with three flat
// tones (top, left, right), no gradients and no outlines. Plain data like the rest of src/art/: returns SVG markup.
// Axes: x goes down to the right, y down to the left, z up. Tones are passed in, so one drawing works in any theme.

/** The three faces of a solid; `band` is the paler stripe of sheen on the left face. */
export type Solid = { top: string; left: string; right: string; band?: string };

const C30 = Math.cos(Math.PI / 6);
type P3 = [number, number, number];
type P2 = [number, number];

/** A point of the scene on the screen. */
export const iso = ([x, y, z]: P3): P2 => [(x - y) * C30, (x + y) * 0.5 - z];

const f2 = (n: number) => Math.round(n * 100) / 100;

export function scene() {
  const body: string[] = [];
  const pts: P2[] = [];

  const poly = (list: P3[], fill: string) => {
    const at = list.map(iso);
    pts.push(...at);
    // a hairline of the same colour hides the seam between neighbouring faces
    body.push(`<polygon points="${at.map(([x, y]) => `${f2(x)},${f2(y)}`).join(' ')}" fill="${fill}" stroke="${fill}" stroke-width="0.6" stroke-linejoin="round"/>`);
  };

  /** A box with its far corner at (x, y, z): w along x, d along y, h up. */
  const box = (x: number, y: number, z: number, w: number, d: number, h: number, t: Solid) => {
    poly([[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]], t.left);
    if (t.band) {
      const lean = Math.min(w * 0.44, h * 0.5);
      const on = (px: number, pz: number): P3 => [Math.min(px, x + w), y + d, pz];
      poly([on(x + w * 0.18, z), on(x + w * 0.42, z), on(x + w * 0.42 + lean, z + h), on(x + w * 0.18 + lean, z + h)], t.band);
    }
    poly([[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]], t.right);
    poly([[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]], t.top);
  };

  /** The whole scene, its viewBox hugging what was drawn. `x0` is the left edge, for placing things over it. */
  const done = (pad = 6): { xml: string; width: number; height: number; x0: number } => {
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    const x0 = Math.min(...xs) - pad;
    const y0 = Math.min(...ys) - pad;
    const width = f2(Math.max(...xs) - x0 + pad);
    const height = f2(Math.max(...ys) - y0 + pad);
    return { xml: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" fill="none"><g transform="translate(${f2(-x0)} ${f2(-y0)})">${body.join('')}</g></svg>`, width, height, x0 };
  };

  return { poly, box, done };
}
