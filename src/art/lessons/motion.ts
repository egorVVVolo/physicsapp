// Motion: six drawings, blue.
// The drawings as approved in prototypes/archive/v5-art-motion.html; their code is carried over line for line.
// The Russian notes of the prototype stay there; the comments here say what each drawing shows.
import { Scene, f2, type Drawing } from '../scene.ts';

/* ── 1 · Which way is positive? A track marked like a number line; one ball at zero,
   one arrow each way: the same speed, opposite signs. ── */
function signs(){
  const S = Scene(), W = 230, D = 46;
  S.slab(0, 0, W, D);
  for (let x = 25; x <= W - 25; x += 30) S.poly([[x - 1.2, 9, 0.2],[x + 1.2, 9, 0.2],[x + 1.2, D - 9, 0.2],[x - 1.2, D - 9, 0.2]], x === 115 ? '--a-right' : '--tick');
  S.flatArrow(98, 12, 22, 12, 0.3, { col: '--pa', side: '--pa-side' });
  S.flatArrow(132, 34, 208, 34, 0.3);
  S.ball([115, 23, 15], 15);
  return S.svg('A track marked like a number line, a ball at zero, a pale arrow pointing one way and a yellow arrow the other');
}

/* ── 2 · Reading motion graphs. A v–t graph you can stand on, seen face-on: the area under the line is a
   solid block pushed back in depth (that block is the displacement), the line is its yellow edge,
   a ball rides on top. Oblique depth: (dx, dy) per unit of depth. ── */
function graphs(){
  const S = Scene(), DX = 0.62, DY = -0.5, dep = 26;
  const o = ([x, y]: number[], d = 0) => [x + DX*d, y + DY*d];
  const poly = (list: number[][], fill: string) => S.raw(`<polygon points="${list.map(([x, y]: number[]) => `${f2(x)},${f2(y)}`).join(' ')}" fill="var(${fill})" stroke="var(${fill})" stroke-width=".6" stroke-linejoin="round"/>`, list);
  // axes: two bars with a little depth
  // a bar seen face-on: its front, the top face going back, the right face going back
  const bar = (x: number, y: number, w: number, h: number) => { poly([[x, y], [x + w, y], o([x + w, y], 6), o([x, y], 6)], '--a-top'); poly([[x + w, y], o([x + w, y], 6), o([x + w, y + h], 6), [x + w, y + h]], '--a-right'); poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], '--a-left'); };
  bar(0, -10, 7, 150);          // velocity axis (up the page)
  bar(0, 133, 210, 7);          // time axis
  for (let x = 40; x <= 200; x += 32) poly([[x - 1.2, 140], [x + 1.2, 140], [x + 1.2, 147], [x - 1.2, 147]], '--a-right');
  // the line, in page coordinates (y grows downward): rise, then steady
  const L = [[12, 112], [84, 34], [196, 34]];
  // top strips (back), the right end, then the face
  for (let k = 1; k < L.length; k++) poly([L[k-1], L[k], o(L[k], dep), o(L[k-1], dep)], '--b-top');
  poly([[196, 34], o([196, 34], dep), o([196, 133], dep), [196, 133]], '--b-right');
  poly([[12, 133], ...L, [196, 133]], '--b-left');
  poly([[30, 133], [58, 133], [58, 63], [30, 93]], '--b-band');
  // the yellow edge, then the ball resting on the top strip
  S.raw(`<path d="M${L.map(([x, y]) => `${f2(x + 1.5)} ${f2(y + 4)}`).join('L')}" fill="none" stroke="var(--y-side)" stroke-width="9" stroke-linejoin="round" stroke-linecap="butt"/><path d="M${L.map(([x, y]) => `${f2(x)} ${f2(y)}`).join('L')}" fill="none" stroke="var(--y)" stroke-width="9" stroke-linejoin="round" stroke-linecap="butt"/>`);
  const [bx, by] = o([150, 34], dep*0.5);
  S.raw(`<circle cx="${f2(bx)}" cy="${f2(by - 15)}" r="15" fill="var(--ball)"/><circle cx="${f2(bx - 2)}" cy="${f2(by - 17.2)}" r="12.6" fill="var(--ball-lit)"/><ellipse cx="${f2(bx - 5.7)}" cy="${f2(by - 21)}" rx="3" ry="2.2" transform="rotate(-35 ${f2(bx - 5.7)} ${f2(by - 21)})" fill="var(--ball-hi)"/>`, [[bx - 15, by - 30], [bx + 15, by]]);
  return S.svg('A velocity–time graph seen face-on: the area under the line is a solid block, the line is its yellow edge, a ball rides on top');
}

/* ── 3 · Picking the equation. A car on the road; ahead, its stopping distance as one yellow bar
   cut into four equal parts: twice the speed, four times the distance. ── */
function braking(){
  const S = Scene(), D = 64;
  S.slab(-10, 0, 236, D);
  for (let x = 120; x < 216; x += 30) S.poly([[x, 31, 0.15],[x + 18, 31, 0.15],[x + 18, 33.5, 0.15],[x, 33.5, 0.15]], '--s-mark');
  // the yellow bar first (it lies on the road), the car after: the car stands in front of the bar's start
  const bar = S.flatArrow(112, 32, 214, 32, 0.4, { w: 15, head: 18 });
  for (let k = 1; k < 4; k++){ const [x, y] = bar.at(k/4); S.poly([[x - 1, y - 7.5, 4.45],[x + 1, y - 7.5, 4.45],[x + 1, y + 7.5, 4.45],[x - 1, y + 7.5, 4.45]], '--y-side'); }
  S.box(4, 12, 8, 92, 42, 22, 'b', true);              // body
  S.box(28, 16, 30, 46, 34, 17, 'p');                  // cabin, glass
  S.box(28, 16, 47, 46, 34, 2.5, 'b');                 // roof
  S.box(96, 15, 17, 3, 36, 7, 'p');                    // headlights strip
  S.wheel(24, 54, 11, 11); S.wheel(76, 54, 11, 11);
  return S.svg('A car on a road; ahead of it a yellow bar for its stopping distance, divided into four equal parts');
}

/* ── 4 · Up, stop, down. A ball thrown straight up, caught three times on the way: the arrow shrinks
   by the same amount each time, and at the top there is no arrow at all. ── */
function upStop(){
  const S = Scene();
  S.slab(-20, -20, 88, 88);
  S.box(4, 4, 0, 40, 40, 12, 'b', true);               // the launch pad
  // each arrow starts at the top of its ball and stops short of the next one: 40, then 20, then nothing
  const zs = [36, 100, 150], len = [36, 18, 0], R = 12.5;
  zs.forEach((z, i) => {
    if (len[i]) S.ribbon([[24, 24, z + R + 1], [24, 24, z + R + 1 + len[i]]], { wide: 9, head: 13, lip: [3, 3] });
    S.ball([24, 24, z], R, i < 2);
  });
  return S.svg('A ball thrown straight up from a pad, shown at three heights; its upward arrow gets shorter and there is none at the top');
}

/* ── 5 · Splitting a vector. A crate pulled at an angle by a yellow arrow; two pale arrows, along the
   ground and straight up, add up to it tip to tail. ── */
function splitting(){
  const S = Scene(), a = 36*Math.PI/180, F = 112, y = 40, x0 = 66, z0 = 22;
  S.slab(-10, 0, 220, 76);
  S.box(16, 20, 0, 50, 40, 44, 'b', true);
  const xe = x0 + F*Math.cos(a), ze = z0 + F*Math.sin(a);
  S.ribbon([[x0, y, z0], [xe, y, z0]], { wide: 7, head: 14, col: '--pa', side: '--pa-side', lip: [0, 3] });
  S.ribbon([[xe, y, z0], [xe, y, ze]], { wide: 7, head: 14, col: '--pa', side: '--pa-side', lip: [2.5, 2.5] });
  S.ribbon([[x0, y, z0], [xe, y, ze]], { wide: 10, head: 19, lip: [2, 4] });
  return S.svg('A crate pulled by a yellow arrow at an angle; two pale arrows along the ground and straight up add up to it');
}

/** The throw drawn in "Two motions at once": a block H tall, a ball of radius R leaving it at VX, falling with g = 1 per tick². */
export const FLIGHT = { W: 58, D: 58, H: 84, R: 16, VX: 9.2 };
/** Where the picture shows the ball, in ticks after it leaves: 0.47 of the way to the floor. */
export const TIME_IN_PICTURE = 0.47 * Math.sqrt(2 * (FLIGHT.H + FLIGHT.R - 12));
/** The ball's centre in the scene after `t` ticks. */
export function flightPoint(t: number): number[] {
  'worklet';
  return [FLIGHT.W + FLIGHT.R * 0.2 + FLIGHT.VX * t, FLIGHT.D / 2, FLIGHT.H + FLIGHT.R - 0.5 * t * t];
}
/** The picture without its ball, for the map, where the ball flies to its place. */
export const projectilesNoBall = () => projectiles(false);

/* ── 6 · Two motions at once (the 1b reference). ── */
function projectiles(withBall = true){
  const { W, D, H, R, VX } = FLIGHT;
  const S = Scene(), TL = Math.sqrt(2*(H + R - 12)), at = (t: number) => flightPoint(t);
  S.slab(-14, -10, W + VX*TL + 40, D + 20);
  S.box(0, 0, 0, W, D, H, 'b', true);
  S.ribbon(Array.from({ length: 49 }, (_, i) => at(TL*i/48)));
  if (withBall) S.ball(at(TIME_IN_PICTURE), R);   // the ball leaves the viewBox as it is: it is well inside
  return S.svg('A ball flies off the edge of a block along a curved path down to the floor');
}

/** Lesson id → its drawing. */
export const motionDrawings: Record<string, () => Drawing> = {
  'vectors-signs': signs,
  'motion-graphs': graphs,
  'suvat': braking,
  'up-stop-down': upStop,
  'resolving': splitting,
  'projectiles': projectiles,
};

export function instrument(kind: 'train' | 'position' | 'cycle' | 'workout'): Drawing {
  const s = Scene();
  s.slab(0, 0, 220, 56);
  if (kind === 'train') {
    s.box(25, 10, 12, 150, 36, 45, 'b');
    for (const x of [37,73,109,145]) s.box(x, 45, 28, 17, 2, 20, 'p');
    for (const x of [47,151]) s.wheel(x, 46, 11, 12);
  } else if (kind === 'cycle') {
    for (const x of [57,139]) s.wheel(x, 27, 24, 23);
    s.ribbon([[57,27,24],[85,27,55],[98,27,24],[124,27,57],[139,27,24]], {wide:5,head:3});
  } else {
    s.ribbon([[16,22,12],[74,22,20],[122,22,kind==='workout'?62:41],[194,22,86]], {wide:8,head:14});
    s.ball([122,22,kind==='workout'?62:41],9);
  }
  return s.svg({train:'A railway carriage with four windows seen from a moving frame',cycle:'A track bicycle with two wheels and a triangular frame on the course track',position:'A rising position trace with a marker on the curve',workout:'An instrument plotting a measured journey from its samples'}[kind]);
}
