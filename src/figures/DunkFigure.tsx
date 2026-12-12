// Each depth is a fresh, settled trial. The can starts full to the spout and
// the cylinder catches the volume displaced; it never pours back up the spout.
import { Platform } from 'react-native';
import { Circle, G as Group, Line, Path, Rect } from 'react-native-svg';
import { fixed, sig } from '@/physics/format';
import type { DunkFig } from '@/content/types';
import { useTheme } from '@/theme/ThemeContext';
import { stroke } from '@/theme/tokens';
import { STILL, type DrawClock } from './anim';
import { Hatch, MonoLabel } from './draw';
import { Dim, stage } from './kit';
import { diagramLabel, dunkReadout } from './fluids-layout';

export { dunkNumbers } from './fluids-layout';
export const DUNK_VB = { w: 340, h: 230 };

const PEN = { ground: [0, 0.25], stand: [0.1, 0.45], can: [0.3, 0.6], hang: [0.5, 0.8], labels: [0.75, 0.98] } as const;
const BENCH = 210;
const K = 8; // viewBox units per cm
const CAN = { x1: 92, x2: 172, bottom: 206, top: 114 };
const SURFACE = 128;
const CX = 132;
const CYL = { x1: 196, x2: 216, bottom: 206, top: 136, perCm3: 0.44 };
const METER = { h: 40, w: 16, string: 40 };

export function dunkParams(fig: DunkFig, live?: number): string {
  if (live !== undefined) return 'Fresh can at each depth';
  return `steel ${fig.m} kg, ${fig.rho} kg m⁻³`;
}

type Props = { fig: DunkFig; live?: number; clock?: DrawClock };

export function DunkFigure({ fig, live, clock = STILL }: Props) {
  const { palette: p, soft, material: m } = useTheme();
  const { depth, side, meter, overflow, rows } = dunkReadout(fig, live);
  const bw = side * K;
  const bh = fig.h * 100 * K;
  const yb = SURFACE + depth * 100 * K;
  const ytop = yb - bh;
  const meterTop = ytop - METER.string - METER.h;
  const armY = meterTop - 6;
  const win = { y1: meterTop + 7, y2: meterTop + METER.h - 7 };
  const pointer = meter === undefined ? undefined : win.y1 + ((win.y2 - win.y1) * meter) / 10;
  const ticks: string[] = [];
  for (let i = 0; i <= 10; i++) ticks.push(`M${CX - 4},${win.y1 + ((win.y2 - win.y1) * i) / 10} h${i % 5 === 0 ? 5 : 3}`);
  const cylWater = overflow === undefined ? undefined : overflow * CYL.perCm3;
  const cylTicks: string[] = [];
  for (let v = 10; v * CYL.perCm3 < CYL.bottom - CYL.top - 4; v += 10) cylTicks.push(`M${CYL.x1},${CYL.bottom - v * CYL.perCm3} h${v % 50 === 0 ? 7 : 4}`);

  const trial = live === undefined ? 'Block fully under water.' : `Fresh trial. Bottom depth d: ${fixed(live, 1)} cm.`;
  const readings = rows.map(r => `${r.name}: ${r.value.startsWith('?') ? 'hidden' : r.value}${r.force && r.direction ? ' ' + r.direction : ''}`);
  const description = `Block on a newtonmeter, can filled to its spout. ${trial} ${readings.join('. ')}.`;
  return (
    <Group {...diagramLabel(Platform.OS, description)}>
      {stage(clock, PEN.ground, <Hatch x1={8} x2={222} y={BENCH} color={p.draw} clock={clock} from={PEN.ground[0]} to={PEN.ground[1]} />)}

      {stage(clock, PEN.stand,
        <Group>
          <Rect x={14} y={BENCH - 6} width={56} height={6} rx={2} fill={soft.metal.fill} stroke={p.draw} strokeWidth={stroke.thin} />
          <Line x1={30} y1={BENCH - 6} x2={30} y2={6} stroke={p.draw} strokeWidth={stroke.force} />
          <Rect x={25} y={armY - 5} width={10} height={10} rx={2} fill={soft.metal.fill} stroke={p.draw} strokeWidth={stroke.thin} />
          <Line x1={35} y1={armY} x2={CX + 4} y2={armY} stroke={p.draw} strokeWidth={stroke.body} />
          <Path d={`M${CX},${armY} V${meterTop}`} stroke={p.draw} strokeWidth={stroke.thin} />
        </Group>,
      )}

      {stage(clock, PEN.can,
        <Group>
          <Rect x={CAN.x1} y={SURFACE} width={CAN.x2 - CAN.x1} height={CAN.bottom - SURFACE} fill={m.water} />
          {cylWater !== undefined && cylWater > 0 && (
            <Group>
              <Rect x={CYL.x1} y={CYL.bottom - cylWater} width={CYL.x2 - CYL.x1} height={cylWater} fill={m.water} />
              <Line x1={CYL.x1} y1={CYL.bottom - cylWater} x2={CYL.x2} y2={CYL.bottom - cylWater} stroke={p.draw} strokeWidth={stroke.thin} />
            </Group>
          )}
        </Group>,
      )}

      {stage(clock, PEN.hang,
        <Group>
          <Rect x={CX - METER.w / 2} y={meterTop} width={METER.w} height={METER.h} rx={5} fill={soft.metal.fill} stroke={p.draw} strokeWidth={stroke.thin} />
          <Rect x={CX - 4} y={win.y1 - 2} width={8} height={win.y2 - win.y1 + 4} fill={p.paper} stroke={p.draw} strokeWidth={stroke.hair} />
          {pointer !== undefined && (
            <Group>
              <Path d={ticks.join(' ')} stroke={p.label} strokeWidth={stroke.hair} />
              <Line x1={CX - 6} y1={pointer} x2={CX + 6} y2={pointer} stroke={p.ink} strokeWidth={stroke.body} />
            </Group>
          )}
          <Line x1={CX} y1={meterTop + METER.h} x2={CX} y2={ytop} stroke={p.draw} strokeWidth={stroke.thin} />
          <Circle cx={CX} cy={ytop} r={1.6} fill={p.draw} />
          <Rect x={CX - bw / 2} y={ytop} width={bw} height={bh} rx={3} fill={soft.B.fill} stroke={soft.B.edge} strokeWidth={2} />
          {fig.reading && (
            <Group>
              <Rect x={43} y={meterTop + 7} width={73} height={26} rx={4} fill={p.paper} stroke={p.paperLine} strokeWidth={stroke.thin} />
              <MonoLabel x={79.5} y={meterTop + 25} text={meter === undefined ? '? N' : `${sig(meter)} N`} color={p.ink} size={16} />
            </Group>
          )}
        </Group>,
      )}

      {stage(clock, PEN.can,
        <Group>
          <Line x1={CAN.x1} y1={SURFACE} x2={CAN.x2} y2={SURFACE} stroke={p.draw} strokeWidth={stroke.thin} />
          <Path d={`M${CAN.x1 - 2},${CAN.top} V${CAN.bottom + 2} H${CAN.x2 + 2} V${CAN.top}`} stroke={p.draw} strokeWidth={stroke.force} fill="none" strokeLinejoin="round" />
          <Path d={`M${CAN.x2 + 2},${SURFACE - 3} L${CYL.x1 + 8},${SURFACE + 3} M${CAN.x2 + 2},${SURFACE + 3} L${CYL.x1 + 6},${SURFACE + 9}`} stroke={p.draw} strokeWidth={stroke.body} fill="none" />
          <Path d={`M${CYL.x1},${CYL.top} V${CYL.bottom} H${CYL.x2} V${CYL.top}`} stroke={p.draw} strokeWidth={stroke.body} fill="none" />
          <Rect x={CYL.x1 - 5} y={CYL.bottom} width={CYL.x2 - CYL.x1 + 10} height={3} fill={p.draw} />
          {overflow === undefined
            ? <MonoLabel x={(CYL.x1 + CYL.x2) / 2} y={178} text="?" color={p.label} size={18} />
            : <Path d={cylTicks.join(' ')} stroke={p.label} strokeWidth={stroke.hair} />}
        </Group>,
      )}

      {live !== undefined && stage(clock, PEN.labels,
        <Group>
          <Path d={`M68,${SURFACE} H${CAN.x1} M68,${yb} H${CX - bw / 2}`} stroke={p.label} strokeWidth={stroke.hair} strokeDasharray="4 3" />
          <Dim a={[68, SURFACE]} b={[68, yb]} />
          <MonoLabel x={54} y={(SURFACE + yb) / 2 + 5} text="d" color={p.ink} size={16} />
        </Group>,
      )}
      {stage(clock, PEN.labels, <Panel rows={rows} />)}
    </Group>
  );
}

/** Direction is separate from magnitude: the bars share a zero and a newton scale.
 * The smallest U would be less than one pixel as an arrow on the block. */
function Panel({ rows }: Pick<ReturnType<typeof dunkReadout>, 'rows'>) {
  const { palette: p } = useTheme();
  const x = 230;
  const width = 103;
  const weight = rows[0].force;
  return (
    <Group>
      {rows.map(({ name, value, force, direction }, i) => {
        const y = weight ? 22 + i * 54 : 39 + i * 66;
        const arrow = direction === 'up' ? -1 : 1;
        return (
          <Group key={name}>
            <MonoLabel x={x} y={y} text={name} color={p.label} size={16} anchor="start" />
            <MonoLabel x={x} y={y + 22} text={value} color={p.ink} size={16} anchor="start" />
            {weight !== undefined && force !== undefined && (
              <Group>
                <Line x1={x} y1={y + 31} x2={x + width} y2={y + 31} stroke={p.paperLine} strokeWidth={4} />
                {force > 0 && (
                  <Group>
                    <Line x1={x} y1={y + 31} x2={x + width * force / weight} y2={y + 31} stroke={p.force} strokeWidth={4} strokeLinecap="butt" />
                    <Path d={`M328,${y - 5 - 6 * arrow} v${12 * arrow} l-4,${-4 * arrow} m4,${4 * arrow} l4,${-4 * arrow}`} stroke={p.forceText} strokeWidth={2} fill="none" />
                  </Group>
                )}
              </Group>
            )}
          </Group>
        );
      })}
    </Group>
  );
}
