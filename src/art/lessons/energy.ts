// Energy: four drawings, orange.
// The drawings as approved in prototypes/archive/v5-art-energy.html; their code is carried over line for line.
// The Russian notes of the prototype stay there; the comments here say what each drawing shows.
import { Scene, type Drawing } from '../scene.ts';

/* ── 1 · Work done. A crate pushed along the floor: where it started (pale), where it is now, the
   distance it moved on the floor (pale) and the force along that distance (yellow). W = F × s. ── */
function work(){
  const S = Scene();
  S.slab(-12, 0, 268, 76);
  S.box(0, 14, 0, 46, 40, 40, 'vp');                          // where it started
  S.flatArrow(24, 66, 150, 66, 0.3, { w: 10, head: 15, col: '--vpa', side: '--vpa-side' });
  S.box(128, 14, 0, 46, 40, 40, 'v', true);                    // where it is now
  S.ribbon([[176, 34, 22], [244, 34, 22]], { wide: 10, head: 18, lip: [0, 4] });
  return S.svg('A crate pushed along the floor: a pale copy where it started, a pale arrow for the distance moved, a yellow arrow for the force');
}

/* ── 2 · Kinetic and potential energy. The same ball twice: resting high on a column (energy of
   height, the pale drop beside it), and rolling fast along the floor (energy of motion, yellow). ── */
function keGpe(){
  const S = Scene();
  S.slab(-20, -10, 240, 80);
  S.box(0, 8, 0, 38, 38, 110, 'v', true);                      // the column
  S.ball([19, 27, 110 + 14], 14);
  S.ribbon([[52, 27, 112], [52, 27, 16]], { wide: 7, head: 13, col: '--vpa', side: '--vpa-side', lip: [2.5, 2.5] });
  S.ribbon([[140, 46, 14], [214, 46, 14]], { wide: 10, head: 18, lip: [0, 4] });
  S.ball([124, 46, 14], 14);
  return S.svg('A ball resting on top of a tall column with a pale arrow showing the drop, and the same ball rolling fast along the floor with a yellow arrow');
}

/* ── 3 · Where the energy goes. A ball at the top of a curved ramp and its path down (yellow):
   height turns into speed, whatever the shape of the slope. ── */
function conservation(){
  const S = Scene(), L = 200, H = 120, D = 56, z = (x: number) => H*Math.pow(Math.max(0, 1 - x/L), 2.2);
  S.slab(-10, -6, L + 30, D + 12);
  S.ramp(L, D, z);
  const R = 13, path = Array.from({ length: 40 }, (_, i) => { const x = 16 + (L - 22)*i/39; return [x, D*0.55, z(x) + R*0.55]; });
  S.ribbon(path, { wide: 9, head: 16, lip: [0, 4] });
  S.ball([10, D*0.55, z(10) + R], R);
  return S.svg('A ball at the top of a curved ramp with a yellow arrow along the slope to the bottom');
}

/* ── 4 · Power and efficiency. A winch lifting a load over a pulley: the load goes up (yellow) at a
   steady rate; power is how fast the energy goes in. ── */
function power(){
  const S = Scene();
  S.slab(-20, -10, 170, 84);
  S.box(0, 24, 0, 10, 10, 160, 'a');                          // post
  S.box(0, 24, 160, 104, 10, 8, 'a');                         // arm
  S.wheel(96, 34, 156, 9);                                    // pulley
  S.poly([[88, 18, 0.3],[122, 18, 0.3],[122, 50, 0.3],[88, 50, 0.3]], '--vp-right');   // where the load sat
  S.box(14, 40, 0, 40, 28, 26, 'a');                          // winch
  S.wheel(34, 68, 13, 9);                                     // its drum
  S.rope([[34, 68, 22], [87, 34, 156]]);
  S.rope([[105, 34, 156], [105, 34, 84]]);
  S.box(88, 18, 52, 34, 32, 32, 'v', true);                   // the load, lifted off its spot
  S.ribbon([[136, 34, 50], [136, 34, 112]], { wide: 10, head: 18, lip: [3, 3] });
  return S.svg('A winch on the ground pulls a rope over a pulley on a post and lifts a load; a yellow arrow shows the load going up');
}

/** Lesson id → its drawing. */
export const energyDrawings: Record<string, () => Drawing> = {
  'work': work,
  'ke-gpe': keGpe,
  'conservation': conservation,
  'power': power,
};
