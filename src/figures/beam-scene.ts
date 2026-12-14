import { BEAM_IDS, type BeamFig, type Fig } from '../content/types.ts';
import { fixed } from '../physics/format.ts';
import { supportPushes, type Load } from '../physics/moments.ts';

export const BEAM_VB = { w: 340, h: 252 };
const CROP = 52;

// The movable rider has no revealed totals or second row of dimensions.
// Keep the rider visible above the ruler rather than putting it on a separate page.
function placement(fig: BeamFig) {
  return !fig.answer && !fig.moments && fig.loads.length === 2 &&
    fig.loads.every(l => l.look === 'person') && fig.loads.some(l => l.asked === 'at');
}

/** Remove unused space, never shrink the labels or the touch targets. */
export function beamViewBox(fig: Fig) {
  if (fig.kind !== 'beam') return BEAM_VB;
  if (placement(fig)) return { ...BEAM_VB, h: 172 };
  return fig.candidates ? { ...BEAM_VB, h: BEAM_VB.h - CROP } : BEAM_VB;
}

export const BEAM_STUB = 32;
const BOX = 52;

/** For the three 0.5 m-spaced choices a 312-unit span gives 44 pt
 * centre-to-centre even on a 288 pt sheet. Keep marks and hit areas coincident. */
export function beamRange(fig: BeamFig) {
  const x0 = fig.candidates ? 14 : 26;
  const x1 = 340 - x0;
  return { x0, x1, k: (x1 - x0) / fig.L, midY: placement(fig) ? 102 : 162 - (fig.candidates ? CROP : 0) };
}

export function candidateBoxes(fig: BeamFig) {
  if (!fig.candidates) return [];
  const { x0, k, midY } = beamRange(fig);
  const pivot = fig.supports[0];
  const long = pivot < fig.L / 2 ? (pivot + fig.L) / 2 : pivot / 2;
  const at = { pivot, middle: fig.L / 2, long };
  const names = { pivot: 'at the support', middle: 'at the middle', long: 'at the middle of the longer part' };
  return BEAM_IDS.map((id) => ({
    id, x: x0 + at[id] * k - BOX / 2, y: midY - BOX / 2, w: BOX, h: BOX, label: names[id],
  }));
}

/** Use the supplied reveal state, not a lesson ID or a presumed next part.
 * Hidden reactions never set a length, the visible force scale, or alt text. */
export function beamScene(fig: BeamFig, live?: number) {
  const reveal = fig.answer === 'shown';
  const pivot = fig.supports.length === 1;
  const [a, b] = fig.supports;
  const directionsOnly = !!fig.pushes && !fig.pushes.known.length && fig.pushes.asked === undefined;
  const loads = fig.loads.map((load) => {
    // The learner sets a position, not a balance indicator. The checked
    // drawing always uses the supplied solution, never a stale guess.
    if (!reveal && live !== undefined && (load.slide || (load.asked === 'at' && !fig.answer))) {
      return { ...load, at: a + live, slide: true };
    }
    // A build can carry the solved position. Show only which side was supplied,
    // not a ruler for recovering x. Leave the fixed estimate illustration alone.
    if (load.asked === 'at' && fig.answer === 'afterCheck') {
      return { ...load, at: load.at < a ? a / 2 : (a + fig.L) / 2 };
    }
    return load;
  });
  const all: Load[] = loads.map(({ W, at }) => ({ W, at }));
  if (fig.weight !== undefined) all.push({ W: fig.weight, at: fig.L / 2 });
  const visible = loads.filter((l) => reveal || l.asked !== 'W').map((l) => l.W);
  if (!fig.candidates && fig.weight !== undefined) visible.push(fig.weight);
  const shown = fig.supports.map((_, i) => fig.pushes?.known.includes(i) || (reveal && fig.pushes?.asked === i));
  const values = !shown.some(Boolean) ? [] : pivot ? [all.reduce((total, l) => total + l.W, 0)] : supportPushes(all, a, b);
  const scale = directionsOnly ? 0 : 44 / Math.max(1, ...visible, ...values.filter((_, i) => shown[i]));
  const pushes = !fig.pushes ? [] : fig.supports.map((at, i) => {
    const name = pivot ? 'Support' : i ? 'Right' : 'Left';
    const value = shown[i] ? values[i] : undefined;
    const label = directionsOnly ? name : `${name} = ${value === undefined ? '?' : fixed(value, 0) + ' N'}`;
    const length = value === undefined ? BEAM_STUB : value * scale;
    return { at, label, unknown: value === undefined, length };
  });
  const description = [`Beam ${fixed(fig.L, 1)} m long.`];
  if (pivot) description.push(`Support ${fixed(a, 2)} m from the left.`);
  for (const l of loads) {
    const name = l.name ? l.name[0] + l.name.slice(1).toLowerCase() : 'Box';
    const weight = directionsOnly ? 'load' : l.asked === 'W' && !reveal ? 'unknown weight' : `${fixed(l.W, 0)} N`;
    const place = l.slide && live !== undefined ? `${fixed(live, 1)} m right of pivot (your estimate)`
      : placement(fig) && l.asked !== 'at' ? `${fixed(Math.abs(a - l.at), 2)} m ${l.at < a ? 'left' : 'right'} of pivot`
      : l.asked === 'at' && !reveal ? `unknown distance ${l.at < a ? 'left' : 'right'} of pivot` : `${fixed(l.at, 2)} m from the left`;
    description.push(`${name}: ${weight} down, ${place}.`);
  }
  if (!fig.candidates && fig.weight !== undefined) description.push(`Beam weight${directionsOnly ? '' : ' ' + fixed(fig.weight, 0) + ' N'} down at the middle.`);
  for (const push of pushes) description.push(`Upward push: ${push.label}.`);
  if (pushes.some((s) => s.unknown)) description.push('Unknown pushes are not to scale.');
  return { reveal, pivot, loads, all, scale, pushes, directionsOnly, description: description.join(' ') };
}
