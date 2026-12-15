import type { Fig } from '../../content/types.ts';
import { tankNumbers, tubePanel } from '../../figures/fluids-layout.ts';
import { copperReading, springColumns } from '../../figures/materials-readings.ts';
import { COPPER } from '../../physics/materials.ts';
import { fixed } from '../../physics/format.ts';

export type EvidenceRow = { label: string; value: string; tone?: 'blue' | 'mint' | 'amber' | 'neutral' };

type Sketch =
  | { kind: 'tank'; level: number }
  | { kind: 'balls'; small: number; large: number }
  | { kind: 'spring'; whole: number; half: number }
  | { kind: 'wire'; a: { L: number; d: number }; b: { L: number; d: number } }
  | { kind: 'copper'; load: number; reach: number; elbowStress: number; elbowStrain: number }
  | { kind: 'compression'; from: number; to: number };

type MatterSetup = { sketch: Sketch; rows: EvidenceRow[]; spoken: string };

/** Re-project the actual before-choice setup, not a stored answer or a post-grade figure. */
export function matterSetup(lessonId: string, fig: Fig): MatterSetup | undefined {
  if (lessonId === 'density-upthrust' && fig.kind === 'tank' && fig.at === 'boat') {
    const level = tankNumbers(fig).onBoard;
    return {
      sketch: { kind: 'tank', level },
      rows: [{ label: 'Steel on deck', value: fixed(level, 2) + ' cm', tone: 'mint' }],
      spoken: 'The steel block sits on the boat. Mark the waterline at ' + fixed(level, 2) + ' centimetres.',
    };
  }
  if (lessonId === 'viscosity' && fig.kind === 'tube' && fig.balls.length === 2) {
    // Always ask the model for its hidden-second-speed projection, even if the caller later enables playback.
    const panel = tubePanel({ ...fig, panel: 'speeds', ask: 'unknown' }, fig.T);
    if (panel.panel !== 'speeds') return;
    const [small, large] = panel.rows;
    const speed = small.value.replace('cm s⁻¹', 'cm/s');
    return {
      sketch: { kind: 'balls', small: small.radius, large: large.radius },
      rows: [
        { label: '', value: 'Steel in glycerol' },
        { label: 'Ø ' + small.diameter, value: speed, tone: 'mint' },
        { label: 'Ø ' + large.diameter, value: '? cm/s' },
      ],
      spoken: 'Two steel spheres at terminal speed in the same glycerol. Diameter ' + small.diameter + ': ' + speed + '. Diameter ' + large.diameter + ': speed unknown.',
    };
  }
  if (lessonId === 'hooke' && fig.kind === 'spring' && fig.springs.length === 2 &&
      fig.springs[0].part === 1 && fig.springs[0].hung === true && fig.springs[1].part === 0.5 && fig.springs[1].hung === 'afterCheck') {
    const [whole, half] = springColumns(fig);
    return {
      sketch: { kind: 'spring', whole: whole.L0 + whole.rest, half: half.L0 },
      rows: [{ label: 'Whole stretch', value: whole.values.ext + ' cm', tone: 'mint' }],
      spoken: 'The whole spring extends ' + whole.values.ext + ' centimetres under ' + whole.values.load + ' newtons. The same weight is waiting for the half spring.',
    };
  }
  if (lessonId === 'young' && fig.kind === 'wire' && fig.wires.length === 2) {
    const [a, b] = fig.wires;
    const len = (m: number) => fixed(m, 1) + ' m';
    const diam = (m: number) => fixed(1000 * m, 2) + ' mm';
    return {
      sketch: { kind: 'wire', a: { L: a.L, d: a.d }, b: { L: b.L, d: b.d } },
      rows: [{ label: 'A', value: len(a.L) + ' · Ø ' + diam(a.d), tone: 'mint' }, { label: 'B', value: len(b.L) + ' · Ø ' + diam(b.d) }],
      spoken: 'Wire A is ' + len(a.L) + ' long and ' + diam(a.d) + ' across. B is ' + len(b.L) + ' long and ' + diam(b.d) + ' across.',
    };
  }
  if (lessonId === 'material-graphs' && fig.kind === 'material' && fig.view === 'loop' && fig.unload !== true) {
    const under = copperReading(fig);
    const stress = fixed(under.stress, 0) + ' MPa', strain = fixed(under.reach * 1e-3, 4), modulus = fixed(fig.E / 1e9, 0) + ' GPa';
    return {
      sketch: { kind: 'copper', load: under.stress, reach: under.reach, elbowStress: COPPER.yieldStress / 1e6, elbowStrain: COPPER.yieldStrain * 1e3 },
      rows: [{ label: 'Strain ' + strain, value: stress, tone: 'amber' }, { label: 'Unload slope', value: modulus }],
      spoken: 'Copper reaches strain ' + strain + ' under ' + stress + '. Its unload slope is ' + modulus + '. No return trace is drawn.',
    };
  }
  if (lessonId === 'strain-energy' && fig.kind === 'launcher' && !fig.speed) {
    const from = fixed(fig.x * 50, 1), to = fixed(fig.x * 100, 1);
    return {
      sketch: { kind: 'compression', from: fig.x / 2, to: fig.x },
      rows: [{ label: 'Δx', value: from + ' → ' + to + ' cm', tone: 'amber' }],
      spoken: 'The same spring compresses from ' + from + ' to ' + to + ' centimetres.',
    };
  }
}
