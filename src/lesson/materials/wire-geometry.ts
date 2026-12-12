export type WireReading = readonly [dialMm: number, forceN: number];
export type WireTraceProps = {
  loading: readonly WireReading[];
  unloading?: readonly WireReading[];
  leg: 'load' | 'return';
  index: number;
  emphasis: 'reading' | 'strip' | 'path' | 'set';
};

// These tensile logs are ordered by acquisition, not sorted by the horizontal axis.
function ordered(points: readonly WireReading[] | undefined, direction: 1 | -1): points is readonly WireReading[] {
  if (!Array.isArray(points) || points.length < 2) return false;
  for (let i = 0; i < points.length; i++) {
    const pair = points[i];
    if (!Array.isArray(pair) || pair.length !== 2) return false;
    for (const j of [0, 1]) {
      if (!Number.isFinite(pair[j]) || pair[j] < 0) return false;
      if (i > 0 && direction * (pair[j] - points[i - 1][j]) <= 0) return false;
    }
  }
  return true;
}

function returnLeg(loading: readonly WireReading[], back?: readonly WireReading[]) {
  if (!ordered(back, -1)) return null;
  const peak = loading[loading.length - 1], end = back[back.length - 1];
  return back[0][0] === peak[0] && back[0][1] === peak[1] && end[1] === 0 && end[0] >= loading[0][0]
    ? back : null;
}

export const dialText = (mm: number) => mm.toFixed(2);
const spoken = ([mm, n]: WireReading) => dialText(mm) + ' millimetres at ' + n + ' newtons';

/** Project the authorised record once for both the drawing and its spoken equivalent. */
export function wireTrace(props: WireTraceProps) {
  const { loading } = props;
  if (!ordered(loading, 1) || loading[0][1] !== 0) return null;
  // Do not inspect even the length of a second series during blind inspection.
  const back = props.leg === 'return' ? returnLeg(loading, props.unloading) : null;
  const fallback = props.leg !== 'load' && !back;
  const points = back ?? loading;
  const emphasis = fallback || (props.emphasis === 'set' && !back) ? 'reading' : props.emphasis;
  // During release even the number of future observations is withheld. The player
  // switches to path (or strip/set) only after the learner completes the run.
  const releasing = back && emphasis === 'reading';
  const invalid = fallback || !Number.isInteger(props.index) || (releasing && props.index >= points.length);
  const index = invalid ? 0 : Math.max(0, Math.min(points.length - 1, props.index));
  const point = points[index];
  const unloading = releasing ? back.slice(0, index + 1) : back;
  const previous = points[index - 1];
  const strip = emphasis === 'strip' && previous
    ? [[previous[0], 0], previous, point, [point[0], 0]] as const : null;
  const start = loading[0][0];
  const end = unloading?.[unloading.length - 1][0];
  const zeros = emphasis === 'set' && end !== undefined
    ? (start === end ? [start] as const : [start, end] as const) : null;

  const leg = unloading ? 'return' as const : 'load' as const;
  const name = unloading ? 'Return' : 'Loading';
  const count = releasing ? '' : ' of ' + points.length;
  let label = name + '. ' + (strip ? 'From ' + spoken(previous) + ' to ' + spoken(point) + '.' :
    'Reading ' + (index + 1) + count + '. Dial ' + dialText(point[0]) +
    ' millimetres. Force ' + point[1] + ' newtons.');
  if (zeros) label += ' At zero force, ' + (zeros.length === 1 ? 'start and end ' :
    'start ' + dialText(zeros[0]) + ' millimetres, end ') + dialText(zeros[zeros.length - 1]) + ' millimetres.';
  if (emphasis === 'path') label += unloading
    ? ' Solid loading and dashed return join recorded points.' : ' Straight lines join recorded points.';
  return { loading, unloading, leg, index, point, emphasis, strip, zeros, label };
}

// Round the tick interval up to a 1, 2 or 5 division. Never round a measured position.
function step(target: number) {
  const unit = 10 ** Math.floor(Math.log10(target));
  return unit * (target <= unit ? 1 : target <= 2 * unit ? 2 : target <= 5 * unit ? 5 : 10);
}

/** One plot in actual layout points, derived from the loading series alone. */
export function wireScale(loading: readonly WireReading[], width: number, line: number) {
  const [maxDial, peak] = loading[loading.length - 1];
  const dx = step(maxDial / 5), dy = step(peak / 4);
  const xTicks = Array.from({ length: Math.floor(maxDial / dx) + 1 }, (_, i) => i * dx);
  const yTicks = Array.from({ length: Math.ceil(peak / dy) + 1 }, (_, i) => i * dy);
  const left = Math.ceil(line) + 8, right = width - Math.ceil(line * 0.85);
  const top = Math.max(12, Math.ceil(line / 2) + 1);
  const bottom = top + Math.round(88 + Math.min(42, Math.max(0, width - 272) * 0.45));
  const x = (mm: number) => left + (right - left) * (mm / maxDial);
  const y = (n: number) => bottom - (bottom - top) * (n / yTicks[yTicks.length - 1]);
  return { left, right, top, bottom, height: bottom + 8 + line, x, y, xTicks, yTicks, dx };
}
