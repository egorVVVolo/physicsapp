// The falling-ball lab. The ruler tracks centres, not the enlarged edges of the
// balls. Right-hand insets show measurements or a separate steady-state balance.
import { memo, useMemo } from 'react';
import { Platform } from 'react-native';
import { Circle, G as Group, Line, Path, Rect } from 'react-native-svg';
import { fixed } from '@/physics/format';
import { glycerolViscosity, RHO_GLYCEROL, stokesFall } from '@/physics/viscosity';
import type { TubeFig } from '@/content/types';
import { useTheme } from '@/theme/ThemeContext';
import { levelColors, stroke } from '@/theme/tokens';
import { STILL, type DrawClock } from './anim';
import { ForceArrow, ForceLetter } from './draw';
import { stage } from './kit';
import { Bead, Glass, LabLabel, Meniscus, Water, useFluidClip, type Clip } from './FluidMaterials';
import { BANDS, TUBE, WARM_SECONDS, ballRadius, diagramLabel, tubeCentre, tubePanel, tubeDuration } from './fluids-layout';

export { BANDS } from './fluids-layout';
export const TUBE_VB = { w: 340, h: 230 };

const PEN = { tube: [0.1, 0.5], balls: [0.5, 0.75], labels: [0.72, 0.98] } as const;
const PX = 156;
const Y = (cm: number) => TUBE.zero + cm * TUBE.perCm;
type PanelData = ReturnType<typeof tubePanel>;

export const tubePlays = (fig: TubeFig): boolean => fig.play === true;

export function tubeParams(fig: TubeFig, live?: number): string {
  if (live !== undefined) return `glycerol, ${RHO_GLYCEROL} kg m⁻³`;
  return `glycerol ${RHO_GLYCEROL} kg m⁻³, ${fig.T} °C`;
}

type Props = Clip & { fig: TubeFig; live?: number; clock?: DrawClock };
const SINGLE = [85];
const PAIR = [67, 107];

export function TubeFigure({ fig, live, playing, still, setEnded, clock = STILL }: Props) {
  const { palette: p, level } = useTheme();
  const c = level(levelColors.fluids);
  const T = live ?? fig.T;
  const eta = glycerolViscosity(T);
  const data = useMemo(() => tubePanel(fig, T), [fig, T]);
  const length = tubeDuration(fig, data, eta);
  // All temperature comparisons use the same release time. Moving the slider
  // changes viscosity, never how many seconds have already elapsed.
  const plays = tubePlays(fig) || (data.panel === 'warm' && live !== undefined);
  const elapsed = useFluidClip({ playing: playing && !clock.on, still, setEnded },
    `${fig.panel}:${fig.balls.length}`, plays ? length : 0);
  const t = plays ? elapsed : (fig.at ?? (data.panel === 'warm' ? WARM_SECONDS : 0));
  const pair = fig.balls.length > 1;
  const lanes = pair ? PAIR : SINGLE;
  const centre = (radius: number, time: number, viscosity = eta) =>
    tubeCentre(radius, stokesFall(time, radius, fig.rho, RHO_GLYCEROL, viscosity).s);
  const recorded = data.panel === 'warm' || fig.at !== undefined ? ` After ${fixed(t, 1)} s.` : '';
  const label = `Glycerol. Ball centres measured from release. Tube balls enlarged five times.${pair ? ' Two separate trials.' : ''}${recorded} ${data.label}`;
  const trail = data.panel === 'speeds' && !pair;
  return <Group {...diagramLabel(Platform.OS, label)}>
    {stage(clock, PEN.tube, <Rack pair={pair} />)}
    {stage(clock, PEN.balls, <Group>
      {fig.balls.map((r, i) => <Group key={i}>
        {trail && Array.from({ length: Math.floor(t / 2) }, (_, j) =>
          <Circle key={j} cy={centre(r, 2 * (j + 1))} cx={lanes[i]} r={2.8} fill="none" stroke={c.text} strokeWidth={1.4} />)}
        {data.panel === 'warm' && <Circle cx={lanes[i]} cy={centre(r, t, glycerolViscosity(fig.T))}
          r={6} fill="none" stroke={c.text} strokeWidth={1.8} />}
        <Bead x={lanes[i]} y={centre(r, t)} r={ballRadius(r)} />
      </Group>)}
    </Group>)}
    {stage(clock, PEN.labels, <Group>
      <Panel data={data} rho={fig.rho} t={t} reference={fig.T} />
      <LabLabel x={PX} y={218} text={pair ? 'Tube balls ×5' : 'Tube ball ×5'} color={p.label} size={16} anchor="start" />
    </Group>)}
  </Group>;
}

/** Each independent trial has its own tube. The two bands are cut through
 * the middle so the steel centre remains visible during a crossing. */
const Rack = memo(function Rack({ pair }: { pair: boolean }) {
  const { palette: p, material: m } = useTheme();
  const lanes = pair ? PAIR : SINGLE;
  return <Group>
    <Rect x={42} y={211} width={90} height={8} rx={3} fill={m.metalSide} stroke={p.draw} strokeWidth={1.5} />
    {lanes.map(cx => {
      const w = pair ? 31 : TUBE.x2 - TUBE.x1;
      const tube = { x: cx - w / 2, w, top: TUBE.top, bottom: TUBE.bottom, surface: TUBE.surface };
      return <Group key={cx}>
        <Water {...tube} />
        <Meniscus {...tube} />
        <Glass {...tube} />
        {BANDS.map(cm => <Group key={cm}>
          <Path d={`M${tube.x - 2} ${Y(cm)} H${cx - 9} M${cx + 9} ${Y(cm)} H${tube.x + w + 2}`}
            stroke={p.draw} strokeWidth={5} />
          <Path d={`M${cx - 9} ${Y(cm)} h18`} stroke={p.draw} strokeDasharray="3 3" strokeWidth={1.2} />
        </Group>)}
      </Group>;
    })}
    {BANDS.map(cm => <LabLabel key={cm} x={129} y={Y(cm) + 5} text={String(cm)} size={16} anchor="start" />)}
    <Line x1={42} y1={TUBE.zero} x2={42} y2={Y(30)} stroke={p.draw} strokeWidth={1.1} />
    <Path d={Array.from({ length: 31 }, (_, cm) => `M42 ${Y(cm)} h${cm % 10 === 0 ? 6 : cm % 5 === 0 ? 4 : 2}`).join(' ')}
      stroke={p.label} strokeWidth={1.2} />
    <LabLabel x={21} y={54} text="cm" color={p.label} size={16} />
    {[0, 10, 20, 30].map(cm =>
      <LabLabel key={cm} x={35} y={Y(cm) + 4} text={String(cm)} color={p.label} size={16} anchor="end" />)}
  </Group>;
});

function Panel({ data, rho, t, reference }: { data: PanelData; rho: number; t: number; reference: number }) {
  const { palette: p, level } = useTheme();
  const c = level(levelColors.fluids);
  if (data.panel === 'speeds') {
    const single = data.rows.length === 1;
    return <Group>
      <LabLabel x={PX} y={22} text={single ? 'Small ball' : data.title} color={c.text} strong size={18} anchor="start" />
      {data.rows.map((row, i) => {
        const y = 54 + i * 59;
        return <Group key={i}>
          <Bead x={180} y={y + 3} r={ballRadius(row.radius, 20)} />
          <LabLabel x={214} y={y} text={row.diameter} color={p.label} size={17} anchor="start" />
          <LabLabel x={214} y={y + 24} text={row.value} strong size={18} anchor="start" />
        </Group>;
      })}
      {single ? <Group>
        <LabLabel x={PX} y={124} text={`After ${fixed(t, 1)} s`} color={c.text} size={18} strong anchor="start" />
        <LabLabel x={PX} y={149} text="A mark every 2 s" size={16} anchor="start" />
      </Group> : <LabLabel x={PX} y={164} text={`Steel: ${rho} kg m⁻³`} color={p.label} size={16} anchor="start" />}
      <LabLabel x={PX} y={191} text="Inset ×20" color={p.label} size={16} anchor="start" />
    </Group>;
  }
  if (data.panel === 'timing') {
    const elapsed = Math.max(0, Math.min(data.total, t - data.start));
    return (
      <Group>
        <LabLabel x={PX} y={22} text="Time the centre" color={c.text} size={18} strong anchor="start" />
        <Stopwatch x={175} y={56} t={elapsed} />
        <LabLabel x={205} y={62} text={t < data.start ? 'Ready' : `${fixed(elapsed, 2)} s`} color={p.ink} size={20} anchor="start" />
        {/* The recorded duration stays available before, during and after Replay. */}
        <LabLabel x={PX} y={100} text={data.record} color={p.ink} size={17} anchor="start" />
        <LabLabel x={PX} y={128} text={`Radius ${data.radius}`} color={p.ink} size={16} anchor="start" />
        <LabLabel x={PX} y={156} text={`W  ${data.weight}`} color={p.forceText} size={16} anchor="start" />
        <LabLabel x={PX} y={184} text={`U  ${data.up}`} color={p.forceText} size={16} anchor="start" />
      </Group>
    );
  }
  if (data.panel === 'warm') {
    return (
      <Group>
        <Thermometer x={184} T={data.T} />
        <LabLabel x={210} y={22} text={data.ball} color={p.label} size={16} anchor="start" />
        <LabLabel x={210} y={47} text={`After ${fixed(t, 1)} s`} color={p.ink} size={16} anchor="start" />
        <LabLabel x={210} y={73} text={data.temp} strong color={c.text} size={19} anchor="start" />
        <LabLabel x={210} y={98} text="Viscosity η" color={p.label} size={16} anchor="start" />
        <LabLabel x={210} y={121} text={data.viscosity} color={p.ink} size={16} anchor="start" />
        <LabLabel x={210} y={146} text="Terminal v" color={p.label} size={16} anchor="start" />
        <LabLabel x={210} y={169} text={data.v} strong size={17} anchor="start" />
        <LabLabel x={210} y={193} text={`Ring: ${reference} °C`} color={c.text} size={16} anchor="start" />
      </Group>
    );
  }
  if (data.panel === 'weights') {
    return (
      <Group>
        <LabLabel x={PX} y={22} text="Weights · balls ×20" color={c.text} size={17} strong anchor="start" />
        {data.rows.map((row, i) => {
          const x = i === 0 ? 198 : 290;
          const rr = ballRadius(row.radius, 20);
          const y = 149 + i * 30;
          return (
            <Group key={i}>
              <Bead x={x} y={59} r={rr} />
              <Path d={`M${x - rr},93 H${x + rr} M${x - rr},89 v8 M${x + rr},89 v8`} stroke={p.label} strokeWidth={stroke.thin} />
              <LabLabel x={x} y={116} text={row.diameter} color={p.ink} size={16} />
              <LabLabel x={PX} y={y} text={i === 0 ? 'Small' : 'Large'} color={p.label} size={16} anchor="start" />
              <LabLabel x={334} y={y} text={row.value} color={p.forceText} size={16} anchor="end" />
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
      <LabLabel x={PX} y={19} text="At steady speed" color={p.ink} strong size={18} anchor="start" />
      <Bead x={cx} y={cy} r={ballRadius(data.r, 20)} />
      <ForceArrow x1={cx} y1={cy} x2={cx} y2={cy + data.W * k} color={p.force} width={3} />
      <ForceLetter x={cx + 16} y={169} text="W" color={p.forceText} size={16} anchor="start" />
      <ForceArrow x1={cx} y1={cy} x2={cx} y2={uTop} color={p.force} width={3} />
      <ForceLetter x={cx + 16} y={102} text="U" color={p.forceText} size={16} anchor="start" />
      {data.F === undefined
        ? <LabLabel x={cx} y={60} text="?" color={p.forceText} size={19} />
        : <ForceArrow x1={cx} y1={uTop} x2={cx} y2={uTop - data.F * k} color={p.force} width={3} />}
      <ForceLetter x={cx + 16} y={58} text="F" color={p.forceText} size={16} anchor="start" />
      <Circle cx={cx} cy={cy} r={2.6} fill={p.force} />
      {rows.map(([name, value], i) => (
        <Group key={name}>
          <LabLabel x={221} y={46 + 49 * i} text={name} color={p.label} size={16} anchor="start" />
          <LabLabel x={221} y={68 + 49 * i} text={value} color={p.forceText} size={16} anchor="start" />
        </Group>
      ))}
      <LabLabel x={PX} y={190} text="Inset ball ×20" color={p.label} size={16} anchor="start" />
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
      <Circle cx={x} cy={y} r={r + 3} fill={p.line} stroke={p.draw} strokeWidth={1.6} />
      <Circle cx={x} cy={y} r={r} fill={p.paper} stroke={p.draw} strokeWidth={stroke.body} />
      <Path d={ticks.join(' ')} stroke={p.label} strokeWidth={stroke.hair} />
      <Line x1={x} y1={y} x2={x + Math.sin(a) * (r - 4)} y2={y - Math.cos(a) * (r - 4)} stroke={p.ink} strokeWidth={stroke.body} strokeLinecap="round" />
      <Circle cx={x} cy={y} r={1.6} fill={p.ink} />
    </Group>
  );
}

/** A thermometer from 0 to 50 °C, its column at T. */
function Thermometer({ x, T }: { x: number; T: number }) {
  const { palette: p, level } = useTheme();
  const c = level(levelColors.fluids);
  const top = 46;
  const bottom = 176;
  const yT = bottom - ((bottom - top) * T) / 50;
  const marks: string[] = [];
  for (let c = 0; c <= 50; c += 10) marks.push(`M${x + 6},${bottom - ((bottom - top) * c) / 50} h5`);
  return (
    <Group>
      <Rect x={x - 5} y={top - 6} width={10} height={bottom - top + 10} rx={5} fill={p.paper} stroke={p.draw} strokeWidth={stroke.thin} />
      <Rect x={x - 2.2} y={yT} width={4.4} height={bottom - yT + 6} fill={c.text} />
      <Circle cx={x} cy={bottom + 12} r={9} fill={c.text} stroke={p.draw} strokeWidth={1.5} />
      <Path d={marks.join(' ')} stroke={p.label} strokeWidth={stroke.hair} />
      {[0, 20, 40].map((c) => (
        <LabLabel key={c} x={x - 9} y={bottom - ((bottom - top) * c) / 50 + 3} text={`${c}`} color={p.label} size={16} anchor="end" />
      ))}
    </Group>
  );
}
