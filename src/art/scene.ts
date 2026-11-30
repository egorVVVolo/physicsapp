// The light 3D of version 5 (approved in prototypes/v5-*.html): an isometric scene built from solids with flat tones,
// no gradients and no outlines. Plain data like the rest of src/art/: builds SVG markup as a string, no React.
// Axes: x goes down to the right, y down to the left, z up.
// Colours are token names ('--b-top'). A drawing keeps the names; `paint` swaps them for the colours of one theme,
// so each drawing is made once and shows in light and dark.

/** A point of the scene, [x, y, z]. */
export type Point = number[];

const C30 = Math.cos(Math.PI / 6);
/** A point of the scene on the screen. */
export const iso = ([x, y, z]: Point): number[] => {
  'worklet';
  return [(x - y) * C30, (x + y) * 0.5 - z];
};
export const f2 = (n: number) => n.toFixed(2);

/** A finished drawing: markup with colour tokens, its viewBox (hugging what was drawn) and what it shows, in words. */
export type Drawing = { body: string; label: string; box: { x: number; y: number; width: number; height: number } };

type Ribbon = { wide?: number; head?: number; col?: string; side?: string; lip?: number[]; tip?: boolean };
type FlatArrow = { w?: number; head?: number; thick?: number; col?: string; side?: string };

export function Scene() {
  const parts: string[] = [];
  const seen: number[][] = [];
  const mark = (p: number[]) => {
    seen.push(p);
    return p;
  };
  const points = (list: Point[]) =>
    list
      .map((q) => mark(iso(q)))
      .map(([x, y]) => `${f2(x)},${f2(y)}`)
      .join(' ');
  const line = (at: number[][]) => at.map(([x, y]) => `${f2(x)} ${f2(y)}`).join('L');

  const S = {
    poly(list: Point[], fill: string) {
      // a hairline of the same colour hides the seam between neighbouring faces
      parts.push(`<polygon points="${points(list)}" fill="var(${fill})" stroke="var(${fill})" stroke-width=".6" stroke-linejoin="round"/>`);
    },
    /** Markup as it is; `more` are screen points the viewBox must take in. */
    raw(s: string, more: number[][] = []) {
      more.forEach(mark);
      parts.push(s);
    },
    /** A box: top, the face towards the viewer's left (y max) and right (x max); `band` adds the sheen. */
    box(x: number, y: number, z: number, w: number, d: number, h: number, t = 'b', band = false) {
      const L = [[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]];
      const R = [[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]];
      const T = [[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]];
      S.poly(L, `--${t}-left`);
      if (band) {
        const lean = Math.min(w * 0.44, h * 0.5);
        S.poly(
          [[x + w * 0.18, y + d, z], [x + w * 0.42, y + d, z], [x + w * 0.42 + lean, y + d, z + h], [x + w * 0.18 + lean, y + d, z + h]].map(([a, b, c]) => [Math.min(a, x + w), b, c]),
          `--${t}-band`,
        );
      }
      S.poly(R, `--${t}-right`);
      S.poly(T, `--${t}-top`);
    },
    slab(x: number, y: number, w: number, d: number, t = 's') {
      S.box(x, y, -7, w, d, 7, t);
    },
    /** A ball: base tone, a lighter disc up-left, a small highlight. */
    ball(c: Point, r: number, ghost = false) {
      const [x, y] = iso(c);
      mark([x - r, y - r]);
      mark([x + r, y + r]);
      parts.push(
        ghost
          ? `<circle cx="${f2(x)}" cy="${f2(y)}" r="${r}" fill="var(--ghost)"/><circle cx="${f2(x - r * 0.13)}" cy="${f2(y - r * 0.15)}" r="${f2(r * 0.84)}" fill="var(--ghost-lit)"/>`
          : `<circle cx="${f2(x)}" cy="${f2(y)}" r="${r}" fill="var(--ball)"/><circle cx="${f2(x - r * 0.13)}" cy="${f2(y - r * 0.15)}" r="${f2(r * 0.84)}" fill="var(--ball-lit)"/><ellipse cx="${f2(x - r * 0.38)}" cy="${f2(y - r * 0.4)}" rx="${f2(r * 0.2)}" ry="${f2(r * 0.15)}" transform="rotate(-35 ${f2(x - r * 0.38)} ${f2(y - r * 0.4)})" fill="var(--ball-hi)"/>`,
      );
    },
    /** An arrow along a 3D path, drawn as a screen ribbon with a darker lip: paths in the air. */
    ribbon(path3: Point[], { wide = 11, head = 20, col = '--y', side = '--y-side', lip = [0, 4.5], tip = true }: Ribbon = {}) {
      let path = path3;
      if (path.length === 2) {
        const [a, b] = path;
        path = Array.from({ length: 25 }, (_, i) => a.map((v, j) => v + ((b[j] - v) * i) / 24));
      }
      const flat = path.map(iso);
      flat.forEach(mark);
      let k = flat.length - 1;
      let run = 0;
      if (tip)
        while (k > 0 && run < head * 0.8) {
          run += Math.hypot(flat[k][0] - flat[k - 1][0], flat[k][1] - flat[k - 1][1]);
          k--;
        }
      const body = tip ? flat.slice(0, k + 1) : flat;
      const end = flat[flat.length - 1];
      const base = flat[k];
      const d = (o: number[]) => body.map(([x, y], i) => `${i ? 'L' : 'M'}${f2(x + o[0])} ${f2(y + o[1])}`).join('');
      let tri: (o: number[]) => string = () => '';
      if (tip) {
        const dx = end[0] - base[0];
        const dy = end[1] - base[1];
        const L = Math.hypot(dx, dy) || 1;
        const ux = dx / L;
        const uy = dy / L;
        const e = [end[0] + ux * (head - L), end[1] + uy * (head - L)];
        const hw = wide * 1.15;
        mark(e);
        tri = (o) =>
          `<polygon points="${f2(base[0] - uy * hw + o[0])},${f2(base[1] + ux * hw + o[1])} ${f2(e[0] + o[0])},${f2(e[1] + o[1])} ${f2(base[0] + uy * hw + o[0])},${f2(base[1] - ux * hw + o[1])}" fill="var(${o === lip ? side : col})" stroke="var(${o === lip ? side : col})" stroke-width="2" stroke-linejoin="round"/>`;
      }
      const z0 = [0, 0];
      parts.push(
        `<path d="${d(lip)}" fill="none" stroke="var(${side})" stroke-width="${wide}" stroke-linejoin="round"/>${tri(lip)}<path d="${d(z0)}" fill="none" stroke="var(${col})" stroke-width="${wide}" stroke-linejoin="round"/>${tri(z0)}`,
      );
    },
    /** An arrow lying flat on a surface at height z, with a little thickness. */
    flatArrow(x0: number, y0: number, x1: number, y1: number, z: number, { w = 12, head = 20, thick = 4, col = '--y', side = '--y-side' }: FlatArrow = {}) {
      const dx = x1 - x0;
      const dy = y1 - y0;
      const L = Math.hypot(dx, dy);
      const ux = dx / L;
      const uy = dy / L;
      const nx = -uy;
      const ny = ux;
      const hb = [x1 - ux * head, y1 - uy * head];
      const hw = w * 1.05;
      const out = (zz: number) => [
        [x0 + (nx * w) / 2, y0 + (ny * w) / 2, zz], [hb[0] + (nx * w) / 2, hb[1] + (ny * w) / 2, zz], [hb[0] + nx * hw, hb[1] + ny * hw, zz], [x1, y1, zz],
        [hb[0] - nx * hw, hb[1] - ny * hw, zz], [hb[0] - (nx * w) / 2, hb[1] - (ny * w) / 2, zz], [x0 - (nx * w) / 2, y0 - (ny * w) / 2, zz],
      ];
      S.poly(out(z), side);
      S.poly(out(z + thick), col);
      return { at: (u: number) => [x0 + dx * u, y0 + dy * u], nx, ny };
    },
    /** A wheel standing in the plane y = const. */
    wheel(cx: number, y: number, cz: number, r: number) {
      const ring = (rr: number, dy = 0) =>
        Array.from({ length: 28 }, (_, i) => {
          const a = (i / 28) * Math.PI * 2;
          return [cx + rr * Math.cos(a), y + dy, cz + rr * Math.sin(a)];
        });
      S.poly(ring(r, -3), '--tyre-side');
      S.poly(ring(r), '--tyre');
      S.poly(ring(r * 0.45, 0.2), '--hub');
    },
    /** A paper baking case standing on its base: fluted walls (the radius waves with the pleats), open at the top. */
    cone(cx: number, cy: number, z0: number, rb: number, rt: number, h: number, t = 'v') {
      const F = 18;
      const N = 144;
      const at = (r: number, z: number, a: number, amp: number) => {
        const rr = r + amp * Math.cos(F * a);
        return [cx + rr * Math.cos(a), cy + rr * Math.sin(a), z];
      };
      const ring = (r: number, z: number, a0: number, a1: number, amp: number) => Array.from({ length: N + 1 }, (_, i) => at(r, z, a0 + ((a1 - a0) * i) / N, amp));
      const a0 = -Math.PI / 4;
      const a1 = (Math.PI * 3) / 4; // the half that faces the viewer
      S.poly([...ring(rt, z0 + h, a0, a1, 1.8), ...ring(rb, z0, a0, a1, 1.1).reverse()], `--${t}-left`);
      // every other flute in shade: the folds catch the light one way
      for (let k = 0; k < F; k++) {
        const aa = ((2 * k + 1) * Math.PI) / F;
        const ab = aa + (Math.PI / F) * 0.5;
        const m = (((aa + Math.PI / 4) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        if (m > Math.PI * 0.98) continue;
        S.poly([at(rt, z0 + h, aa, 1.8), at(rt, z0 + h, ab, 1.8), at(rb, z0, ab, 1.1), at(rb, z0, aa, 1.1)], `--${t}-band`);
      }
      S.poly(ring(rt, z0 + h, 0, Math.PI * 2, 1.8), `--${t}-right`); // the inside, in shade
      S.poly(ring(rb * 0.9, z0 + h * 0.22, 0, Math.PI * 2, 0), `--${t}-left`); // the base, seen from above
      const rim = ring(rt, z0 + h, 0, Math.PI * 2, 1.8).map(iso);
      S.raw(`<path d="M${line(rim)}Z" fill="none" stroke="var(--${t}-top)" stroke-width="2.2" stroke-linejoin="round"/>`);
    },
    /** A trolley: a body on two visible wheels; `ghost` draws it pale, for a strobe. */
    trolley(x: number, y: number, w: number, d: number, h: number, ghost = false) {
      const t = ghost ? 'vp' : 'v';
      if (ghost) {
        const ring = (cx: number, r: number) =>
          Array.from({ length: 24 }, (_, i) => {
            const a = (i / 24) * Math.PI * 2;
            return [cx + r * Math.cos(a), y + d, 7 + r * Math.sin(a)];
          });
        S.box(x, y, 9, w, d, h, t);
        [x + 11, x + w - 11].forEach((cx) => {
          S.poly(ring(cx, 7), '--vpa');
          S.poly(ring(cx, 3), '--vp-top');
        });
        return;
      }
      S.box(x, y, 9, w, d, h, t, true);
      S.wheel(x + 11, y + d, 7, 7);
      S.wheel(x + w - 11, y + d, 7, 7);
    },
    /** A hexagonal nut: the side faces that look at the viewer, then the top with its hole. */
    hex(cx: number, cy: number, z0: number, r: number, h: number, hole = true) {
      const corner = (k: number, z: number) => {
        const a = Math.PI / 6 + (k * Math.PI) / 3;
        return [cx + r * Math.cos(a), cy + r * Math.sin(a), z];
      };
      for (let k = 0; k < 6; k++) {
        const mid = Math.PI / 6 + ((k + 0.5) * Math.PI) / 3;
        const nx = Math.cos(mid);
        const ny = Math.sin(mid);
        if (nx + ny <= 0.05) continue; // faces turned away
        S.poly([corner(k, z0), corner(k + 1, z0), corner(k + 1, z0 + h), corner(k, z0 + h)], nx > ny ? `--a-right` : `--a-left`);
      }
      S.poly(Array.from({ length: 6 }, (_, k) => corner(k, z0 + h)), '--a-top');
      if (hole)
        S.poly(
          Array.from({ length: 24 }, (_, i) => {
            const a = (i / 24) * Math.PI * 2;
            return [cx + r * 0.42 * Math.cos(a), cy + r * 0.42 * Math.sin(a), z0 + h + 0.1];
          }),
          '--a-right',
        );
    },
    /** A flat disc (the ring end of a spanner): its front edge, then its top. */
    disc(cx: number, cy: number, z0: number, r: number, h: number, t = 'v') {
      const ring = (z: number, a0 = 0, a1 = Math.PI * 2, n = 48) =>
        Array.from({ length: n + 1 }, (_, i) => {
          const a = a0 + ((a1 - a0) * i) / n;
          return [cx + r * Math.cos(a), cy + r * Math.sin(a), z];
        });
      S.poly([...ring(z0 + h, -Math.PI / 4, (Math.PI * 3) / 4), ...ring(z0, -Math.PI / 4, (Math.PI * 3) / 4).reverse()], `--${t}-left`);
      S.poly(ring(z0 + h), `--${t}-top`);
    },
    /** A wedge (a pivot): a triangular prism running along y, apex up. */
    wedge(cx: number, y0: number, d: number, half: number, h: number, t = 'a') {
      S.poly([[cx, y0, h], [cx + half, y0, 0], [cx + half, y0 + d, 0], [cx, y0 + d, h]], `--${t}-right`);
      S.poly([[cx - half, y0 + d, 0], [cx + half, y0 + d, 0], [cx, y0 + d, h]], `--${t}-left`);
    },
    /** A curved ramp: profile z(x) over [0, L], extruded along y; the curved top in strips, then the side. */
    ramp(L: number, d: number, z: (x: number) => number, n = 28, t = 'v') {
      const xs = Array.from({ length: n + 1 }, (_, i) => (L * i) / n);
      for (let i = 1; i <= n; i++) {
        const a = xs[i - 1];
        const b = xs[i];
        const slope = (z(a) - z(b)) / (b - a); // steeper strips face up-left: lighter
        S.poly([[a, 0, z(a)], [b, 0, z(b)], [b, d, z(b)], [a, d, z(a)]], slope > 0.9 ? `--${t}-top` : slope > 0.3 ? `--vp-right` : `--vp-top`);
      }
      S.poly([[L, 0, 0], [L, d, 0], [L, d, z(L)], [L, 0, z(L)]], `--${t}-right`);
      S.poly([[0, d, 0], ...xs.map((x) => [x, d, z(x)]), [L, d, 0]], `--${t}-left`);
    },
    /** A rope: a thin dark line between points in space. */
    rope(list: Point[]) {
      const at = list.map(iso);
      S.raw(`<path d="M${line(at)}" fill="none" stroke="var(--rope)" stroke-width="2" stroke-linecap="round"/>`, at);
    },
    /** An upright cylinder (a tube of liquid): its front half, then its top. `band` draws a ring round it. */
    cyl(cx: number, cy: number, z0: number, r: number, h: number, t: string) {
      const ring = (z: number, a0 = 0, a1 = Math.PI * 2, n = 48) =>
        Array.from({ length: n + 1 }, (_, i) => {
          const a = a0 + ((a1 - a0) * i) / n;
          return [cx + r * Math.cos(a), cy + r * Math.sin(a), z];
        });
      S.poly([...ring(z0 + h, -Math.PI / 4, (Math.PI * 3) / 4), ...ring(z0, -Math.PI / 4, (Math.PI * 3) / 4).reverse()], `--${t}-left`);
      S.poly([...ring(z0 + h, Math.PI / 4, (Math.PI * 3) / 4, 24), ...ring(z0, Math.PI / 4, (Math.PI * 3) / 4, 24).reverse()], `--${t}-right`);
      S.poly(ring(z0 + h), `--${t}-top`);
      return {
        band: (z: number, fill: string) => {
          const at = ring(z, -Math.PI / 4, (Math.PI * 3) / 4).map(iso);
          S.raw(`<path d="M${line(at)}" fill="none" stroke="var(${fill})" stroke-width="3" stroke-linecap="round"/>`, at);
        },
      };
    },
    /** A coil spring: a helix along z (hanging) or x (lying); the back half dark, the front half lighter. */
    helix(p0: Point, axis: 'x' | 'z', len: number, r: number, turns: number, t: string) {
      const N = Math.round(turns * 36);
      const pts: Point[] = [];
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * turns * Math.PI * 2;
        const u = (len * i) / N;
        const c = Math.cos(a);
        const sn = Math.sin(a);
        pts.push(axis === 'z' ? [p0[0] + r * c, p0[1] + r * sn, p0[2] - u] : [p0[0] + u, p0[1] + r * c, p0[2] + r * sn]);
      }
      const flat = pts.map(iso);
      flat.forEach((p) => S.raw('', [p]));
      const front = (q: Point) => (axis === 'z' ? q[0] - p0[0] + (q[1] - p0[1]) > 0 : q[1] - p0[1] > 0 || q[2] - p0[2] < -r * 0.2);
      const seg = (i: number) => `M${f2(flat[i][0])} ${f2(flat[i][1])}L${f2(flat[i + 1][0])} ${f2(flat[i + 1][1])}`;
      let back = '';
      let fr = '';
      for (let i = 0; i < N; i++) {
        if (front(pts[i])) fr += seg(i);
        else back += seg(i);
      }
      S.raw(`<path d="${back}" fill="none" stroke="var(--${t}-right)" stroke-width="3.6" stroke-linecap="round"/><path d="${fr}" fill="none" stroke="var(--${t}-left)" stroke-width="4" stroke-linecap="round"/>`);
    },
    /** The whole scene, its viewBox hugging what was drawn. */
    svg(label: string, pad = 6): Drawing {
      const xs = seen.map((p) => p[0]);
      const ys = seen.map((p) => p[1]);
      const x = Math.min(...xs) - pad;
      const y = Math.min(...ys) - pad;
      return { body: parts.join(''), label, box: { x, y, width: Math.max(...xs) - x + pad, height: Math.max(...ys) - y + pad } };
    },
  };
  return S;
}

/** The drawing as an SVG document in one set of colours. A token without a colour is a mistake and throws. */
export function paint(d: Drawing, colors: Record<string, string>): string {
  const body = d.body.replace(/var\(--([\w-]+)\)/g, (_, name: string) => {
    const color = colors[name];
    if (!color) throw new Error(`no colour for --${name}`);
    return color;
  });
  const { x, y, width, height } = d.box;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${f2(x)} ${f2(y)} ${f2(width)} ${f2(height)}">${body}</svg>`;
}
