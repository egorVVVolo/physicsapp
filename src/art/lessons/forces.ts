// Forces: four drawings, violet.
// The drawings as approved in prototypes/archive/v5-art-forces.html; their code is carried over line for line.
// The Russian notes of the prototype stay there; the comments here say what each drawing shows.
import { Scene, type Drawing } from '../scene.ts';

/* ── 1 · Drawing the forces. A crate on its own, every force an arrow from it: the floor's push up,
   its weight down, friction back, the rope's pull forward and up (the yellow one). ── */
function freeBody(){
  const S = Scene(), A = { wide: 8, head: 14, col: '--vpa', side: '--vpa-side', lip: [2.5, 3] }, c = 28;
  S.ribbon([[c, c, 2], [c, c, -46]], A);                         // weight, behind the crate
  S.ribbon([[c, c, c], [-62, c, c]], A);                         // friction, going back
  S.box(0, 0, 0, 56, 56, 56, 'v', true);
  S.ribbon([[c, c, 56], [c, c, 104]], A);                        // the floor's push
  const a = Math.PI/6;
  S.ribbon([[56, c, c], [56 + 72*Math.cos(a), c, c + 72*Math.sin(a)]], { wide: 10, head: 18, lip: [2, 4] });
  return S.svg('A crate on its own with four force arrows: up, down, back, and a yellow pull forward and up');
}

/* ── 2 · Force and acceleration. A trolley pulled by a steady force, caught at equal time steps:
   the gaps grow 1 : 3, so its speed grows steadily. ── */
function fma(){
  const S = Scene(), y = 10, w = 54, d = 36, h = 20;
  // equal time steps from rest: positions 0, 1, 4 (× 58): the gaps go 1 : 3
  S.slab(-14, 0, 370, 58);
  S.trolley(0, y, w, d, h, true);
  S.trolley(58, y, w, d, h, true);
  S.trolley(232, y, w, d, h);
  S.ribbon([[232 + w + 2, y + d/2, 20], [350, y + d/2, 20]], { wide: 10, head: 18, lip: [0, 4] });
  return S.svg('A trolley pulled by a yellow arrow, shown at three equal time steps; the gaps between them grow');
}

/* ── 3 · The push from the floor. A lift with scales on its floor and a block on the scales;
   the lift speeds up upwards (yellow), and the scales read more. ── */
function lift(){
  const S = Scene();
  S.box(-6, -6, -8, 126, 106, 8, 'vp');                     // floor
  S.box(-6, -6, 0, 126, 6, 112, 'vp');                     // back wall
  S.box(-6, 0, 0, 6, 100, 112, 'vp');                      // side wall
  S.ribbon([[104, 14, 10], [104, 14, 104]], { wide: 10, head: 18, lip: [3, 3] });   // the lift speeds up upwards
  S.box(16, 30, 0, 68, 56, 11, 'a');                       // scales
  S.poly([[60, 76, 11.2],[80, 76, 11.2],[80, 83, 11.2],[60, 83, 11.2]], '--tyre');      // its display
  S.poly([[63, 78, 11.4],[74, 78, 11.4],[74, 81, 11.4],[63, 81, 11.4]], '--y');
  S.box(26, 34, 11, 46, 38, 46, 'v', true);                // the block
  return S.svg('A lift with bathroom scales on its floor and a block on the scales; a yellow arrow shows the lift speeding up upwards');
}

/* ── 4 · Falling through air. A paper case at its top speed: air drag up (yellow) exactly as long as
   its weight down, with the air streaming past. ── */
function falling(){
  const S = Scene();
  const air = { wide: 3.5, tip: false, col: '--air', side: '--air', lip: [0, 0] };
  // streaks of air rushing up past the case, spread wide so the drawing sits well in a wide frame
  [[-70, 30, -34, 6], [-44, -60, 0, 44], [62, 40, -40, -6], [44, -56, 20, 62], [-30, 74, 10, 50], [80, -10, -10, 30]].forEach(([x, y, z0, z1]) => S.ribbon([[x, y, z0], [x, y, z1]], air));
  // weight down and drag up, the same length: the forces balance, the speed stays the same
  S.ribbon([[0, 0, -8], [0, 0, -50]], { wide: 10, head: 16, col: '--vpa', side: '--vpa-side', lip: [3, 3] });
  S.cone(0, 0, 0, 27, 37, 32);
  S.ribbon([[0, 0, 36], [0, 0, 78]], { wide: 10, head: 16, lip: [3, 3] });
  return S.svg('A paper baking case falling at its top speed: a yellow drag arrow up as long as the pale weight arrow down, air streaming past');
}

/** Lesson id → its drawing. */
export const forcesDrawings: Record<string, () => Drawing> = {
  'free-body': freeBody,
  'f-ma': fma,
  'normal-reaction': lift,
  'terminal-velocity': falling,
};
