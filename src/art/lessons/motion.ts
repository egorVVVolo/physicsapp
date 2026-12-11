// Motion: compact physics objects for the map and lesson previews.
import { Scene, f2, iso, type Drawing } from '../scene.ts';
import { positionRecorder, signedAreas, timingCart, trainWindow } from './motionInstruments.ts';

/** A detour along two sides of the track and its straight displacement. */
function route() {
  const s = Scene();
  s.slab(0, 0, 172, 120);
  const a = [18, 19, 1], b = [147, 19, 1], c = [147, 97, 1];
  const path = [a, b, c].map(p => iso(p).map(f2).join(' ')).join('L');
  s.raw(`<path d="M${path}" fill="none" stroke="var(--enamel)" stroke-width="13" stroke-linejoin="round"/>`);
  s.flatArrow(a[0], a[1], c[0], c[1], 1, { w: 15, head: 21 });
  for (const [x, y] of [a, b, c].map(iso)) {
    s.raw(`<ellipse cx="${f2(x)}" cy="${f2(y)}" rx="9" ry="6" fill="var(--paper)" stroke="var(--cobalt)" stroke-width="4"/>`);
  }
  return s.svg('A blue route around a bend and a shorter yellow displacement arrow joining the same endpoints');
}

/* ── Constant acceleration. A car on the road; ahead, its stopping distance as one yellow bar
   cut into four equal parts: twice the speed, four times the distance. ── */
function braking(){
  const S = Scene(), D = 64;
  S.slab(-10, 0, 236, D);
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

/* ── Measuring g. Three equal-time observations of a ball released from rest.
   The gaps grow 1:3. A ruler and landing pad establish this as the drop practical. ── */
function dropRig(){
  const S = Scene(), z0 = 156, y = 33, x = 26, r = 11;
  S.slab(-18, -12, 118, 79);
  S.box(56, 20, 0, 15, 11, z0 + r, 'b');
  const ticks = [20, 40, 60, 80, 100, 120, 140, 160].map(z => {
    const wide = z % 40 === 0 ? 13 : 7;
    return [iso([57,31.2,z]),iso([57+wide,31.2,z])];
  });
  S.raw(`<path d="${ticks.map(([a,b]) => `M${a.map(f2).join(' ')}L${b.map(f2).join(' ')}`).join('')}" stroke="var(--p-top)" stroke-width="2.6"/>`,ticks.flat());
  S.box(15, 20, 0, 27, 24, 6, 'a'); // landing pad
  S.box(22, 23, z0+r, 39, 20, 7, 'a'); // release head
  [z0,z0-24,z0-96].forEach((z,i) => S.ball([x,y,z],r,i===1));
  S.ribbon([[4,y,z0-9],[4,y,z0-68],[4,y,z0-83]], {wide:8,head:15,lip:[3,3]});
  return S.svg('A free-fall measuring rig: a ball released from rest beside a ruler, with three equal-time positions getting farther apart as it falls');
}

/* ── Splitting a vector. A crate pulled at an angle by a yellow arrow; two pale arrows, along the
   ground and straight up, add up to it tip to tail. ── */
function splitting(){
  const S = Scene(), a = 36*Math.PI/180, F = 112, y = 40, x0 = 66, z0 = 22;
  S.slab(-10, 0, 220, 76);
  S.box(16, 20, 0, 50, 40, 44, 'b', true);
  const xe = x0 + F*Math.cos(a), ze = z0 + F*Math.sin(a);
  // The scene's general ribbon samples curved paths. Supply its exact neck
  // for each straight component so it never rounds past the shared tip.
  const tail = [x0, y, z0], elbow = [xe, y, z0], tip = [xe, y, ze];
  const arrow = (from: number[], to: number[], head: number, resultant = false) => {
    const [x1, y1] = iso(from), [x2, y2] = iso(to);
    const fraction = head / Math.hypot(x2 - x1, y2 - y1);
    const neck = to.map((v, i) => v - (v - from[i]) * fraction);
    const style = resultant ? { wide: 10 } : { wide: 7, col: '--pa', side: '--pa-side' };
    S.ribbon([from, neck, to], { ...style, head, lip: [0, 2] });
  };
  arrow(tail, elbow, 14);
  arrow(elbow, tip, 14);
  arrow(tail, tip, 19, true);
  return S.svg('A crate pulled by a yellow arrow at an angle; two pale arrows along the ground and straight up add up to it');
}

/** The two balls start from rest vertically; only one has horizontal speed. */
export const FLIGHT = { W: 68, D: 24, H: 126, R: 10, VX: 5 };
export const TIME_IN_PICTURE = Math.sqrt(2 * FLIGHT.H);

export function flightPoint(t: number, dropped = false): number[] {
  'worklet';
  const dx = dropped ? -25 : FLIGHT.VX * t;
  return [FLIGHT.W + dx, FLIGHT.D, FLIGHT.H + FLIGHT.R - 0.5 * t * t];
}

// Turn the x axis across the viewer, not towards them. The equal and opposite
// offsets cancel the vertical component that an isometric x axis would add.
function flightPose(t: number, dropped = false): number[] {
  'worklet';
  const [x, y, z] = flightPoint(t, dropped);
  return [x, y - (x - FLIGHT.W), z];
}

export function flightScreenPoint(t: number, dropped = false): number[] {
  'worklet';
  return iso(flightPose(t, dropped));
}

export const projectilesNoBall = () => projectiles(false);

function projectiles(withBall = true) {
  const s = Scene();
  const start = flightScreenPoint(0);
  const end = flightScreenPoint(TIME_IN_PICTURE);
  const dx = end[0] - start[0];
  const h = FLIGHT.H;
  const r = FLIGHT.R;
  // Everything in the apparatus is fixed relative to the release point.
  // Reserve the entire field even when both foreground balls are animated.
  s.raw(`<g transform="translate(${f2(start[0])} ${f2(start[1])})">
    <path d="M-78 ${h+11}l14-10h218v11l-14 8H-78z" fill="var(--rim)"/>
    <path d="M-78 ${h+10}l14-9h218l-14 9z" fill="var(--rail)"/>
    <path d="M-78 ${h+10}h218v10H-78z" fill="var(--lip)"/>
    <path d="M-76 -19h15v155h-15z" fill="var(--cobalt)"/>
    <path d="M-76 -19h9v155h-9z" fill="var(--enamel)"/>
    <path d="M-81 127h19l6 9h-25zM-79 -19h60v9h-60z" fill="var(--iron)"/>
    <path d="M-79 -19l6-5h60l-6 5zM-19 -19l6-5v9l-6 5z" fill="var(--steel)"/>
    <path d="M-50 -17h14v10h-14z" fill="var(--y)"/>
    <path d="M-28 10h28v8h-28zM-28 -16h8v26h-8z" fill="var(--enamel)"/>
    <path d="M-20 10l5-4h15v4zM-28 -16h8l6-4h-8z" fill="var(--sky)"/>
    <path d="M0 0Q${f2(dx/2)} 0 ${f2(dx)} ${h}" stroke="var(--y)" stroke-width="5" fill="none"/>
  </g>`, [[start[0]-81, start[1]-24], [start[0]+154, end[1]+20]]);
  // The dotted observations are simultaneous pairs; neither lane has a
  // separate animation clock. Keep each gap by sampling the same model.
  for (let i = 0; i <= 3; i++) {
    const t = TIME_IN_PICTURE * i / 3;
    const [x, y] = flightScreenPoint(t, true);
    const [u] = flightScreenPoint(t);
    if (i > 1) s.raw(`<path d="M${f2(x)} ${f2(y)}H${f2(u)}" stroke="var(--rim)" stroke-width="1.8" stroke-dasharray="4 5"/>`);
    s.raw(`<circle cx="${f2(x)}" cy="${f2(y)}" r="5" fill="var(--enamel)"/>`);
    s.raw(`<circle cx="${f2(u)}" cy="${f2(y)}" r="5" fill="var(--enamel)"/>`);
  }
  if (withBall) {
    s.ball(flightPose(TIME_IN_PICTURE, true), r);
    s.ball(flightPose(TIME_IN_PICTURE), r);
  }
  return s.svg('Two balls released at once: the dropped ball and the horizontally launched ball reach matching heights at equal time intervals');
}

/** The outline retains its original art keys, including the former bicycle. */
export const motionDrawings: Record<string, () => Drawing> = {
  cycle: timingCart,
  'vectors-signs': route,
  position: positionRecorder,
  'motion-graphs': signedAreas,
  train: trainWindow,
  suvat: braking,
  'up-stop-down': dropRig,
  resolving: splitting,
  projectiles,
  workout: workoutSheet,
};

function workoutSheet(){
  const S = Scene(), z=8.2;
  S.box(-6,-5,0,124,94,5,'b',true);
  S.box(0,0,5,111,83,3,'p');
  S.box(-2,28,8,16,28,4,'a'); // clipboard clip
  // Three blank tasks and a pencil, not a checkmark that appears to award gold on a locked puck.
  for(const x of [37,58,79]){
    S.poly([[x,13,z],[x+12,13,z],[x+12,25,z],[x,25,z]],'--b-right');
    S.poly([[x+2,35,z],[x+9,35,z],[x+9,67,z],[x+2,67,z]],'--a-right');
  }
  const [px,py]=iso([92,35,11]);
  S.raw(`<g transform="translate(${f2(px)} ${f2(py)}) rotate(-26)"><path d="M0 0h32v6H0z" fill="var(--y-side)"/><path d="M0 -1h32v4H0z" fill="var(--y)"/><path d="M32 -1l9 3-9 4z" fill="var(--a-right)"/></g>`);
  return S.svg('A clipboard for the mixed Motion workout: three answer rows with a short yellow pencil beside them');
}
