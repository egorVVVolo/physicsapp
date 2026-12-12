// The falling-ball lab. The ruler tracks centres, not the enlarged edges of the
// balls. Right-hand insets show measurements or a separate steady-state balance.
import { useContext, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import { Circle, G as Group, Line, Path, Rect } from 'react-native-svg';
import { fixed } from '@/physics/format';
import { glycerolViscosity, RHO_GLYCEROL, stokesFall, stokesTerminal } from '@/physics/viscosity';
import type { TubeFig } from '@/content/types';
import { useTheme } from '@/theme/ThemeContext';
import { stroke } from '@/theme/tokens';
import { useReducedMotionPref } from '@/ui/parts';
import { STILL, useLoopTime, type DrawClock } from './anim';
import { ForceArrow, ForceLetter, Hatch, MonoLabel, SheetMinText } from './draw';
import { Ball, stage } from './kit';
import { BANDS, TUBE, ballRadius, diagramLabel, tubeCentre, tubePanel } from './fluids-layout';

export { BANDS } from './fluids-layout';
export const TUBE_VB = { w: 340, h: 230 };

const PEN = { ground: [0, 0.25], tube: [0.1, 0.5], liquid: [0.3, 0.6], balls: [0.5, 0.75], labels: [0.72, 0.98] } as const;
const BENCH = 216;
const PX = 156;
const WARM_SECONDS = 5;
const Y = (cm: number) => TUBE.zero + cm * TUBE.perCm;
type PanelData = ReturnType<typeof tubePanel>;

export const tubePlays = (fig: TubeFig): boolean => fig.play === true;

export function tubeParams(fig: TubeFig, live?: number): string {
  if (live !== undefined) return `glycerol, ${RHO_GLYCEROL} kg m⁻³`;
  return `glycerol ${RHO_GLYCEROL} kg m⁻³, ${fig.T} °C`;
}

function clipLength(fig: TubeFig, data: PanelData, eta: number) {
  if (data.panel === 'timing') return data.start + data.total + 0.9;
  if (data.panel === 'warm') return WARM_SECONDS;
  const speeds = fig.balls.map(r => stokesTerminal(r, fig.rho, RHO_GLYCEROL, eta));
  return Math.min(10, 0.265 / Math.max(...speeds));
}

type Props = { fig: TubeFig; live?: number; playing: boolean; clock?: DrawClock };

export function TubeFigure({ fig, live, playing, clock = STILL }: Props) {
  const { palette: p, material: m } = useTheme();
  const reduced = useReducedMotionPref();
  const compact = useContext(SheetMinText) > 0;
  const [startedStill] = useState(!playing);
  const T = live ?? fig.T;
  const eta = glycerolViscosity(T);
  const data = useMemo(() => tubePanel(fig, T), [fig, T]);
  const length = clipLength(fig, data, eta);
  // Warm: compare independent releases at the same instant, not a velocity
  // integrated through a mixture of past temperatures. Replay resets to zero.
  const plays = tubePlays(fig) || (data.panel === 'warm' && live !== undefined);
  const loop = useLoopTime(plays && playing && !clock.on && !reduced, length, `${fig.play}${fig.panel}`, 1.2);
  const still = reduced || compact || (startedStill && !playing && loop === 0);
  const t = plays ? (still ? length : loop) : (fig.at ?? (data.panel === 'warm' ? WARM_SECONDS : 0));
  const lanes = fig.balls.length === 1 ? [84] : [73, 96];
  const elapsed = data.panel === 'warm' || fig.at !== undefined ? ` After ${fixed(t, 1)} s.` : '';
  const label = `Glycerol. Ball centres measured from release. Tube balls enlarged five times.${elapsed} ${data.label}`;

  return (
    <Group {...diagramLabel(Platform.OS, label)}>
      {stage(clock, PEN.ground, <Hatch x1={12} x2={142} y={BENCH} color={p.draw} clock={clock} from={PEN.ground[0]} to={PEN.ground[1]} />)}
      {stage(clock, PEN.liquid,
        <Group>
          <Rect x={TUBE.x1} y={TUBE.surface} width={TUBE.x2 - TUBE.x1} height={TUBE.bottom - TUBE.surface} fill={m.water} />
          <Line x1={TUBE.x1} y1={TUBE.surface} x2={TUBE.x2} y2={TUBE.surface} stroke={p.draw} strokeWidth={stroke.thin} />
        </Group>,
      )}
      {stage(clock, PEN.tube, <Glass />)}
      {stage(clock, PEN.balls,
        <Group>
          {fig.balls.map((r, i) => {
            const fall = stokesFall(t, r, fig.rho, RHO_GLYCEROL, eta);
            return <Ball key={i} look="steel" tone={i === 0 ? 'A' : 'B'} x={lanes[i]} y={tubeCentre(r, fall.s)} r={ballRadius(r)} />;
          })}
        </Group>,
      )}
      {stage(clock, PEN.labels,
        <Group>
          <Panel data={data} rho={fig.rho} t={t} />
          <MonoLabel x={PX} y={218} text={fig.balls.length === 1 ? 'Tube ball ×5' : 'Tube balls ×5'} color={p.label} size={16} anchor="start" />
        </Group>,
      )}
    </Group>
  );
}

/** Leave a clear sight line through each band so it cannot hide the crossing. */
function Glass() {
  const { palette: p, soft } = useTheme();
  const ticks: string[] = [];
  for (let cm = 0; cm <= 30; cm++) ticks.push(`M46,${Y(cm)} h${cm % 10 === 0 ? 7 : cm % 5 === 0 ? 5 : 3}`);
  return (
    <Group>
      <Path d={`M${TUBE.x1 - 2},${TUBE.top} V${TUBE.bottom + 2} H${TUBE.x2 + 2} V${TUBE.top}`} stroke={p.draw} strokeWidth={stroke.force} fill="none" strokeLinejoin="round" />
      <Rect x={TUBE.x1 - 12} y={TUBE.bottom + 2} width={TUBE.x2 - TUBE.x1 + 24} height={6} rx={3} fill={soft.metal.fill} stroke={p.draw} strokeWidth={stroke.thin} />
      {BANDS.map(cm => (
        <Group key={cm}>
          <Path d={`M51,${Y(cm)} h13 M104,${Y(cm)} h13`} stroke={p.draw} strokeWidth={5} />
          <Line x1={64} y1={Y(cm)} x2={104} y2={Y(cm)} stroke={p.label} strokeDasharray="3 3" strokeWidth={stroke.thin} />
          <MonoLabel x={123} y={Y(cm) + 5} text={String(cm)} color={p.label} size={16} anchor="start" />
        </Group>
      ))}
      <Line x1={46} y1={TUBE.zero} x2={46} y2={Y(30)} stroke={p.draw} strokeWidth={stroke.thin} />
      <Path d={ticks.join(' ')} stroke={p.label} strokeWidth={stroke.hair} />
      {[0, 10, 20, 30].map(cm => (
        <MonoLabel key={cm} x={41} y={Y(cm) + 4} text={cm === 0 ? '0 cm' : String(cm)} color={p.label} size={16} anchor="end" />
      ))}
    </Group>
  );
}

function Panel({ data, rho, t }: { data: PanelData; rho: number; t: number }) {
  const { palette: p, soft } = useTheme();
  if (data.panel === 'speeds') {
    return (
      <Group>
        <MonoLabel x={PX} y={26} text={data.title} color={p.ink} size={17} anchor="start" />
        {data.rows.map((row, i) => {
          const y = 60 + i * 58;
          return (
            <Group key={i}>
              <Line x1={159} y1={y - 11} x2={159} y2={y + 24} stroke={(i === 0 ? soft.A : soft.B).edge} strokeWidth={3} />
              <MonoLabel x={171} y={y} text={`${row.diameter} ball`} color={p.label} size={16} anchor="start" />
              <MonoLabel x={171} y={y + 23} text={row.value} color={p.ink} size={17} anchor="start" />
            </Group>
          );
        })}
        <MonoLabel x={PX} y={178} text={`Steel: ${rho} kg m⁻³`} color={p.label} size={16} anchor="start" />
      </Group>
    );
  }
  if (data.panel === 'timing') {
    const elapsed = Math.max(0, Math.min(data.total, t - data.start));
    return (
      <Group>
        <MonoLabel x={PX} y={22} text="Time the centre" color={p.label} size={17} anchor="start" />
        <Stopwatch x={175} y={56} t={elapsed} />
        <MonoLabel x={205} y={62} text={t < data.start ? 'Ready' : `${fixed(elapsed, 2)} s`} color={p.ink} size={20} anchor="start" />
        {/* The recorded duration stays available before, during and after Replay. */}
        <MonoLabel x={PX} y={100} text={data.record} color={p.ink} size={17} anchor="start" />
        <MonoLabel x={PX} y={128} text={`Radius ${data.radius}`} color={p.ink} size={16} anchor="start" />
        <MonoLabel x={PX} y={156} text={`W  ${data.weight}`} color={p.forceText} size={16} anchor="start" />
        <MonoLabel x={PX} y={184} text={`U  ${data.up}`} color={p.forceText} size={16} anchor="start" />
      </Group>
    );
  }
  if (data.panel === 'warm') {
    return (
      <Group>
        <Thermometer x={184} T={data.T} />
        <MonoLabel x={210} y={22} text={data.ball} color={p.label} size={16} anchor="start" />
        <MonoLabel x={210} y={45} text={`After ${fixed(t, 1)} s`} color={p.ink} size={16} anchor="start" />
        <MonoLabel x={210} y={76} text={data.temp} color={p.ink} size={17} anchor="start" />
        <MonoLabel x={210} y={108} text="Viscosity η" color={p.label} size={16} anchor="start" />
        <MonoLabel x={210} y={130} text={data.viscosity} color={p.ink} size={16} anchor="start" />
        <MonoLabel x={210} y={162} text="Terminal v" color={p.label} size={16} anchor="start" />
        <MonoLabel x={210} y={184} text={data.v} color={p.ink} size={16} anchor="start" />
      </Group>
    );
  }
  if (data.panel === 'weights') {
    return (
      <Group>
        <MonoLabel x={PX} y={22} text="Weights · balls ×20" color={p.label} size={16} anchor="start" />
        {data.rows.map((row, i) => {
          const x = i === 0 ? 198 : 290;
          const rr = ballRadius(row.radius, 20);
          const y = 149 + i * 30;
          return (
            <Group key={i}>
              <Ball look="steel" tone={i === 0 ? 'A' : 'B'} x={x} y={59} r={rr} />
              <Path d={`M${x - rr},93 H${x + rr} M${x - rr},89 v8 M${x + rr},89 v8`} stroke={p.label} strokeWidth={stroke.thin} />
              <MonoLabel x={x} y={116} text={row.diameter} color={p.ink} size={16} />
              <MonoLabel x={PX} y={y} text={i === 0 ? 'Small' : 'Large'} color={p.label} size={16} anchor="start" />
              <MonoLabel x={334} y={y} text={row.value} color={p.forceText} size={16} anchor="end" />
            </Group>
          );
        })}
      </Group>
    );
  }
  if (data.panel === 'forces') return <Forces data={data} />;
  return null;
}

/** One scale. F starts exactly at U’s tip; before Check there is no guessed
 * arrow length that could make the forces look unbalanced at steady speed. */
function Forces({ data }: { data: Extract<PanelData, { panel: 'forces' }> }) {
  const { palette: p } = useTheme();
  const cx = 176;
  const cy = 106;
  const k = 64 / data.W;
  const uTop = cy - data.U * k;
  const rows = [['Drag F', data.drag], ['Upthrust U', data.up], ['Weight W', data.weight]];
  return (
    <Group>
      <MonoLabel x={PX} y={19} text="At steady speed" color={p.ink} size={17} anchor="start" />
      <Ball look="steel" x={cx} y={cy} r={ballRadius(data.r, 20)} />
      <ForceArrow x1={cx} y1={cy} x2={cx} y2={cy + data.W * k} color={p.force} width={3} />
      <ForceLetter x={cx + 16} y={169} text="W" color={p.forceText} size={16} anchor="start" />
      <ForceArrow x1={cx} y1={cy} x2={cx} y2={uTop} color={p.force} width={3} />
      <ForceLetter x={cx + 16} y={102} text="U" color={p.forceText} size={16} anchor="start" />
      {data.F === undefined
        ? <MonoLabel x={cx} y={60} text="?" color={p.forceText} size={19} />
        : <ForceArrow x1={cx} y1={uTop} x2={cx} y2={uTop - data.F * k} color={p.force} width={3} />}
      <ForceLetter x={cx + 16} y={58} text="F" color={p.forceText} size={16} anchor="start" />
      <Circle cx={cx} cy={cy} r={2.6} fill={p.force} />
      {rows.map(([name, value], i) => (
        <Group key={name}>
          <MonoLabel x={221} y={46 + 49 * i} text={name} color={p.label} size={16} anchor="start" />
          <MonoLabel x={221} y={68 + 49 * i} text={value} color={p.forceText} size={16} anchor="start" />
        </Group>
      ))}
      <MonoLabel x={PX} y={193} text="Inset ball ×20" color={p.label} size={16} anchor="start" />
    </Group>
  );
}

/** A stopwatch whose hand goes round once every 10 s. */
function Stopwatch({ x, y, t }: { x: number; y: number; t: number }) {
  const { palette: p } = useTheme();
  const a = (t / 10) * 2 * Math.PI;
  const r = 15;
  const ticks: string[] = [];
  for (let i = 0; i < 10; i++) {
    const b = (i / 10) * 2 * Math.PI;
    ticks.push(`M${x + Math.sin(b) * (r - 2)},${y - Math.cos(b) * (r - 2)} L${x + Math.sin(b) * (r - 5)},${y - Math.cos(b) * (r - 5)}`);
  }
  return (
    <Group>
      <Rect x={x - 3} y={y - r - 6} width={6} height={5} fill={p.draw} />
      <Circle cx={x} cy={y} r={r} fill={p.paper} stroke={p.draw} strokeWidth={stroke.body} />
      <Path d={ticks.join(' ')} stroke={p.label} strokeWidth={stroke.hair} />
      <Line x1={x} y1={y} x2={x + Math.sin(a) * (r - 4)} y2={y - Math.cos(a) * (r - 4)} stroke={p.ink} strokeWidth={stroke.body} strokeLinecap="round" />
      <Circle cx={x} cy={y} r={1.6} fill={p.ink} />
    </Group>
  );
}

/** A thermometer from 0 to 50 °C, its column at T. */
function Thermometer({ x, T }: { x: number; T: number }) {
  const { palette: p } = useTheme();
  const top = 46;
  const bottom = 176;
  const yT = bottom - ((bottom - top) * T) / 50;
  const marks: string[] = [];
  for (let c = 0; c <= 50; c += 10) marks.push(`M${x + 6},${bottom - ((bottom - top) * c) / 50} h5`);
  return (
    <Group>
      <Rect x={x - 5} y={top - 6} width={10} height={bottom - top + 10} rx={5} fill={p.paper} stroke={p.draw} strokeWidth={stroke.thin} />
      <Rect x={x - 2.2} y={yT} width={4.4} height={bottom - yT + 6} fill={p.draw} />
      <Circle cx={x} cy={bottom + 12} r={9} fill={p.draw} />
      <Path d={marks.join(' ')} stroke={p.label} strokeWidth={stroke.hair} />
      {[0, 20, 40].map((c) => (
        <MonoLabel key={c} x={x - 9} y={bottom - ((bottom - top) * c) / 50 + 3} text={`${c}`} color={p.label} size={16} anchor="end" />
      ))}
    </Group>
  );
}
