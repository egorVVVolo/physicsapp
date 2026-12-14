// Display projections for the original instruments. No new scores or saved state.
// Both SVG text and screen-reader summaries read these strings, not unrounded answers.
import type { MaterialFig, SpringFig, WireFig } from '../content/types.ts';
import { springEnergy } from '../physics/elastic.ts';
import { fixed, sci, sig } from '../physics/format.ts';
import { loadingStress, permanentStrain } from '../physics/materials.ts';
import { cutStiffness, extensionFor } from '../physics/springs.ts';
import { circleArea, strain, stress, wireExtension } from '../physics/young.ts';

// A single structural type also works with react-native-svg's generic G props.
type InstrumentLabel = { role?: 'img'; 'aria-label'?: string; accessible?: boolean; accessibilityLabel?: string };

export function instrumentLabel(os: string, description: string): InstrumentLabel {
  return os === 'web' ? { role: 'img', 'aria-label': description } : { accessible: true, accessibilityLabel: description };
}

// At 6 N the settled end is at 22 cm. Leave room for the weight AND its
// transient on a 0 → 6 N step, rather than clipping or clamping the model.
export const stand = { top: 40, cm: 6, bench: 214, weightHeight: 24, hook: 6, damping: 0.6 };

/** Distance to the optical line at equilibrium, not the instantaneous bob position. */
export function detectorGap(extension: number, targetCm: number) {
  const gap = targetCm - 100 * extension;
  return Math.abs(gap) < 1e-7 ? null : fixed(Math.abs(gap), 1) + (gap > 0 ? ' cm short' : ' cm past');
}

/** Work done from zero and in the highlighted strip, using the same rounding. */
export function workSlice(k: number, cm: number) {
  const from = Math.max(0, cm - 1);
  const energy = springEnergy(k, cm / 100);
  return {
    from, total: fixed(energy, 3) + ' J',
    part: fixed(energy - springEnergy(k, from / 100), 3) + ' J',
    label: cm < 1 ? 'From zero' : 'Last cm',
  };
}

export function springColumns(fig: SpringFig, live?: number) {
  return fig.springs.map((s, i) => {
    const k = cutStiffness(fig.k, s.part);
    const weight = live ?? s.load;
    const load = s.hung === true ? weight : 0;
    const hung = load > 0;
    const rest = extensionFor(load, k);
    const L0 = fig.L0 * s.part;
    const pending = s.hung === 'afterCheck' && weight > 0;
    const hidden = (row: string) => pending || (fig.ask?.col === i && fig.ask.row === row);
    const values = {
      load: fixed(load, 1),
      length: hidden('length') ? '?' : fixed((L0 + rest) * 100, 1),
      ext: hidden('ext') ? '?' : fixed(rest * 100, 1),
      k: hidden('k') ? '?' : hung ? sig(k) : '—',
    };
    return { weight, load, hung, rest, k, L0, values };
  });
}

// The short quantity name goes on the paper. Spell it out when read aloud.
const wireUnits = {
  L: ['Length / m', 'original length', 'm'],
  d: ['Diameter / mm', 'diameter', 'mm'],
  A: ['Area / mm²', 'area', 'mm²'],
  stress: ['σ / MPa', 'stress', 'MPa'],
  strain: ['ε / 10⁻³', 'strain', '× 10⁻³'],
  ext: ['Δx / mm', 'extension', 'mm'],
  E: ['E / Pa', 'Young modulus', 'Pa'],
} as const;

export function wireColumns(fig: WireFig, load = fig.F) {
  const ids = fig.panel === 'readings' ? (fig.rows ?? ['L', 'd']) : [];
  return fig.wires.map((w, i) => {
    const F = i === 1 ? fig.referenceLoad ?? load : load;
    const area = circleArea(w.d);
    const sigma = stress(F, area);
    const dx = wireExtension(F, w.L, area, fig.E);
    const epsilon = strain(dx, w.L);
    // The single-wire strain calculation supplies two four-significant-figure lengths.
    const length = fixed(w.L, fig.wires.length === 1 && ids.includes('ext') ? 3 : 1);
    const diameter = fixed(w.d * 1000, 2);
    const sectionWidth = w.d * 60000; // one common diameter scale, independent of the stretch magnification
    const drawnExtension = fig.stretch ? 0 : dx;
    const reading = (id: keyof typeof wireUnits) => {
      if (fig.ask?.col === i && fig.ask.row === id) return '?';
      switch (id) {
        case 'L': return length;
        case 'd': return diameter;
        case 'A': return sig(area * 1e6);
        case 'stress': return sig(sigma / 1e6);
        case 'strain': return fixed(epsilon * 1e3, 2);
        // Model readings, not the independent CP3 apparatus or its scale.
        case 'ext': return fixed(dx * 1000, 3);
        case 'E': return sci(fig.E);
      }
    };
    const rows = ids.map((id) => ({ id, label: wireUnits[id][0], value: reading(id) }));
    const facts = [`Wire ${w.name}: ${fixed(F, 0)} N, original length ${length} m`];
    if (fig.panel === 'section') facts.push(`diameter ${diameter} mm`);
    for (const { id, value } of rows) {
      if (id === 'L') continue;
      const [, name, unit] = wireUnits[id];
      facts.push(value === '?' ? `${name} unknown` : `${name} ${value} ${unit}`);
    }
    return { name: w.name, length, diameter, sectionWidth, drawnExtension, sigma, epsilon, rows, description: facts.join(', ') + '.' };
  });
}

export function copperReading(fig: MaterialFig, live?: number) {
  const reach = live ?? fig.reach ?? 5; // × 10⁻³
  const stress = loadingStress(reach * 1e-3, fig.E) / 1e6;
  if (fig.unload !== true) return { reach, stress };
  const permanent = permanentStrain(reach * 1e-3, fig.E) * 1e3;
  return { reach, stress, release: { permanent, recovered: reach - permanent } };
}
