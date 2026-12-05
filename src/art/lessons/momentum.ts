// Momentum and moments: four drawings, magenta.
// The drawings as approved in prototypes/archive/v5-art-mm.html; their code is carried over line for line.
// The Russian notes of the prototype stay there; the comments here say what each drawing shows.
import { Scene, type Drawing } from '../scene.ts';

/* ── 1 · Momentum. A trolley running at a wall (yellow: its momentum before) and the pale arrow on the floor
   for the way back: bouncing turns the momentum round, so the change is bigger than stopping. ── */
function momentum(){
  const S = Scene();
  S.slab(-10, 0, 236, 66);
  S.flatArrow(186, 58, 120, 58, 0.3, { w: 11, head: 16, col: '--vpa', side: '--vpa-side' });
  S.trolley(52, 14, 58, 36, 22);
  S.ribbon([[112, 32, 22], [182, 32, 22]], { wide: 10, head: 18, lip: [0, 4] });
  S.box(196, -6, 0, 14, 78, 96, 'vp');
  return S.svg('A trolley moving towards a wall with a yellow arrow; a pale arrow on the floor points back the way it will bounce');
}

/* ── 2 · Collisions. A light trolley fast to the right, a heavy one slower to the left: equal and
   opposite momenta, so when they lock together they stop dead. ── */
function collisions(){
  const S = Scene();
  S.slab(-12, 0, 300, 62);
  S.trolley(10, 14, 52, 34, 20);
  S.trolley(196, 12, 72, 38, 30);
  S.ribbon([[64, 31, 20], [120, 31, 20]], { wide: 10, head: 18, lip: [0, 4] });
  S.ribbon([[194, 31, 22], [138, 31, 22]], { wide: 10, head: 18, col: '--vpa', side: '--vpa-side', lip: [0, 4] });
  return S.svg('Two trolleys rolling towards each other with arrows of equal length: a small one fast, a big one slower');
}

/* ── 3 · Turning forces. A spanner on a nut: the push at the end of the handle, at right angles to it
   (yellow), and the turn it makes (pale arc). ── */
function moments(){
  const S = Scene();
  S.slab(-52, -70, 226, 130);
  const turn = Array.from({ length: 33 }, (_, i) => { const a = (186 + 110*i/32)*Math.PI/180; return [50*Math.cos(a), 50*Math.sin(a), 22]; });
  S.ribbon(turn, { wide: 8, head: 15, col: '--vpa', side: '--vpa-side', lip: [0, 3] });
  S.box(20, -11, 4, 132, 22, 8, 'v', true);                 // the handle, broad and flat
  S.disc(0, 0, 4, 32, 8);                                   // the ring end
  S.hex(0, 0, 12, 19, 9);                                   // the nut, standing proud of the ring
  S.flatArrow(142, -74, 142, -15, 12.5, { w: 13, head: 19 });
  return S.svg('A spanner on a nut; a yellow arrow pushes the end of the handle at right angles, a pale arc shows the turn');
}

/* ── 4 · Keeping balance. A level plank on a pivot: a big block close in, a small one far out.
   The distances (pale short, yellow long) are what balance it, not the weights. ── */
function balance(){
  const S = Scene();
  S.slab(-150, -10, 300, 96);
  S.flatArrow(0, 74, -46, 74, 0.3, { w: 10, head: 14, col: '--vpa', side: '--vpa-side' });
  S.flatArrow(0, 74, 104, 74, 0.3, { w: 10, head: 16 });
  S.poly([[-2, 64, 0.35],[2, 64, 0.35],[2, 84, 0.35],[-2, 84, 0.35]], '--a-right');   // the pivot's mark on the floor
  S.wedge(0, 12, 40, 28, 44);
  S.box(-128, 12, 44, 256, 38, 7, 'v', true);                // the plank
  S.box(-66, 16, 51, 40, 30, 40, 'v', true);                 // big block, 1 part out
  S.box(93, 21, 51, 22, 20, 22, 'v');                        // small block, 3 parts out
  return S.svg('A level plank on a pivot with a big block close to the pivot and a small block far out; arrows on the floor mark the two distances');
}

/** Lesson id → its drawing. */
export const momentumDrawings: Record<string, () => Drawing> = {
  'momentum': momentum,
  'collisions': collisions,
  'moments': moments,
  'balance': balance,
};
