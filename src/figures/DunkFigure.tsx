// Each depth is a fresh, settled trial. The water starts at the spout and
// the cylinder catches the volume displaced. Never pour back up the spout.
import { Platform } from 'react-native';
import { Circle, G, Line, Path, Rect } from 'react-native-svg';
import { fixed, sig } from '@/physics/format';
import type { DunkFig } from '@/content/types';
import { useTheme } from '@/theme/ThemeContext';
import { levelColors } from '@/theme/tokens';
import { STILL, type DrawClock } from './anim';
import { Dim, stage } from './kit';
import { Block, Glass, LabLabel, Meniscus, Water } from './FluidMaterials';
import { diagramLabel, dunkReadout } from './fluids-layout';

export { dunkNumbers } from './fluids-layout';
export const DUNK_VB = { w: 340, h: 230 };

const PEN = { stand: [0.1, 0.45], can: [0.3, 0.6], hang: [0.5, 0.8], labels: [0.75, 0.98] } as const;
const K = 9.4; // units per cm
const CAN = { x: 55, w: 102, bottom: 207, surface: 128, top: 114 };
const CX = CAN.x + CAN.w / 2;
const CYL = { x: 182, w: 30, bottom: 207, top: 142, perCm3: 0.53 };

export function dunkParams(fig: DunkFig, live?: number): string {
  if (live !== undefined) return 'Fresh can at each depth';
  return `steel ${fig.m} kg, ${fig.rho} kg m⁻³`;
}

type Props = { fig: DunkFig; live?: number; clock?: DrawClock };

export function DunkFigure({ fig, live, clock = STILL }: Props) {
  const { palette: p, material: m, level } = useTheme();
  const c = level(levelColors.fluids);
  const { depth, side, meter, overflow, rows, faces } = dunkReadout(fig, live);
  const bw = side * K;
  const bh = fig.h * 100 * K;
  const bottom = CAN.surface + depth * 100 * K;
  const top = bottom - bh;
  const arm = top - 80;
  const trial = live === undefined ? 'Block fully under water.' : `Fresh trial. Bottom depth d: ${fixed(live, 1)} cm.`;
  const readings = rows.map(r => `${r.name}: ${r.value.startsWith('?') ? 'hidden' : r.value}${r.force && r.direction ? ' ' + r.direction : ''}`);
  const waterForces = faces ? ` Water on base: ${sig(faces.base)} N up. Water on top: ${sig(faces.top)} N down.` : '';
  const description = `Block on a newtonmeter, can filled to its spout. ${trial} ${readings.join('. ')}.${waterForces}`;
  const vial = { ...CYL, surface: CYL.bottom - (overflow ?? 0) * CYL.perCm3 };
  return <G {...diagramLabel(Platform.OS, description)}>
    {stage(clock, PEN.stand, <G>
      <Path d="M5 213 H219" stroke={p.lineStrong} strokeWidth={2} />
      <Rect x={5} y={204} width={43} height={9} rx={3} fill={m.metalSide} stroke={p.draw} strokeWidth={1.6} />
      <Rect x={12} y={4} width={7} height={200} rx={3} fill={m.metal} stroke={p.draw} strokeWidth={1.6} />
      <Line x1={15} y1={arm} x2={CX + 12} y2={arm} stroke={p.draw} strokeWidth={4} strokeLinecap="round" />
      <Rect x={7} y={arm - 6} width={17} height={13} rx={3} fill={m.metalSide} stroke={p.draw} strokeWidth={1.5} />
      <Circle cx={15} cy={arm} r={3.5} fill={m.rubber} />
    </G>)}
    {stage(clock, PEN.can, <Water {...CAN} />)}
    {stage(clock, PEN.hang, <G>
      <Meter arm={arm} value={meter} display={Boolean(fig.reading)} />
      <Block x={CX - bw / 2} y={top} w={bw} h={bh} />
      <Circle cx={CX} cy={top - 3} r={2.8} fill={p.draw} />
    </G>)}
    {stage(clock, PEN.can, <G>
      <Meniscus {...CAN} />
      <Glass {...CAN} />
      <Path d="M157 122 L198 133 V139 L157 128Z" fill={m.metal} stroke={p.draw} strokeWidth={1.7} strokeLinejoin="round" />
      <Water {...vial} />
      <Meniscus {...vial} />
      <Glass {...vial} />
      <Rect x={CYL.x - 6} y={CYL.bottom + 3} width={CYL.w + 12} height={4} rx={2} fill={p.draw} />
      {overflow === undefined
        ? <LabLabel x={197} y={182} text="?" color={p.label} size={22} />
        : <Path d={Array.from({ length: 11 }, (_, i) =>
          `M${CYL.x} ${CYL.bottom - (i + 1) * 10 * CYL.perCm3} h${(i + 1) % 5 === 0 ? 11 : 6}`).join(' ')}
          stroke={p.draw} strokeWidth={1.1} />}
    </G>)}
    {live !== undefined && stage(clock, PEN.labels, <G>
      <Path d={`M43 ${CAN.surface} H${CAN.x} M43 ${bottom} H${CX - bw / 2}`} stroke={p.label} strokeWidth={1.1} strokeDasharray="4 3" />
      {bottom > CAN.surface && <Dim a={[43, CAN.surface]} b={[43, bottom]} />}
      <LabLabel x={30} y={(CAN.surface + bottom) / 2 + 5} text="d" color={c.text} size={17} strong />
    </G>)}
    {faces && stage(clock, PEN.labels, <G>
      <FacePush x={CX - 13} y={bottom} force={faces.base} up />
      <FacePush x={CX + 13} y={top} force={faces.top} />
      <LabLabel x={104} y={226} text="Water on top and base" color={p.label} size={16} />
    </G>)}
    {stage(clock, PEN.labels, <Panel rows={rows} />)}
  </G>;
}

/** The two water forces share a scale, with no minimum nonzero arrow size. */
function FacePush({ x, y, force, up }: { x: number; y: number; force: number; up?: boolean }) {
  const { palette: p } = useTheme();
  if (force <= 0) return null;
  const length = force * 16;
  const direction = up ? -1 : 1;
  const end = y + direction * length;
  const head = -direction * Math.min(5, length * 0.5);
  return <Path d={`M${x} ${y} V${end} l${-Math.abs(head) * 0.72} ${head} m${Math.abs(head) * 0.72} ${-head} l${Math.abs(head) * 0.72} ${head}`}
    fill="none" stroke={p.forceText} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />;
}

/** Masking a reading also removes the pointer; its position would give T away. */
function Meter({ arm, value, display }: { arm: number; value?: number; display: boolean }) {
  const { palette: p, material: m } = useTheme();
  const pointer = value === undefined ? undefined : 13 + 3 * value;
  return <G y={arm}>
    <Path d={`M${CX} 0 V77`} stroke={p.draw} strokeWidth={1.6} />
    <Rect x={CX - 14} y={6} width={28} height={45} rx={6} fill={m.woodSide} stroke={p.draw} strokeWidth={1.8} />
    <Rect x={CX - 11} y={7} width={19} height={42} rx={4} fill={m.wood} />
    <Rect x={CX - 8} y={10} width={16} height={36} rx={3} fill={p.page} stroke={p.label} strokeWidth={1.2} />
    {pointer !== undefined && <G>
      <Path d={Array.from({ length: 11 }, (_, i) => `M${CX - 8} ${13 + i * 3} h${i % 5 === 0 ? 8 : 4}`).join(' ')}
        stroke={p.label} strokeWidth={1.1} />
      <Path d={`M${CX + 8} ${pointer - 3} l-10 3 l10 3Z`} fill={p.force} />
      <Line x1={CX - 8} y1={pointer} x2={CX + 8} y2={pointer} stroke={p.force} strokeWidth={2.2} />
    </G>}
    {/* At the deepest setting the pointer remains visible above the rim. */}
    {display && <G y={Math.min(0, 58 - arm)}>
      <LabLabel x={133} y={21} text="Meter" anchor="start" color={p.label} size={16} />
      <LabLabel x={133} y={46} text={value === undefined ? '? N' : `${sig(value)} N`} anchor="start" strong size={19} />
    </G>}
  </G>;
}

/** Same scale and origin: T + U is W. At zero depth, no upthrust arrow. */
function Panel({ rows }: Pick<ReturnType<typeof dunkReadout>, 'rows'>) {
  const { palette: p, level } = useTheme();
  const c = level(levelColors.fluids);
  const x = 227;
  const width = 105;
  const weight = rows[0].force;
  return <G>
    {rows.map(({ name, value, force, direction }, i) => {
      const y = weight ? 22 + i * 54 : 39 + i * 66;
      const arrow = direction === 'up' ? -1 : 1;
      return <G key={name}>
        <LabLabel x={x} y={y} text={name} color={p.label} size={16} anchor="start" />
        <LabLabel x={x} y={y + 22} text={value} color={name === 'Overflow' ? c.text : p.ink} size={18} anchor="start" strong />
        {weight !== undefined && force !== undefined && <G>
          <Line x1={x} y1={y + 31} x2={x + width} y2={y + 31} stroke={p.paperLine} strokeWidth={5} />
          {force > 0 && <G>
            <Line x1={x} y1={y + 31} x2={x + width * force / weight} y2={y + 31} stroke={p.force} strokeWidth={5} />
            <Path d={`M328,${y + 15 - 7 * arrow} v${14 * arrow} l-4,${-4 * arrow} m4,${4 * arrow} l4,${-4 * arrow}`}
              stroke={p.forceText} strokeWidth={2.2} fill="none" />
          </G>}
        </G>}
      </G>;
    })}
  </G>;
}
