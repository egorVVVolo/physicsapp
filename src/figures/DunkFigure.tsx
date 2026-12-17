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
export const DUNK_VB = { w: 340, h: 246 };

const PEN = { stand: [0.1, 0.45], can: [0.3, 0.6], hang: [0.5, 0.8], labels: [0.75, 0.98] } as const;
const K = 10.8; // viewBox units per cm
const CAN = { x: 44, w: 121, bottom: 222, surface: 132, top: 112 };
const CX = CAN.x + CAN.w / 2;
const CYL = { x: 179, w: 31, bottom: 222, top: 148, perCm3: 0.59 };

export function dunkParams(fig: DunkFig, live?: number): string {
  if (live !== undefined) return `${fixed(fig.h * 100, 0)} cm block · fresh trial`;
  return `steel ${fig.m} kg, ${fig.rho} kg m⁻³`;
}

type Props = { fig: DunkFig; live?: number; clock?: DrawClock; guided?: boolean; focusWaterline?: boolean };

export function DunkFigure({ fig, live, clock = STILL, guided = false, focusWaterline = false }: Props) {
  const { palette: p, material: m, level } = useTheme();
  const c = level(levelColors.fluids);
  const { depth, side, meter, overflow, rows, faces } = dunkReadout(fig, live);
  const bw = side * K;
  const bh = fig.h * 100 * K;
  const bottom = CAN.surface + depth * 100 * K;
  const top = bottom - bh;
  // Move the hanging block, not the stand or meter. The string is long enough
  // for every marked depth while the spring instrument stays dry.
  const trial = live === undefined ? 'Block fully under water.' : `Fresh trial. Bottom depth d: ${fixed(live, 1)} cm.`;
  const visibleRows = guided ? rows.filter(r => r.name === 'Reading T' || r.name === 'Overflow') : rows;
  const readings = visibleRows.map(r => `${r.name}: ${r.value.startsWith('?') ? 'hidden' : r.value}${r.force && r.direction ? ' ' + r.direction : ''}`);
  const waterForces = faces && !guided ? ` Water on base: ${sig(faces.base)} N up. Water on top: ${sig(faces.top)} N down.` : '';
  const description = `Block on a newtonmeter, can filled to its spout. ${trial} ${guided ? top < CAN.surface - 0.1 ? 'The top edge is above the waterline. ' : top > CAN.surface + 0.1 ? 'The top edge is below the waterline. ' : 'The top edge meets the waterline. ' : ''}${readings.join('. ')}.${waterForces}`;
  const vial = { ...CYL, surface: CYL.bottom - (overflow ?? 0) * CYL.perCm3 };
  return <G {...diagramLabel(Platform.OS, description)}>
    {stage(clock, PEN.stand, <G>
      <Path d="M5 230 H214" stroke={p.lineStrong} strokeWidth={2} />
      <Rect x={6} y={218} width={30} height={11} rx={3} fill={m.metalSide} stroke={p.draw} strokeWidth={1.6} />
      <Path d={`M21 218 V9 H${CX + 12}`} fill="none" stroke={p.draw} strokeWidth={5} strokeLinecap="round" />
      <Path d={`M21 25 L37 9`} fill="none" stroke={p.draw} strokeWidth={3} strokeLinecap="round" />
    </G>)}
    {stage(clock, PEN.can, <Water {...CAN} />)}
    {stage(clock, PEN.hang, <G>
      <Meter value={meter} blockTop={top} />
      <Block x={CX - bw / 2} y={top} w={bw} h={bh} />
      <Circle cx={CX} cy={top - 3} r={2.8} fill={p.draw} />
    </G>)}
    {stage(clock, PEN.can, <G>
      <Meniscus {...CAN} />
      <Glass {...CAN} />
      <Path d="M165 125 L200 139 V145 L165 132Z" fill={m.metal} stroke={p.draw} strokeWidth={1.7} strokeLinejoin="round" />
      <Water {...vial} />
      <Meniscus {...vial} />
      <Glass {...vial} />
      <Rect x={CYL.x - 6} y={CYL.bottom + 3} width={CYL.w + 12} height={4} rx={2} fill={p.draw} />
      {overflow === undefined
        ? <LabLabel x={194} y={195} text="?" color={p.label} size={22} />
        : <Path d={Array.from({ length: 11 }, (_, i) =>
          `M${CYL.x} ${CYL.bottom - (i + 1) * 10 * CYL.perCm3} h${(i + 1) % 5 === 0 ? 11 : 6}`).join(' ')}
          stroke={p.draw} strokeWidth={1.1} />}
    </G>)}
    {live !== undefined && stage(clock, PEN.labels, <G>
      <Path d={`M37 ${CAN.surface} H${CAN.x} M37 ${bottom} H${CX - bw / 2}`} stroke={p.label} strokeWidth={1.1} strokeDasharray="4 3" />
      {bottom > CAN.surface && <Dim a={[37, CAN.surface]} b={[37, bottom]} />}
      <LabLabel x={26} y={(CAN.surface + bottom) / 2 + 6} text="d" color={c.text} size={17} strong />
    </G>)}
    {focusWaterline && <G>
      <Path d={`M${CAN.x + 5} ${CAN.surface} H${CAN.x + CAN.w - 6}`} stroke={c.text}
        strokeWidth={2.2} strokeDasharray="4.5 4.5" />
      <Path d={`M${CX - bw / 2} ${top} h${bw}`} stroke={p.ink} strokeWidth={4} strokeLinecap="round" />
      <Circle cx={CX - bw / 2} cy={top} r={4.5} fill={p.page} stroke={p.ink} strokeWidth={2} />
    </G>}
    {faces && !guided && stage(clock, PEN.labels, <G>
      <FacePush x={CX - 15} y={bottom} force={faces.base} up />
      <FacePush x={CX + 15} y={top} force={faces.top} />
      <LabLabel x={105} y={240} text="Water pushes" color={p.label} size={17} />
    </G>)}
    {stage(clock, PEN.labels, <Panel rows={visibleRows} guided={guided} />)}
  </G>;
}

/** The two water forces share a scale, with no minimum nonzero arrow size. */
function FacePush({ x, y, force, up }: { x: number; y: number; force: number; up?: boolean }) {
  const { palette: p } = useTheme();
  if (force <= 0) return null;
  const length = force * 22;
  const direction = up ? -1 : 1;
  const end = y + direction * length;
  const head = -direction * Math.min(7, length * 0.5);
  return <Path d={`M${x} ${y} V${end} l${-Math.abs(head) * 0.72} ${head} m${Math.abs(head) * 0.72} ${-head} l${Math.abs(head) * 0.72} ${head}`}
    fill="none" stroke={p.forceText} strokeWidth={3.5} strokeLinejoin="round" strokeLinecap="round" />;
}

/** Masking a reading also removes the pointer; its position would give T away. */
function Meter({ value, blockTop }: { value?: number; blockTop: number }) {
  const { palette: p, material: m } = useTheme();
  const pointer = value === undefined ? undefined : 21 + 3.2 * value;
  return <G>
    <Path d={`M${CX} 7 V${blockTop - 1}`} stroke={p.draw} strokeWidth={1.8} />
    <Rect x={CX - 18} y={12} width={36} height={50} rx={8} fill={m.woodSide} stroke={p.draw} strokeWidth={1.8} />
    <Rect x={CX - 13} y={13} width={27} height={46} rx={6} fill={m.wood} />
    <Rect x={CX - 9} y={17} width={18} height={40} rx={4} fill={p.page} stroke={p.label} strokeWidth={1.2} />
    {pointer !== undefined && <G>
      <Path d={Array.from({ length: 11 }, (_, i) => `M${CX - 9} ${21 + i * 3.2} h${i % 5 === 0 ? 9 : 5}`).join(' ')}
        stroke={p.label} strokeWidth={1.1} />
      <Path d={`M${CX + 10} ${pointer - 4} l-13 4 l13 4Z`} fill={p.forceText} />
      <Line x1={CX - 9} y1={pointer} x2={CX + 10} y2={pointer} stroke={p.forceText} strokeWidth={2.2} />
    </G>}
  </G>;
}

/** Keep a single instrument reading. Three forces share the same scale. */
function Panel({ rows, guided }: Pick<ReturnType<typeof dunkReadout>, 'rows'> & { guided: boolean }) {
  const { palette: p, level } = useTheme();
  const c = level(levelColors.fluids);
  const x = 225;
  const width = 105;
  const W = rows[0].force;
  const shown = rows.filter(r => r.name !== 'Mass' && r.name !== 'Density');
  return <G>
    {shown.map(({ name, value, force }, i) => {
      const y = W ? 19 + i * 56 : shown.length === 1 ? 117 : 29 + i * 71;
      const title = name === 'Reading T' ? 'Meter T' : name;
      return <G key={name}>
        <LabLabel x={x} y={y} text={title} color={p.label} size={guided ? 22 : 17} anchor="start" />
        <LabLabel x={x} y={y + 31} text={value} color={name === 'Overflow' || title === 'Meter T' ? c.text : p.ink}
          size={guided ? 29 : 24} anchor="start" strong />
        {W !== undefined && force !== undefined && <G>
          <Line x1={x} y1={y + 38} x2={x + width} y2={y + 38} stroke={p.paperLine} strokeWidth={4} />
          <Line x1={x} y1={y + 38} x2={x + width * force / W} y2={y + 38} stroke={p.force} strokeWidth={4} />
        </G>}
      </G>;
    })}
  </G>;
}
