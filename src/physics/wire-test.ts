/** Slow tensile tests. A reading is an absolute position, not an extension.
 * A fixed clamp and scale, no slip and no delayed recovery in this model. */
export type WirePoint = readonly [dialMm: number, forceN: number];
type WireLoad = Readonly<{ lengthM: number; areaMm2: number; points: readonly WirePoint[] }>;
export const wireLoads = {
  T: { lengthM: 2, areaMm2: .2, points: [[.2, 0], [.7, 10], [1.2, 20], [1.7, 26], [2.2, 28]] },
  U: { lengthM: 1.6, areaMm2: .25, points: [[.4, 0], [.8, 5], [1.2, 10], [1.6, 14], [2, 16]] },
} as const satisfies Record<string, WireLoad>;
export type WireId = keyof typeof wireLoads;

// Measured separately. Neither a return slope nor the final length follows
// from the loading data. The chart receives this only *after* the decision.
const unloading = {
  T: [[2.2, 28], [1.5, 14], [.8, 0]],
  U: [[2, 16], [1.6, 14], [1.2, 10], [.8, 5], [.4, 0]],
} as const satisfies Record<WireId, readonly WirePoint[]>;
export const unloadWire = (id: WireId): readonly WirePoint[] => unloading[id];

// Use the printed hundredths of mm and N. One signed trapezoid in mJ
// (N mm) has 20 000 of these half-products. Do not round individual areas.
const hundredths = (n: number) => Math.round(n * 100);
const workUnits = (mJ: number) => Math.round(mJ * 20000);
const workSum = (strips: number[]) => strips.reduce((sum, strip) => sum + workUnits(strip), 0) / 20000;

export function wireStrips(points: readonly WirePoint[]) {
  return points.slice(1).map(([dial, force], i) => {
    const [first, start] = points[i];
    return (hundredths(dial) - hundredths(first)) * (hundredths(force) + hundredths(start)) / 20000;
  });
}

export function wireInput({ lengthM, areaMm2, points }: WireLoad) {
  const [zero, initial] = points[0];
  const slope = ([dial, force]: WirePoint) =>
    (hundredths(force) - hundredths(initial)) / (hundredths(dial) - hundredths(zero));
  const k = slope(points[1]);
  let lastLinear = 2; // Reading numbers are one-based.
  while (lastLinear < points.length && slope(points[lastLinear]) === k) lastLinear++;
  const strips = wireStrips(points);
  // k (N/mm) × L (m) ÷ A (mm²) carries 10³ × 10⁶ Pa, i.e. GPa.
  return { k, lastLinear, E: k * lengthM / areaMm2, strips, win: workSum(strips) };
}

export function wireReturn(load: WireLoad, back: readonly WirePoint[]) {
  const set = (hundredths(back[back.length - 1][0]) - hundredths(load.points[0][0])) / 100;
  const strips = wireStrips(back); // signed work by the machine
  const wout = -workSum(strips);
  const net = (workUnits(wireInput(load).win) - workUnits(wout)) / 20000;
  return { set, strips, wout, net };
}

export const wireFields = {
  E: { unit: 'GPa', places: 0, label: 'Young modulus' },
  win: { unit: 'mJ', places: 1, label: 'Work supplied' },
  set: { unit: 'mm', places: 2, label: 'Extra length' },
  wout: { unit: 'mJ', places: 1, label: 'Work returned' },
} as const;
export type WireField = keyof typeof wireFields;
export type WireStage = WireField | 'span' | 'decision';
export type WireCheck = { kind: 'invalid' | 'match' | 'miss'; cue: string };
export const wireEntryLimit = 24;
const match: WireCheck = { kind: 'match', cue: '' };
const miss = (cue: string): WireCheck => ({ kind: 'miss', cue });
const invalid = (cue: string): WireCheck => ({ kind: 'invalid', cue });

/** Compare in the requested decimal places. Only the next digit decides
 * a half-up tie; Number("35.04999999999999999999") would cross it. */
function roundsTo(decimal: string, goal: number, places: number) {
  if (goal === 0) return !/[1-9]/.test(decimal); // U: exactly coincident printed readings.
  if (decimal.startsWith('-')) return false;
  const [whole, fraction = ''] = decimal.split('.');
  const digits = fraction.padEnd(places + 1, '0');
  const scaled = Number(whole + digits.slice(0, places)) + Number(digits[places] >= '5');
  return scaled === Math.round(goal * 10 ** places);
}

function retryCue(id: WireId, field: WireField, value: number) {
  const load = wireLoads[id];
  const { k, lastLinear, win } = wireInput(load);
  const [peak, force] = load.points[load.points.length - 1];
  const start = load.points[0][0];
  const near = (candidate: number) => Math.abs(value - candidate) < .005;
  if (field === 'E') {
    if (near(k)) return 'Would cutting the wire shorter change its stiffness or the material’s modulus?';
    if (near(force / (peak - start) * load.lengthM / load.areaMm2)) return 'Does one gradient fit all the way to the peak?';
    const [dial, pull] = load.points[lastLinear - 1];
    if (near(pull / dial * load.lengthM / load.areaMm2)) return 'What did the dial read before any force was applied?';
    return 'Use the initial force rise per change of reading. How do length and area enter?';
  }
  // A fixed .005 window is too wide for a value in joules (often about .02).
  const unitSlip = (work: number) => [work / 1000, work * 1000].some(n => Math.abs(value - n) < n * .01);
  const scaleCue = 'Check the scale. A newton times a millimetre gives a millijoule.';
  if (field === 'win') {
    if (unitSlip(win)) return scaleCue;
    if (near(force ** 2 / (2 * k))) return 'Does the initial slope apply over the whole loading record?';
    if (near(peak * force / 2)) return 'Where does loading start? Follow the joins from there.';
    if (near((peak - start) * force)) return 'Was the force at its largest value all the way?';
    if (near(workSum(wireStrips(load.points.slice(0, lastLinear))))) return 'Does the machine stop doing work when the line bends?';
    return 'Have you used the width and both end heights of every strip?';
  }
  const back = unloadWire(id);
  const end = back[back.length - 1][0];
  if (field === 'set') {
    if (near(end)) return 'That matches the final dial reading. What did it show at zero force before the test?';
    if (near(peak - end)) return 'Are you measuring how far it moved back, or what remains?';
    if (id === 'U' && near(peak - start - force / k)) return 'Does the measured return follow a single straight line?';
    return 'Compare the two readings at zero force. Use their exact difference.';
  }
  const { wout, net } = wireReturn(load, back);
  if (value < 0) return 'Whose work is negative on the way back? We want what the wire gives the machine.';
  if (near(win)) return 'That matches the loading area. What is the area under the dashed return path?';
  if (near(net)) return 'That matches the area between the paths. Which area lies under the return path?';
  if (near(force ** 2 / (2 * k))) return 'Does the measured return follow a single straight line?';
  if (unitSlip(wout)) return scaleCue;
  return 'Use the distance travelled and the mean force for each return strip.';
}

export function checkWire(id: WireId, stage: WireStage, raw: string): WireCheck {
  if (stage === 'decision') {
    if (raw === 'need') return match;
    return raw === 'longer' || raw === 'same' ? miss('Does the record show what happens as the force falls?') : invalid('Choose a prediction.');
  }
  if (stage === 'span') {
    if (!/^[2345]$/.test(raw)) return invalid('Select a reading.');
    const { lastLinear } = wireInput(wireLoads[id]);
    // T asks for the end of the run. U asks for the first changed interval.
    if (Number(raw) === lastLinear + (id === 'U' ? 1 : 0)) return match;
    return miss(id === 'T' && raw === '2' ? 'Two points fit a line. Does that gradient last any longer?'
      : 'Compare the force rises for equal dial steps.');
  }
  const { unit, places } = wireFields[stage];
  if (raw.length > wireEntryLimit) return invalid('Use at most 24 characters, including the unit.');
  const parts = /^([+−-]?(?:\d+(?:[.,]\d+)?|[.,]\d+))(?:[ \u00a0\u202f]*(GPa|mJ|mm))?$/.exec(raw.trim());
  if (!parts || (parts[2] && parts[2] !== unit)) {
    return invalid('Enter a decimal number in ' + unit + '. Use a point or comma, not a formula.');
  }
  const decimal = parts[1].replace('−', '-').replace(',', '.');
  const load = wireLoads[id];
  const goal = stage === 'E' || stage === 'win' ? wireInput(load)[stage] : wireReturn(load, unloadWire(id))[stage];
  return roundsTo(decimal, goal, places) ? match : miss(retryCue(id, stage, Number(decimal)));
}
