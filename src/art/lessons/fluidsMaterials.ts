// Fluids (teal) and Materials (green): six drawings.
// The drawings as approved in prototypes/archive/v5-art-fm.html; their code is carried over line for line.
// The Russian notes of the prototype stay there; the comments here say what each drawing shows.
import { Scene, iso, f2, type Drawing } from '../scene.ts';

const PALE_F = { col: '--fpa', side: '--fpa-side' }, PALE_M = { col: '--mpa', side: '--mpa-side' };

/* ── Fluids 1 · Density and upthrust. A toy boat floating in a tank with a steel block on board;
   the water pushes up on the hull (yellow). ── */
function upthrust(){
  const S = Scene(), W = 150, D = 96, Hw = 66, Hg = 96;
  S.box(-8, -8, -8, W + 16, D + 16, 8, 'a');                       // stand
  S.box(-4, -4, 0, W + 4, 4, Hg, 'fp'); S.box(-4, 0, 0, 4, D, Hg, 'fp');   // back glass
  S.box(0, 0, 0, W, D, Hw, 'w');                                   // the water
  
  // the hull above the waterline: a deck with a pointed bow, its two visible sides
  const hz = Hw + 13, deck = (z: number) => [[36, 26, z], [100, 26, z], [124, 48, z], [100, 70, z], [36, 70, z]];
  S.poly([[36, 70, Hw], [100, 70, Hw], [100, 70, hz], [36, 70, hz]], '--a-left');
  S.poly([[100, 70, Hw], [124, 48, Hw], [124, 48, hz], [100, 70, hz]], '--a-right');
  S.poly(deck(hz), '--a-top');
  S.box(56, 36, hz, 28, 24, 16, 'm', true);                        // the steel block on board
  // An explanatory overlay, drawn after the boat: its head stays visible below the waterline.
  S.ribbon([[80, 48, 8], [80, 48, Hw - 34], [80, 48, Hw - 17]], { wide: 11, head: 17, lip: [3, 3] });
  const rim = [[0, D, Hg], [W, D, Hg], [W, 0, Hg]].map(iso);
  S.raw(`<path d="M${rim.map(([x, y]) => `${f2(x)} ${f2(y)}`).join('L')}" fill="none" stroke="var(--fp-right)" stroke-width="2.4" stroke-linejoin="round"/>`, rim);
  const edge = [[0, D, 0], [0, D, Hg]].map(iso), edge2 = [[W, D, 0], [W, D, Hg]].map(iso), edge3 = [[W, 0, 0], [W, 0, Hg]].map(iso);
  [edge, edge2, edge3].forEach((e) => S.raw(`<path d="M${f2(e[0][0])} ${f2(e[0][1])}L${f2(e[1][0])} ${f2(e[1][1])}" stroke="var(--fp-right)" stroke-width="2.4" stroke-linecap="round"/>`, e));
  return S.svg('A glass tank of water with a toy boat floating on it carrying a steel block; a yellow arrow shows the water pushing up');
}

/* ── Fluids 2 · Viscous drag. A steel ball sinking through a tube of thick liquid between two marks:
   at steady speed the drag up (yellow) balances the rest (pale). ── */
function viscosity(){
  const S = Scene();
  S.box(-38, -38, -8, 76, 76, 8, 'a');
  const tube = S.cyl(0, 0, 0, 24, 150, 'w');
  tube.band(124, '--f-left'); tube.band(30, '--f-left');
  S.ribbon([[0, 0, 62], [0, 0, 34]], { wide: 8, head: 12, ...PALE_F, lip: [2.5, 2.5] });
  S.ball([0, 0, 77], 11);
  S.ribbon([[0, 0, 92], [0, 0, 120]], { wide: 8, head: 12, lip: [2.5, 2.5] });
  return S.svg('A tall tube of thick liquid with two marks; a ball sinks between them, a yellow drag arrow up and a pale arrow down of the same length');
}

/* ── Materials 1 · Hooke's law. A spring hanging from a stand with a load; the pale mark shows where
   its end was, the yellow arrow how far it stretched. ── */
function hooke(){
  const S = Scene();
  S.slab(-30, -30, 120, 100);
  S.box(-6, 30, 0, 12, 12, 190, 'a');                              // post
  S.box(-6, 30, 182, 82, 12, 8, 'a');                              // arm
  S.helix([64, 36, 182], 'z', 80, 11, 7, 'm');
  S.box(52, 24, 70, 24, 24, 32, 'm', true);                        // the load
  S.ribbon([[50, 48, 132], [78, 48, 132]], { wide: 4, tip: false, col: '--mpa', side: '--mpa', lip: [0, 0] });   // where the end was
  S.ribbon([[96, 36, 132], [96, 36, 104]], { wide: 8, head: 12, lip: [2.5, 2.5] });
  return S.svg('A spring hanging from a stand with a load on it; a pale line shows where its end was, a yellow arrow shows the stretch');
}

/* ── Materials 2 · Stress, strain, Young modulus. Two wires from one beam, the same load on each:
   B is twice as long and twice as thick, and stretches half as much (yellow, short). ── */
function young(){
  const S = Scene();
  const B = 136;                                                   // beam height
  S.slab(-24, -16, 190, 62);
  S.box(-14, 8, 0, 10, 14, B, 'a'); S.box(146, 8, 0, 10, 14, B, 'a');   // posts
  S.box(-14, 4, B, 170, 22, 10, 'a');                              // beam
  const wire = (x: number, z1: number, w: number) => { const p = [[x, 15, B], [x, 15, z1]].map(iso); S.raw(`<path d="M${f2(p[0][0])} ${f2(p[0][1])}L${f2(p[1][0])} ${f2(p[1][1])}" stroke="var(--m-right)" stroke-width="${w}" stroke-linecap="round"/>`, p); };
  wire(36, B - 42, 2); wire(108, B - 84, 4.6);                      // A, and B twice as long and twice as thick
  S.box(24, 3, B - 42 - 26, 24, 24, 26, 'm', true);                // A's load
  S.box(96, 3, B - 84 - 26, 24, 24, 26, 'm', true);                // B's load
  S.ribbon([[58, 15, B - 40], [58, 15, B - 70]], { wide: 7, head: 11, ...PALE_M, lip: [2.5, 2.5] });
  S.ribbon([[130, 15, B - 82], [130, 15, B - 97]], { wide: 7, head: 9, lip: [2.5, 2.5] });
  return S.svg('A beam with two wires and a load on each; the longer, thicker wire stretches less, shown by a shorter yellow arrow');
}

/* ── Materials 3 · Reading material graphs. A stress–strain graph on a board: the loading curve (yellow)
   and the way back when the load comes off (pale, parallel to the start): what is left is plastic. ── */
function materialGraphs(){
  const S = Scene(), DX = 0.62, DY = -0.5, dep = 12;
  const o = ([x, y]: number[], d = 0) => [x + DX*d, y + DY*d];
  const poly = (list: number[][], fill: string) => S.raw(`<polygon points="${list.map(([x, y]: number[]) => `${f2(x)},${f2(y)}`).join(' ')}" fill="var(${fill})" stroke="var(${fill})" stroke-width=".6" stroke-linejoin="round"/>`, list);
  const X0 = 0, Y0 = 0, W = 220, H = 160;
  poly([[X0, Y0], [X0 + W, Y0], o([X0 + W, Y0], dep), o([X0, Y0], dep)], '--m-top');
  poly([[X0 + W, Y0], o([X0 + W, Y0], dep), o([X0 + W, Y0 + H], dep), [X0 + W, Y0 + H]], '--m-right');
  poly([[X0, Y0], [X0 + W, Y0], [X0 + W, Y0 + H], [X0, Y0 + H]], '--mp-top');
  const line = (pts: number[][], col: string, w: number, dash = '') => S.raw(`<path d="M${pts.map(([x, y]) => `${f2(x)} ${f2(y)}`).join('L')}" fill="none" stroke="var(${col})" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${dash}/>`, pts);
  line([[24, 18], [24, 140], [204, 140]], '--m-right', 3);
  // loading: straight and steep, then bending over
  const curve = []; for (let i = 0; i <= 40; i++){ const e = i/40; const x = 24 + 150*e; const y = 140 - (e < 0.18 ? 560*e : 100.8 + 22*(1 - Math.exp(-(e - 0.18)*5))); curve.push([x, y]); }
  const top = curve[curve.length - 1];
  // unloading: parallel to the first part, back to the axis
  const slope = 560/150, back = [top, [top[0] - (140 - top[1])/slope, 140]];
  line(back.map(([x, y]) => [x + 1.5, y + 3]), '--mpa-side', 7); line(back, '--mpa', 7);
  line(curve.map(([x, y]) => [x + 1.5, y + 4]), '--y-side', 8); line(curve, '--y', 8);
  poly([[back[1][0] - 3, 136], [24, 136], [24, 144], [back[1][0] - 3, 144]].map(([x, y]) => [x, y]), '--m-left');   // what is left: plastic strain
  return S.svg('A stress–strain graph on a board: a yellow loading curve, a pale unloading line parallel to its start, and a green bar on the axis for the strain left behind');
}

/* ── Materials 4 · Elastic strain energy. A spring squeezed against a wall by a ball pushed in (yellow):
   the work of the push is stored in the spring. ── */
function strainEnergy(){
  const S = Scene();
  S.slab(-20, -10, 210, 66);
  S.box(-4, 4, 0, 16, 46, 60, 'a');                               // wall
  S.helix([12, 27, 22], 'x', 62, 12, 9, 'm');
  S.box(74, 15, 8, 6, 24, 28, 'm');                                // the end plate
  S.ball([96, 27, 22], 15);
  S.ribbon([[176, 27, 22], [118, 27, 22]], { wide: 10, head: 18, lip: [0, 4] });
  return S.svg('A coil spring squeezed against a wall by a ball; a yellow arrow pushes the ball in');
}

/** Lesson id → its drawing. */
export const fluidsMaterialsDrawings: Record<string, () => Drawing> = {
  'density-upthrust': upthrust,
  'viscosity': viscosity,
  'hooke': hooke,
  'young': young,
  'material-graphs': materialGraphs,
  'strain-energy': strainEnergy,
};
