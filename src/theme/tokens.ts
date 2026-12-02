// Design tokens, "Brilliant + engineering drawing" look (owner's choice, 11 Nov 2026, night).
// A plain white page with ink text and one dark main button. The memorable part is the figure:
// every scene is a drawing sheet (pale drafting paper, FIG label, line art), and every FORCE is drawn
// in one signature colour, the course blue of the map. Other vectors are told apart by shape, not colour.
// "*Text" colours are the ones used for text (≥ 4.5:1, checked by tokens.test.ts).

export const palette = {
  page: '#FFFFFF',
  ink: '#1A1E25', // main text and the main button
  muted: '#4E5663', // secondary text
  faint: '#646C79', // hints, axis numbers
  line: '#DADFE5', // card borders
  lineStrong: '#B9C1CB',
  chipLine: '#E3E6EA', // the round chips of the map's top bar and the bottom card
  cardLip: '#D5DAE0', // the edge the map's bottom card stands on
  pillBg: 'rgba(0,0,0,0.07)', // a small secondary pill ("Why?")
  // the main button: dark pill with a bottom lip
  primary: '#1A1E25',
  primaryLip: '#000000',
  onPrimary: '#FFFFFF',
  disabled: '#ECEEF1',
  disabledLip: '#D2D7DE', // a disabled main button keeps a grey lip, so it still reads as a button
  onDisabled: '#5A626E',
  // answer cards
  select: '#2E66DB', // border of the chosen card (and of a chosen part of a figure): the course blue
  selectBg: '#E6EEFE',
  // verdicts
  ok: '#1B7F45',
  okLip: '#12592F',
  okBg: '#DFF3E6',
  okText: '#145C33',
  bad: '#C2303A',
  badBg: '#FCE7E8',
  badText: '#9A2129',
  // the drawing sheet
  paper: '#F4F6F8',
  paperLine: '#C9D0D8',
  scrim: 'rgba(26,30,37,0.45)', // dims the screen behind a sheet that asks a question (Leave the lesson?)
  draw: '#2A3039', // line art
  drawFill: '#E2E6EB', // flat fills of bodies
  drawFillDark: '#C3CAD3',
  label: '#4E5663', // FIG labels and dimensions (mono)
  // the person and the scales in figures: quiet flat colours, never blue (blue means force)
  skin: '#EFD6C2',
  hair: '#3B4049',
  shirt: '#D9E0E9',
  trousers: '#59647A',
  shoe: '#2A3039',
  scalesTop: '#F3F5F8',
  scalesFront: '#C9D0DA',
  force: '#2E66DB', // every force, everywhere: the course blue of the map (12 Nov), so red only ever means "wrong"
  forceText: '#1F4FB8',
};

export type Palette = typeof palette;

/**
 * Colours of the course map, flat "vector 3D" (owner's pick, 12 Nov): every surface is one solid colour,
 * depth comes from facets, no gradients or gloss. One calm blue for the whole course.
 * main/lip: the Start button and its lip (white text) · soft: the wash behind the bottom card ·
 * face/side/inner: top, side band and centre of a puck · text: "Level 2", "Up next" on white.
 */
export type LevelColor = { main: string; lip: string; soft: string; face: string; side: string; inner: string; text: string };
export const courseBlue: LevelColor = {
  main: '#2E66DB',
  lip: '#1D47A3',
  soft: '#E6EEFE',
  face: '#3D7BF2',
  side: '#2556C4',
  inner: '#7CA6F7',
  text: '#1F4FB8',
};
/** Solo/follower trace in blue, leader trace in teal, shared by the experiment and its questions. */
export const motionTrace = {
  light: { blue: { edge: '#254EB6', fill: '#B3C6F0' }, teal: { edge: '#006B68', fill: '#A1D8D2' } },
  dark: { blue: { edge: '#8CACFF', fill: '#355385' }, teal: { edge: '#69DDCD', fill: '#286764' } },
};
/** Pucks of lessons that are not built yet: flat grey, same facets. */
export const soonGrey: LevelColor = { main: '#9CA3AD', lip: '#737B86', soft: '#EEF1F4', face: '#9CA3AD', side: '#737B86', inner: '#BCC2CA', text: '#646C79' };
/** The grey stand-in for the reward yellow: a level's object before it is earned. */
export const soonReward = { face: soonGrey.inner, side: soonGrey.side, lip: soonGrey.lip, pale: '#D7DBE0', soft: soonGrey.soft };

/** Space Grotesk: titles, questions, buttons. IBM Plex Sans: reading text. IBM Plex Mono: labels inside figures only. */
export const font = {
  display: 'SpaceGrotesk_700Bold',
  displaySemi: 'SpaceGrotesk_600SemiBold',
  body: 'IBMPlexSans_400Regular',
  bodyMedium: 'IBMPlexSans_500Medium',
  bodySemi: 'IBMPlexSans_600SemiBold',
  bodyBold: 'IBMPlexSans_700Bold',
  italic: 'IBMPlexSans_600SemiBold_Italic',
  mono: 'IBMPlexMono_500Medium',
  monoBold: 'IBMPlexMono_600SemiBold',
} as const;

export const radius = { s: 10, m: 14, pill: 999 } as const;
export const touch = 44; // minimum touch target, pt
export const LIP = 4; // height of the bottom lip under main buttons and the picked card

// ───────────────────────────────────────────────────────────────────────────────────────────────
// Design system v1 (12 Nov, docs/DESIGN.md). `levelPalette` is switched on in the app (13 Nov, task 1.1);
// `darkPalette` waits for task 5.1. The rest is switched on step by step (docs/DESIGN_TASKS.md).
// ───────────────────────────────────────────────────────────────────────────────────────────────

/**
 * One colour per level of the map: the colour means "where you are". Forces in figures and the chosen
 * answer stay course blue everywhere.
 */
export const levelPalette: Record<string, LevelColor> = {
  motion: courseBlue,
  forces: { main: '#6B4BD8', lip: '#4A30A8', soft: '#EEE9FD', face: '#7C5CF0', side: '#5A3CC4', inner: '#A996F7', text: '#5536BD' },
  'momentum-moments': { main: '#BF2D83', lip: '#8C1C5E', soft: '#FCE8F3', face: '#D8409A', side: '#A82572', inner: '#EC8CC4', text: '#A3216E' },
  energy: { main: '#C4500B', lip: '#933A05', soft: '#FDEBDD', face: '#E8651A', side: '#B5480A', inner: '#F6A36E', text: '#A84407' },
  fluids: { main: '#08808C', lip: '#055C66', soft: '#DDF4F6', face: '#0E9AA8', side: '#07707B', inner: '#6CCAD3', text: '#066E79' },
  materials: { main: '#4F7A00', lip: '#385700', soft: '#EDF5D9', face: '#639700', side: '#456B00', inner: '#A5CF4A', text: '#446900' },
};
/** The colour of each level of the map (design system v1, switched on 13 Nov). */
export const levelColors = levelPalette;

/**
 * The reward yellow: the only meaning is "you earned this" (stamps, the momentum top, sparks, a new
 * notebook card). Never a control, never body text (`text` is the dark twin for labels on white).
 */
export const reward = {
  face: '#FFC531',
  side: '#D99A00',
  lip: '#B87F00',
  pale: '#FFE38A',
  soft: '#FFF4CC',
  text: '#7A5200',
  on: '#1A1E25', // ink on the yellow
};
export type Reward = typeof reward;

/** Dark theme: the same keys as `palette`. The main button turns into a white pill; blue and the verdict colours get lighter twins. */
export const darkPalette: Palette = {
  page: '#101419',
  ink: '#F1F3F6',
  muted: '#B4BCC8',
  faint: '#98A1AE',
  line: '#2A313B',
  lineStrong: '#3A434F',
  chipLine: '#2A313B',
  cardLip: '#05070A',
  pillBg: 'rgba(255,255,255,0.1)',
  primary: '#F1F3F6',
  primaryLip: '#AEB6C2',
  onPrimary: '#1A1E25',
  disabled: '#232A33',
  disabledLip: '#171C23',
  onDisabled: '#9AA3B0',
  select: '#6C9BFF',
  selectBg: '#17264A',
  ok: '#3FB97A',
  okLip: '#2A8A58',
  okBg: '#12301F',
  okText: '#7FE0AC',
  bad: '#F0717A',
  badBg: '#3A161A',
  badText: '#FFA5AB',
  paper: '#171C23',
  paperLine: '#323A46',
  scrim: 'rgba(0,0,0,0.6)',
  draw: '#D7DCE3',
  drawFill: '#2B333E',
  drawFillDark: '#3B4552',
  label: '#B4BCC8',
  skin: '#EFD6C2',
  hair: '#8A919C',
  shirt: '#3A4554',
  trousers: '#7C89A3',
  shoe: '#D7DCE3',
  scalesTop: '#3A434F',
  scalesFront: '#2B333E',
  force: '#6C9BFF',
  forceText: '#8FB3FF',
};

/**
 * Figure style 2.0 (V2 plan 3.1): flat fills by material instead of grey, each with the thin ink outline of the
 * drawing. Never a saturated blue (force), green or red (verdict) or yellow (earned): tokens.test.ts checks the hues.
 * Heroes: A wears plum, B grey-teal; car A is plum, car B sand.
 */
export const material = {
  wood: '#D9A86C',
  woodSide: '#B98648',
  metal: '#B3BDC9',
  metalSide: '#8D99A8',
  rubber: '#2F343C',
  water: '#CFE8EF',
  waterLine: '#8CC7D6',
  plastic: '#EADCC6',
  plasticSide: '#CDB998',
  floor: '#E6E1D8',
  skinA: '#EBC8AA',
  skinB: '#A8754F',
  hairA: '#3B4049',
  hairB: '#6B4A2E',
  clothA: '#8C6A9F',
  clothB: '#5E8C87',
  trousers: '#4A5468',
  carA: '#8C6A9F',
  carB: '#CDB48E',
  ball: '#F2EEE6',
};
export type Material = typeof material;

/** The same materials on the dark sheet: darker, a little less saturated. */
export const darkMaterial: Material = {
  wood: '#9C7445',
  woodSide: '#7A5833',
  metal: '#6B7685',
  metalSide: '#525C69',
  rubber: '#0E1115',
  water: '#1D3D47',
  waterLine: '#3E7A8A',
  plastic: '#5A5243',
  plasticSide: '#463F33',
  floor: '#262C34',
  skinA: '#C9A285',
  skinB: '#8A5F40',
  hairA: '#14171C',
  hairB: '#4A321E',
  clothA: '#735885',
  clothB: '#4C736F',
  trousers: '#2E3544',
  carA: '#735885',
  carB: '#9C8868',
  ball: '#D9D4CA',
};

/**
 * The line weights of a figure: a hairline for grids and hatching, thin for dimensions and marks, body for outlines,
 * force for forces and the lines of graphs. No other numbers.
 */
export const stroke = { hair: 0.8, thin: 1.2, body: 1.8, force: 2.6 } as const;

/**
 * Motion tokens (ms). Interface eases out and never bounces; only drawn physical objects bounce, and they
 * follow the model. `stagger` is the delay between blocks that rise one after another.
 */
export const motion = {
  tap: 90, // press of a button or a card
  fast: 160, // small state changes: a chosen card, a toggle
  base: 240, // sheets, fades, the progress fill
  screen: 340, // a screen sliding in
  scene: 600, // a figure drawing itself, a colour flood
  celebrate: 900, // a stamp, a puck landing: once per lesson
  stagger: 60,
  /** cubic-bezier control points: out = entrances, inOut = moves, in = exits */
  easeOut: [0.22, 1, 0.36, 1],
  easeInOut: [0.65, 0, 0.35, 1],
  easeIn: [0.55, 0, 1, 0.45],
  // No springs in the interface: everything eases out and stops. Only drawn bodies bounce, by formula.
} as const;

/**
 * Figure style 3 ("like Brilliant", chosen 26 Nov): a white sheet with a faint grid, big bodies with a soft fill and a
 * darker edge of the same hue, thin ink lines. Rolled out figure by figure (CLEAN in figures/Sheet.tsx).
 */
export const soft = {
  paper: '#FFFFFF',
  border: '#E3E5E8',
  grid: '#EFF1F4',
  A: { fill: '#CDB0F2', edge: '#8650CB' },
  B: { fill: '#A9DED3', edge: '#23816F' },
  metal: { fill: '#E9EBEF', edge: '#8B93A1' },
};
export type Soft = typeof soft;

export const darkSoft: Soft = {
  paper: '#171B22',
  border: '#2C323D',
  grid: '#222833',
  A: { fill: '#4F3878', edge: '#B494EC' },
  B: { fill: '#1E534A', edge: '#62C3B1' },
  metal: { fill: '#2D333F', edge: '#808999' },
};

/** The materials on a style-3 sheet: the same names, softer fills. */
export const softMaterial: Material = {
  ...material,
  wood: '#F2D9B5',
  woodSide: '#E3BF8C',
  metal: '#E9EBEF',
  metalSide: '#CDD2DB',
  plastic: '#F1E8D8',
  plasticSide: '#DFD0B4',
  clothA: soft.A.fill,
  clothB: soft.B.fill,
  carA: soft.A.fill,
  carB: '#EBDABC',
  trousers: '#8C96AC',
};
export const darkSoftMaterial: Material = {
  ...darkMaterial,
  wood: '#6E5433',
  woodSide: '#574127',
  metal: '#2D333F',
  metalSide: '#454D5C',
  clothA: darkSoft.A.fill,
  clothB: darkSoft.B.fill,
  carA: darkSoft.A.fill,
  carB: '#6B5C40',
  trousers: '#4A546A',
};

// ───────────────────────────────────────────────────────────────────────────────────────────────
// Version 5, the light 3D (src/art/scene.ts): three flat tones per solid. Used by the Me tab.
// ───────────────────────────────────────────────────────────────────────────────────────────────

type Faces = { top: string; left: string; right: string };
const faces = (top: string, left: string, right: string): Faces => ({ top, left, right });

/** `levels`: a column per level (its colour, and the pale twin for lessons left) · slab under them · the gold tiles of the streak · a grey tile · the soft card behind a widget. */
export type SolidTones = { levels: Record<string, { tone: Faces; pale: Faces }>; slab: Faces; gold: Faces; none: Faces; card: string };

const level3d = (a: string, b: string, c: string, d: string, e: string, f: string) => ({ tone: faces(a, b, c), pale: faces(d, e, f) });

export const solidTones: SolidTones = {
  levels: {
    motion: level3d('#A9BEFF', '#5C86F5', '#2F59D0', '#E6EDFF', '#CCDAFD', '#B2C6F7'),
    forces: level3d('#CEC3FF', '#8C72F2', '#5E43CC', '#EFEBFF', '#DCD3FE', '#C6BAF7'),
    'momentum-moments': level3d('#F8BEDD', '#D9549A', '#A82B6C', '#FDEEF6', '#F8D8E8', '#EFC4DA'),
    energy: level3d('#FFD5B8', '#E8792F', '#B9530F', '#FFF2E8', '#FCDFCB', '#F5CBAE'),
    fluids: level3d('#AEE6EB', '#2BA3AE', '#0B727C', '#E4F6F8', '#C4ECF0', '#A9E0E5'),
    materials: level3d('#D5E9A8', '#7BA72C', '#4F7A00', '#F2F8E5', '#E1EFC7', '#D0E5AB'),
  },
  slab: faces('#EEF2FB', '#DCE3F2', '#CBD5EA'),
  gold: faces('#FFE39A', '#FFC531', '#D99A0B'),
  none: faces('#E8EBEF', '#D6DBE2', '#C6CCD5'),
  card: '#F5F7FB',
};

export const darkSolidTones: SolidTones = {
  levels: {
    motion: level3d('#9FB6FF', '#527CEB', '#2C4FB4', '#22304F', '#1C2843', '#172137'),
    forces: level3d('#B3A4FF', '#7A5FE6', '#4F35B5', '#2D2752', '#262145', '#1F1B39'),
    'momentum-moments': level3d('#F29BCB', '#C8458A', '#8F2259', '#3B1E33', '#32192B', '#291424'),
    energy: level3d('#FFBB8F', '#D96A20', '#9E450B', '#3B2416', '#321E12', '#29180E'),
    fluids: level3d('#83D5DC', '#1B8F9A', '#0A5C64', '#163538', '#122D30', '#0E2427'),
    materials: level3d('#B9D87C', '#6A9622', '#3E6000', '#232E18', '#1D2614', '#171F10'),
  },
  slab: faces('#1B2230', '#232C3D', '#2B364A'),
  gold: faces('#FFE08A', '#F2B81F', '#B9820A'),
  none: faces('#343C48', '#2B323C', '#232932'),
  card: '#181D25',
};

// ── The course map (version 5) ───────────────────────────────────────────────────────────

type PuckColours = import('../art/puck.ts').PuckTones;
type PuckKind = 'gold' | 'done' | 'next' | 'open' | 'locked';

/** The disc of a level's puck: rim, the three facets of its side, the groove, and its pale accent. */
const discs: { light: Record<string, [string, string, string]>; dark: Record<string, [string, string, string]> } = {
  // [bright facet (front), deep facet (right), pale accent]
  light: {
    motion: ['#3D7BF2', '#1D47A3', '#A9BEFF'],
    forces: ['#7C5CF0', '#4A30A8', '#CEC3FF'],
    'momentum-moments': ['#D8409A', '#8C1C5E', '#F8BEDD'],
    energy: ['#E8651A', '#933A05', '#FFD0AE'],
    fluids: ['#0E9AA8', '#055C66', '#AEE6EB'],
    materials: ['#639700', '#385700', '#D5E9A8'],
  },
  dark: {
    motion: ['#527CEB', '#223F91', '#9FB6FF'],
    forces: ['#7A5FE6', '#3D2990', '#B3A4FF'],
    'momentum-moments': ['#C8458A', '#701A46', '#F29BCB'],
    energy: ['#D96A20', '#7C3608', '#FFBB8F'],
    fluids: ['#1B8F9A', '#07474E', '#83D5DC'],
    materials: ['#6A9622', '#314D00', '#B9D87C'],
  },
};

/** The tones of a puck (src/art/puck.ts) for a level, a theme and a state. */
export function puckTones(levelId: string, dark: boolean, look: PuckKind): PuckColours {
  if (look === 'locked') {
    return dark
      ? { rim: '#2A313C', front: '#232A33', left: '#1D232B', right: '#161B22', groove: '#1F252E', arc: '#353E4A', lit: '#353E4A', key: '#323B47', keySide: '#1B2028', keyEdge: '#414B59', mark: '#6B7584', shadow: 'rgba(0,0,0,0.28)' }
      : { rim: '#E4E8EE', front: '#D3D8E0', left: '#C6CCD6', right: '#B8BFCA', groove: '#D3D8E0', arc: '#F3F5F8', lit: '#F3F5F8', key: '#F3F5F8', keySide: '#BCC3CE', keyEdge: '#FFFFFF', mark: '#939CAA', shadow: 'rgba(26,30,37,0.07)' };
  }
  const level = levelPalette[levelId];
  const [bright, deep, pale] = discs[dark ? 'dark' : 'light'][levelId];
  const mid = dark ? discs.dark[levelId][0] : level.main;
  const disc = {
    rim: mid,
    front: dark ? discs.dark[levelId][1] : level.side,
    left: dark ? discs.dark[levelId][1] : level.lip,
    right: deep,
    groove: deep,
    arc: dark ? 'rgba(255,255,255,0.24)' : 'rgba(255,255,255,0.3)',
    lit: '#FFFFFF',
    shadow: dark ? 'rgba(0,0,0,0.34)' : 'rgba(26,30,37,0.1)',
  };
  if (look === 'gold') return { ...disc, lit: reward.face, key: reward.face, keySide: reward.side, keyEdge: reward.pale, mark: reward.on };
  if (look === 'done') return { ...disc, key: bright, keySide: deep, keyEdge: pale, mark: '#FFFFFF' };
  // the next lesson's key is white with the level's ball on it; a lesson still to do has a pale key
  if (look === 'next') return { ...disc, key: '#FFFFFF', keySide: pale, keyEdge: '#FFFFFF', mark: mid };
  return { ...disc, key: pale, keySide: bright, keyEdge: '#FFFFFF', mark: bright };
}
