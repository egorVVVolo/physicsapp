// Which misconception each wrong answer stands for: ids from the banks in docs/LESSON_FRAMEWORK.md, sections 12–12g.
// The memory model (src/practice/memory.ts) uses them: the same mistake in two lessons is a weak spot.
// One line per question: 'lessonId/screenId' (exam parts: 'lessonId/screenId.partId') → "pickId:ID pickId:ID".
// pickId is an option, chip, sort item or graph id; for "find the mistake" screens it is the wrong line, and any
// other line picked by mistake counts as the same slip. Only answers that plainly show a mistake are tagged.
import type { ExamPart, Lesson, Screen } from './types.ts';

export const MISTAKES: Record<string, string> = {
  // Motion
  'vectors-signs/quantities': 'distance:K-DIST-DISP displacement:K-DIST-DISP speed:K-SPEED-VEL velocity:K-SPEED-VEL',
  'vectors-signs/avg-velocity': 'path:K-DIST-DISP plus:K-SIGN-CONV first:K-POINT-INTERVAL second:K-POINT-INTERVAL',
  'vectors-signs/working': 'rule:K-DIST-DISP',
  'vectors-signs/flip': 'same:K-SIGN-CONV speed:K-SPEED-VEL',
  'vectors-signs/bearing': 'from-east:X-TRIG',
  'vectors-signs/hook-again': 'A:K-DIST-DISP',
  'vectors-signs/transfer': 'lift:K-DIST-DISP lap:K-DIST-DISP ball:K-DIST-DISP',
  'vectors-signs/river': 'added:K-SCALAR-VEC subtracted:K-SCALAR-VEC',
  'vectors-signs/bounce': 'signs:K-SIGN-CONV',
  'vectors-signs/brake-sign': 'slow:K-ACC-DIR west:K-ACC-DIR',
  'vectors-signs/half-lap.a': 'swap:K-DIST-DISP path:K-DIST-DISP same:K-DIST-DISP',
  'vectors-signs/half-lap.b': 'half:K-DIST-DISP radius:X-RADIUS',
  'motion-graphs/area-b': 'height:K-SLOPE-HEIGHT',
  'motion-graphs/strip': 'end:K-POINT-INTERVAL a:K-SLOPE-HEIGHT',
  'motion-graphs/tangent': 'far:K-SLOPE-HEIGHT acc:K-SLOPE-HEIGHT',
  'motion-graphs/hook-again': 'level:K-SLOPE-HEIGHT',
  'motion-graphs/transfer': 'st-cross:K-SLOPE-HEIGHT vt-cross:K-SLOPE-HEIGHT gradient:K-SLOPE-HEIGHT',
  'motion-graphs/below-axis': 'ignore:K-AREA-SIGN',
  'suvat/brake-a': 'vuat:K-SUVAT-PICK sut:K-SUVAT-PICK suvt:K-SUVAT-PICK aPlus:K-SIGN-CONV',
  'suvat/time': 'sut:K-SUVAT-PICK v2as:K-SUVAT-PICK suvt:K-SUVAT-PICK',
  'suvat/hook-again': 'twice:K-BRAKE-LINEAR',
  'suvat/train': 'vuat:K-SUVAT-PICK sut:K-SUVAT-PICK v2as:K-SUVAT-PICK rest:K-HIDDEN-KNOWN',
  'suvat/root': 'pick:K-ROOT-PICK',
  'suvat/limit': 'half:K-BRAKE-LINEAR',
  'suvat/driver.b': 'aPlus:K-SIGN-CONV',
  'up-stop-down/top': 'up:K-ACC-DIR zero:K-TOP-ZERO-A',
  'up-stop-down/height': 'sut:K-SUVAT-PICK vuat:K-SUVAT-PICK aUp:K-SIGN-CONV uDown:K-SIGN-CONV',
  'up-stop-down/roots': 'unsigned:K-ROOT-PICK back:K-ROOT-PICK sum:K-ROOT-PICK',
  'up-stop-down/vt': 'A:K-SPEED-VEL',
  'up-stop-down/hook-again': 'minus-u2:K-SIGN-CONV from-rest:K-RELEASE-REST added:C-ADD-SPEED',
  'up-stop-down/cliff': 'aUp:K-SIGN-CONV zero:K-HIDDEN-KNOWN',
  'up-stop-down/sign': 'a:K-SIGN-CONV',
  'up-stop-down/drone': 'rest:K-RELEASE-REST',
  'resolving/forward': 'sin:X-TRIG vertical:X-TRIG',
  'resolving/jobs': 'fifty:X-TRIG eightysix:X-TRIG',
  'resolving/kite': 'cos:X-TRIG',
  'resolving/along': 'cos:X-TRIG all:W-WHOLE',
  'resolving/climb': 'vertical:X-TRIG',
  'resolving/skier': 'next:X-TRIG',
  'resolving/components-true': 'numbers:K-SCALAR-VEC sin:X-TRIG',
  'resolving/ramp.a': 'whole:W-WHOLE',
  'resolving/ramp.b': 'other:X-TRIG weight:W-WHOLE',
  'projectiles/race': 'a:K-PROJ-TIME b:K-PROJ-TIME',
  'projectiles/fall-time': 'sideways:K-PROJ-TIME',
  'projectiles/vy': 'C:K-RELEASE-REST',
  'projectiles/flight-time': 'sideways:K-PROJ-TIME',
  'projectiles/stone-sideways': 'A:K-PROJ-HORIZ-A C:K-PROJ-HORIZ-A',
  'projectiles/package': 'ahead:K-PROJ-HORIZ-A behind:K-PROJ-HORIZ-A release:K-PROJ-HORIZ-A',
  'projectiles/golf.a': 'other:X-TRIG cos:X-TRIG',
  'projectiles/golf.b': 'other:X-TRIG',

  // Forces
  'free-body/forces': 'push:F-BY-NOT-ON tug:F-BY-NOT-ON',
  'free-body/motion': 'forward:F-MOTION-FORCE',
  'free-body/wall': 'up:F-SMOOTH-DIR',
  'free-body/friction': 'whole:F-FRICTION-WHOLE sin:X-TRIG zero:F-FRICTION-WHOLE',
  'free-body/normal': 'plus:F-N-EQUALS-W cos:X-TRIG vertical:X-TRIG',
  'free-body/hook-again': 'moving:F-MASS-WEIGHT',
  'free-body/table': 'pressing:F-BY-NOT-ON earth:F-BY-NOT-ON',
  'free-body/pole': 'vertical:X-TRIG',
  'free-body/ice': 'left:F-FBD-MOTION right-way:F-FBD-MOTION',
  'free-body/ladder-card.a': 'ladder:F-SMOOTH-DIR down:F-SMOOTH-DIR',
  'free-body/ladder-card.b': 'other:X-TRIG mass:F-MASS-WEIGHT',
  'f-ma/first-a': 'pull:F-APPLIED-NOT-RESULTANT weight:F-MASS-WEIGHT weightKg:F-MASS-WEIGHT',
  'f-ma/lab-a': 'trolley-only:F-PART-MASS by-weight:F-MASS-WEIGHT',
  'f-ma/lab-graph': 'A:F-MOTION-FORCE',
  'f-ma/hook-again': 'mass:F-MASS-WEIGHT',
  'f-ma/rocket': 'sum:F-WEIGHT-FORGOT half:F-MASS-WEIGHT',
  'f-ma/puck': 'forward:F-MOTION-FORCE friction:F-MOTION-FORCE',
  'normal-reaction/slowing': 'longer:K-ACC-DIR',
  'normal-reaction/calc': 'minus:K-SIGN-CONV down:K-SIGN-CONV weight:F-N-EQUALS-W',
  'normal-reaction/hook-again': 'mass:F-MASS-WEIGHT',
  'normal-reaction/pair-sort': 'floor:F-PAIR earth:F-PAIR rest:F-PAIR lamp:F-PAIR book:F-PAIR',
  'normal-reaction/down-slow': 'down:K-ACC-DIR',
  'normal-reaction/scales-sort': 'press:F-BY-NOT-ON push:F-BY-NOT-ON',
  'normal-reaction/free-fall': 'weight:F-N-EQUALS-W',
  'normal-reaction/passenger.a': 'up:K-ACC-DIR',
  'normal-reaction/passenger.b': 'up:K-SIGN-CONV weight:F-N-EQUALS-W',
  'terminal-velocity/start-a': 'zero:F-START-SLOW less:F-START-SLOW',
  'terminal-velocity/chute-dir': 'down:F-CHUTE-UP zero:F-TERMINAL-NO-FORCE up-moving:F-CHUTE-UP',
  'terminal-velocity/peak': 'sum:F-WEIGHT-FORGOT free:F-MASS-WEIGHT',
  'terminal-velocity/vt-build': 'square:X-ROOT weightKg:F-MASS-WEIGHT',
  'terminal-velocity/cyclist': 'linear:F-DRAG-LINEAR',
  'terminal-velocity/shuttle.a': 'grams:X-UNITS',

  // Momentum and moments
  'momentum/first-p': 'm-over-v:P-UNIT newton:P-UNIT v-over-m:P-UNIT',
  'momentum/heavy-fast': 'cricket:P-SPEED-ONLY',
  'momentum/stop-build': 'flipped:K-SIGN-CONV wrongway:K-SIGN-CONV',
  'momentum/head-on': 'plusC:K-SIGN-CONV',
  'momentum/dropped-sign': 'v:K-SIGN-CONV',
  'momentum/skaters': 'plusB:K-SIGN-CONV',
  'momentum/drop-error': 'p:P-UNIT',
  'momentum/tennis': 'speeds:K-SIGN-CONV',
  'momentum/rebound.a': 'plus:K-SIGN-CONV minus:K-SIGN-CONV grams:X-UNITS',
  'collisions/bounce': 'sign:K-SIGN-CONV a-speed:P-SPEED-KEPT',
  'collisions/ramp': 'ramp:P-ALWAYS puck:P-ALWAYS',
  'collisions/head-on': 'average:P-SPEED-KEPT one:P-ONE-MASS',
  'collisions/hook-again': 'averaged:P-SPEED-KEPT sizes:K-SIGN-CONV',
  'collisions/wagons': 'half:P-SPEED-KEPT',
  'collisions/gliders': 'before:K-SIGN-CONV',
  'collisions/falling': 'conserved:P-ALWAYS',
  'collisions/release.a': 'plus:K-SIGN-CONV total:P-ONE-MASS',
  'collisions/release.b': 'both:P-TOTAL-SIZES',
  'moments/tom': 'cm:X-UNITS divided:M-UNIT unit:M-UNIT',
  'moments/pole-x': 'along:M-POINT',
  'moments/pole-error': 'x:M-POINT',
  'moments/bar': 'added:M-SENSE bigger:M-BIG-FORCE',
  'moments/hook-again': 'point:M-POINT cos:X-TRIG',
  'moments/transfer': 'angle:M-POINT edge:M-THROUGH',
  'moments/pedal': 'length:M-POINT sin:X-TRIG',
  'moments/wheel': 'cancel:M-CANCEL',
  'moments/bolt.a': 'other:X-TRIG',
  'balance/box': 'weights:B-SAME-SIDE minus:B-SAME-SIDE before:B-SAME-SIDE',
  'balance/beam-cg': 'pivot:B-SELF-WEIGHT long:B-SELF-WEIGHT',
  'balance/beam': 'fromEnd:B-END longPart:B-SELF-WEIGHT',
  'balance/painter': 'far:B-END',
  'balance/painter-left': 'same:B-SHARED forgot:B-SELF-WEIGHT',
  'balance/hook-again': 'same:B-EQUAL-WEIGHT handle:B-EQUAL-WEIGHT flipped:B-INVERSE',
  'balance/moment-about': 'through:M-THROUGH left:M-THROUGH',
  'balance/any': 'support:B-ONE-POINT cg:B-ONE-POINT',
  'balance/trestles.a': 'far:B-END',

  // Energy
  'work/mover': 'zero:W-RESULTANT divided:W-UNIT weight:W-WEIGHT',
  'work/which': 'wall:W-EFFORT tray:W-EFFORT',
  'work/ramp-error': 'ds:W-WEIGHT',
  'work/hook-again': 'sin:X-TRIG whole:W-WHOLE weight:W-WEIGHT',
  'work/transfer': 'lots:W-EFFORT',
  'work/work-sort': 'hold:W-EFFORT',
  'work/stairs.a': 'across:W-WEIGHT along:W-WEIGHT weightKg:F-MASS-WEIGHT',
  'ke-gpe/ke10': 'halfMv:X-ROOT momentum:E-MOMENTUM noHalf:X-HALF',
  'ke-gpe/ek-graph': 'A:E-LINEAR',
  'ke-gpe/car-park': 'ramps:W-WEIGHT weightKg:F-MASS-WEIGHT',
  'ke-gpe/van': 'heavier:E-MASS-HEIGHT double:E-MASS-HEIGHT',
  'ke-gpe/hook-again': 'diff:E-FINAL end:E-FINAL first:E-FINAL',
  'ke-gpe/cricket': 'p:E-MOMENTUM grams:X-UNITS',
  'ke-gpe/serve.a': 'grams:X-UNITS',
  'ke-gpe/serve.b': 'grams:X-UNITS',
  'conservation/drop': 'noHalf:X-HALF noRoot:X-ROOT',
  'conservation/slide': 'length:C-HEIGHT-DIST weightKg:F-MASS-WEIGHT',
  'conservation/hook-again': 'drop:C-START add:C-ADD-SPEED dropped:C-START',
  'conservation/forgot': 'all:C-START',
  'conservation/skater': 'cancel:X-HALF',
  'conservation/ramps': 'steep:C-DIRECTION gentle:C-DIRECTION',
  'conservation/freewheel.a': 'weightKg:F-MASS-WEIGHT road:C-HEIGHT-DIST',
  'conservation/freewheel.b': 'height:C-HEIGHT-DIST gpe:C-LOST',
  'power/per-second': 'force:P-NOT-RATE zero:P-STEADY fOverV:P-F-V',
  'power/winch': 'weightKg:F-MASS-WEIGHT',
  'power/efficient': 'heat:EFF-WASTED',
  'power/p-graph': 'A:P-ONE-FACTOR C:P-ONE-FACTOR',
  'power/hook-again': 'divide:P-F-V oldF:P-ONE-FACTOR oldV:P-ONE-FACTOR',
  'power/car': 'input:EFF-DIRECTION kmh:X-UNITS',
  'power/crane.a': 'weightKg:F-MASS-WEIGHT',
  'power/crane.b': 'heat:EFF-WASTED',

  // Fluids
  'density-upthrust/volume': 'times:D-UPSIDE upside:D-UPSIDE gcm3:X-UNITS',
  'density-upthrust/weigh': 'steel:U-BODY mass:U-MASS weight:U-BODY times:D-UPSIDE',
  'density-upthrust/balloon': 'helium:U-BODY litres:X-UNITS',
  'density-upthrust/hook-again': 'sum:F-VOLUME',
  'density-upthrust/forces': 'boat:F-FULL sub:F-FULL',
  'density-upthrust/ice.a': 'ice:F-VOLUME',
  'viscosity/heavier': 'twice:V-SIZE-LINEAR four:V-SIZE-LINEAR',
  'viscosity/lab': 'diameter:X-RADIUS weight:V-NO-UPTHRUST cm:X-UNITS cmAsM:X-UNITS',
  'viscosity/hook-again': 'same:V-DRAG-SIZE twice:V-SIZE-LINEAR eight:V-DRAG-SIZE',
  'viscosity/castor': 'diameter:X-RADIUS cm:X-UNITS',
  'viscosity/stokes-sort': 'cricket:V-ANY water:V-ANY diver:V-ANY',
  'viscosity/bubble': 'dragUp:V-DRAG-UP noDrag:V-DRAG-UP',
  'viscosity/fall-method.b': 'weight:V-NO-UPTHRUST diameter:X-RADIUS',

  // Materials
  'hooke/stiffness': 'length:H-LENGTH flipped:H-UPSIDE timesG:F-MASS-WEIGHT lengthM:H-LENGTH cm:X-UNITS',
  'hooke/pull': 'half:H-SHARE',
  'hooke/error': 'ext:H-LENGTH',
  'hooke/hook-again': 'whole:H-MATERIAL halfLoad:H-SHARE cm:X-UNITS',
  'hooke/lines': 'A:H-SOFTER B:H-MATERIAL',
  'hooke/transfer': 'same:H-MATERIAL',
  'hooke/launcher': 'newLength:H-LENGTH oldLength:H-LENGTH',
  'hooke/pair-error': 'k:H-ONE-LOAD',
  'hooke/coils': 'same:H-MATERIAL',
  'young/strain': 'noLength:Y-STRAIN-DX mixed:X-UNITS upside:Y-STRAIN-DX',
  'young/stress': 'noQuarter:X-RADIUS square:Y-PI timesG:F-MASS-WEIGHT radius:X-RADIUS mm:X-UNITS',
  'young/young': 'ext:Y-STRAIN-DX length:Y-STRAIN-DX extM:Y-STRAIN-DX quarterStress:X-RADIUS',
  'young/error': 'area:X-RADIUS',
  'young/long-thin': 'smallE:Y-LONG-THIN noStrain:Y-LONG-THIN',
  'young/gradient': 'radius:X-RADIUS perMm:X-UNITS',
  'young/hook-again': 'timesG:F-MASS-WEIGHT areaA:Y-WIDTH',
  'young/extension': 'mm2:X-UNITS cm:X-UNITS timesG:F-MASS-WEIGHT',
  'young/halved': 'object:Y-MATERIAL-K',
  'young/steel-wire.a': 'radius:X-RADIUS timesG:F-MASS-WEIGHT',
  'young/steel-wire.b': 'ext:Y-STRAIN-DX extM:Y-STRAIN-DX quarterStress:X-RADIUS',
  'material-graphs/load': 'radius:X-RADIUS noPi:Y-PI mm2:X-UNITS',
  'material-graphs/hook-again': 'cm:X-UNITS',
  'material-graphs/breaking': 'radius:X-RADIUS mm:X-UNITS mpa:X-UNITS',
  'material-graphs/copper-wire.a': 'mpa:X-UNITS',
  'strain-energy/energy': 'full:X-HALF cm:X-UNITS',
  'strain-energy/softer': 'B:H-SOFTER',
  'strain-energy/error': 'energy:X-HALF',
  'strain-energy/stretch': 'cm:X-UNITS perCm:X-UNITS cmAsM:X-UNITS',
  'strain-energy/wire-error': 'sum:X-UNITS',
  'strain-energy/ball-up.a': 'cm:X-UNITS perCm:X-UNITS',
  'strain-energy/ball-up.b': 'grams:X-UNITS',
};

type Pickable = { id: string; correct?: true; wrong?: true; mistake?: string };
type Lists = { kind?: string; options?: Pickable[]; chips?: Pickable[]; boxes?: Record<string, string>; choose?: { options: Pickable[] }; lines?: Pickable[]; items?: Pickable[]; graphs?: Pickable[]; build?: Lists };

/**
 * The wrong answers of a screen (or exam part) that can carry a mistake: wrong options and graphs, chips that belong
 * in no box, the wrong line of "find the mistake", and every item of a sort (each can be put in the wrong bin).
 */
export function pickables(x: Screen | ExamPart): Pickable[] {
  const o = x as unknown as Lists;
  const wrongOnes = (list: Pickable[] = []) => list.filter((p) => !p.correct);
  const spare = (b?: Lists) => {
    const used = new Set(Object.values(b?.boxes ?? {}));
    return (b?.chips ?? []).filter((c) => !used.has(c.id));
  };
  return [...wrongOnes(o.options), ...wrongOnes(o.choose?.options), ...wrongOnes(o.graphs), ...spare(o), ...spare(o.build), ...(o.lines ?? []).filter((l) => l.wrong), ...(o.items ?? [])];
}

/** The screen or exam part a map key points at. */
export function questionOf(lesson: Lesson, qid: string): Screen | ExamPart | undefined {
  const [screenId, partId] = qid.split('.');
  const screen = [...lesson.story, ...lesson.skillCheck].find((s) => s.id === screenId);
  if (!partId) return screen;
  return screen?.kind === 'examCard' ? screen.parts.find((p) => p.id === partId) : undefined;
}

/** Writes `mistake` onto the wrong answers, in place: pass it the lesson's own copy (lessons.ts, after keepUnitsIn). */
export function tagMistakes<T extends Lesson>(lesson: T): T {
  for (const [key, line] of Object.entries(MISTAKES)) {
    const [lessonId, qid] = key.split('/');
    if (lessonId !== lesson.id) continue;
    const q = questionOf(lesson, qid);
    if (!q) continue;
    const tags = new Map(line.split(' ').map((p) => p.split(':') as [string, string]));
    for (const p of pickables(q)) {
      const tag = tags.get(p.id);
      if (tag) p.mistake = tag;
    }
  }
  return lesson;
}
