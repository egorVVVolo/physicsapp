// The falling-ball lab. The ruler tracks centres, not the enlarged edges of the
// balls. Right-hand insets show measurements or a separate steady-state balance.
import { memo, useMemo } from 'react';
import { Platform } from 'react-native';
import { Circle, G as Group, Line, Path, Rect } from 'react-native-svg';
import { fixed, sig } from '@/physics/format';
import { glycerolViscosity, RHO_GLYCEROL, stokesFall } from '@/physics/viscosity';
import type { TubeFig } from '@/content/types';
import { useTheme } from '@/theme/ThemeContext';
import { levelColors, stroke } from '@/theme/tokens';
import { STILL, type DrawClock } from './anim';
import { ForceArrow } from './draw';
import { Bead, Glass, LabLabel, Meniscus, Water, useFluidClip, type Clip } from './FluidMaterials';
import { BALL_ZOOM, BANDS, TUBE, WARM_SECONDS, ballRadius, diagramLabel, tubeCentre, tubePanel, tubeDuration } from './fluids-layout';

export { BANDS } from './fluids-layout';
export const TUBE_VB = { w: 340, h: 242 };

const PX = 184;
const Y = (cm: number) => TUBE.zero + cm * TUBE.perCm;
type PanelData = ReturnType<typeof tubePanel>;

export const tubePlays = (fig: TubeFig): boolean => fig.play === true;

export function tubeParams(fig: TubeFig, live?: number): string {
  if (live !== undefined) return `glycerol, ${RHO_GLYCEROL} kg m⁻³`;
  return `glycerol ${RHO_GLYCEROL} kg m⁻³, ${fig.T} °C`;
}

type Props = Clip & { fig: TubeFig; live?: number; clock?: DrawClock; guidedTimer?: number };
const SINGLE = [94];
const PAIR = [63, 117];

export function TubeFigure({ fig, live, playing, still, setEnded, clock = STILL, guidedTimer }: Props) {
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
  const timerReading = data.panel === 'timing' ? Math.max(0, Math.min(data.total, t - data.start)) : 0;
  const label = guidedTimer
    ? `${T} °C glycerol. Time the ball centre between the 8 and 18 cm bands. Timer: ${fixed(timerReading, 2)} s. Replay at ${guidedTimer} times speed.`
    : `Glycerol. Ball centres measured from release. Ball markers enlarged ten times.${pair ? ' Two separate trials.' : ''}${recorded} ${data.label}`;
  const trail = data.panel === 'speeds' && !pair;
  return <Group {...diagramLabel(Platform.OS, label)}>
    {/* Show the rig before the release. The common first-draw clock may
        delay the first movement but must never hide the starting frame. */}
    <Rack pair={pair} />
    <Group>
      {fig.balls.map((r, i) => <Group key={i}>
        {trail && BANDS.map(cm => {
          const passed = centre(r, t) >= Y(cm);
          return <Circle key={'gate' + cm} cx={lanes[i] + 30} cy={Y(cm)} r={5}
            fill={passed ? c.text : p.page} stroke={c.text} strokeWidth={2} />;
        })}
        {trail && Array.from({ length: Math.floor(t / 2) }, (_, j) =>
          <Circle key={j} cy={centre(r, 2 * (j + 1))} cx={lanes[i]} r={3.4} fill={c.text} stroke={p.page} strokeWidth={1.2} />)}
        {data.panel === 'warm' && <Circle cx={lanes[i]} cy={centre(r, t, glycerolViscosity(fig.T))}
          r={ballRadius(r) + 0.9} fill="none" stroke={c.text} strokeWidth={2.2} />}
        <Bead x={lanes[i]} y={centre(r, t)} r={ballRadius(r)} />
        <Circle cx={lanes[i]} cy={centre(r, t)} r={1.35} fill={p.ink} />
      </Group>)}
    </Group>
    <Group>
      {guidedTimer ? <Group>
        <LabLabel x={PX} y={55} text={`${T} °C`} color={c.text} size={29} strong anchor="start" />
        <Path d={`M${PX} 73 H332`} stroke={p.lineStrong} />
        <LabLabel x={PX} y={117} text={`${fixed(timerReading, 2)} s`} color={p.ink} size={34} strong anchor="start" />
        <LabLabel x={PX} y={148} text="Over 10 cm" color={p.label} size={24} anchor="start" />
        <LabLabel x={PX} y={185} text={`Replay ×${guidedTimer}`} color={p.label} size={20} anchor="start" />
      </Group> : <Panel data={data} t={t} reference={fig.T} />}
      <LabLabel x={43} y={237} text={`Markers ×${BALL_ZOOM}`} color={p.label} size={16} anchor="start" />
    </Group>
  </Group>;
}

/** The interruptions in each gate leave room to see the bead centre. */
const Rack = memo(function Rack({ pair }: { pair: boolean }) {
  const { palette: p, material: m, level } = useTheme();
  const c = level(levelColors.fluids);
  const lanes = pair ? PAIR : SINGLE;
  return <Group>
    <Rect x={37} y={212} width={115} height={8} rx={3} fill={m.metalSide} stroke={p.draw} strokeWidth={1.6} />
    {lanes.map(cx => {
      const w = pair ? 46 : 84;
      const tube = { x: cx - w / 2, w, top: TUBE.top, bottom: TUBE.bottom, surface: TUBE.surface };
      return <Group key={cx}>
        <Water {...tube} />
        <Meniscus {...tube} />
        <Glass {...tube} />
        {BANDS.map(cm => <Group key={cm}>
          <Path d={`M${tube.x - 1} ${Y(cm)} H${cx - 14} M${cx + 14} ${Y(cm)} H${tube.x + w + 1}`}
            stroke={c.text} strokeWidth={5.5} />
          <Path d={`M${cx - 14} ${Y(cm)} h28`} stroke={c.text} strokeDasharray="3 4" strokeWidth={1.6} />
        </Group>)}
      </Group>;
    })}
    {BANDS.map(cm => <LabLabel key={cm} x={149} y={Y(cm) + 6} text={String(cm)} size={19} color={c.text} strong anchor="start" />)}
    <Line x1={35} y1={TUBE.zero} x2={35} y2={Y(30)} stroke={p.draw} strokeWidth={1.3} />
    <Path d={Array.from({ length: 31 }, (_, cm) => `M35 ${Y(cm)} h-${cm % 10 === 0 ? 7 : cm % 5 === 0 ? 4 : 2}`).join(' ')}
      stroke={p.label} strokeWidth={1.2} />
    <LabLabel x={15} y={62} text="cm" color={p.label} size={16} />
    {[0, 10, 20, 30].map(cm =>
      <LabLabel key={cm} x={25} y={Y(cm) + 5} text={String(cm)} color={p.label} size={17} anchor="end" />)}
  </Group>;
});

function Panel({ data, t, reference }: { data: PanelData; t: number; reference: number }) {
  const { palette: p, level } = useTheme();
  const c = level(levelColors.fluids);
  if (data.panel === 'speeds') {
    const single = data.rows.length === 1;
    return <Group>
      <LabLabel x={PX} y={29} text={single ? 'Small ball' : 'Terminal speed'} color={c.text} strong size={19} anchor="start" />
      {data.rows.map((row, i) => {
        const y = 63 + i * 74;
        return <Group key={i}>
          <Path d={`M${PX} ${y + 6} H332`} stroke={p.lineStrong} strokeWidth={1} />
          <LabLabel x={PX} y={y} text={i === 0 ? 'Small · ' + row.diameter : 'Large · ' + row.diameter} color={p.label} size={17} anchor="start" />
          <LabLabel x={PX} y={y + 38} text={row.value.replace('cm s⁻¹', 'cm/s')} color={p.ink} strong size={26} anchor="start" />
        </Group>;
      })}
      {single && <Group>
        <LabLabel x={PX} y={146} text={`After ${fixed(t, 1)} s`} color={c.text} size={23} strong anchor="start" />
        <LabLabel x={PX} y={176} text="Dot every 2 s" size={17} anchor="start" />
      </Group>}
    </Group>;
  }
  if (data.panel === 'timing') {
    const elapsed = Math.max(0, Math.min(data.total, t - data.start));
    const atEnd = elapsed >= data.total;
    return (
      <Group>
        <LabLabel x={PX} y={24} text={atEnd ? 'Measured' : 'Gate timer'} color={c.text} size={19} strong anchor="start" />
        <Stopwatch x={PX + 17} y={57} t={elapsed} />
        <LabLabel x={PX + 42} y={67} text={t < data.start ? 'Ready' : `${fixed(elapsed, 2)} s`} color={p.ink} strong size={26} anchor="start" />
        {/* Retain the recorded value during a replay; no need to wait before calculating. */}
        <LabLabel x={PX} y={99} text={atEnd ? 'Over 10.0 cm' : data.record} color={p.label} size={16} anchor="start" />
        <LabLabel x={PX} y={133} text={`Radius ${data.radius}`} color={p.ink} size={19} anchor="start" />
        <LabLabel x={PX} y={168} text={`W  ${data.weight}`} color={p.forceText} size={18} anchor="start" />
        <LabLabel x={PX} y={201} text={`U  ${data.up}`} color={p.forceText} size={18} anchor="start" />
      </Group>
    );
  }
  if (data.panel === 'warm') {
    return (
      <Group>
        <LabLabel x={PX} y={26} text={`After ${fixed(t, 1)} s`} color={p.label} size={17} anchor="start" />
        <LabLabel x={PX} y={54} text={data.temp} color={p.ink} strong size={25} anchor="start" />
        <LabLabel x={PX} y={85} text={`Ring: ${reference} °C`} color={c.text} size={18} anchor="start" />
        <Path d={`M${PX} 97 H332`} stroke={p.lineStrong} />
        <LabLabel x={PX} y={124} text="Viscosity η" color={p.label} size={17} anchor="start" />
        <LabLabel x={PX} y={154} text={data.viscosity} color={p.ink} strong size={23} anchor="start" />
        <LabLabel x={PX} y={185} text="Terminal speed" color={p.label} size={17} anchor="start" />
        <LabLabel x={PX} y={216} text={data.v.replace('cm s⁻¹', 'cm/s')} color={c.text} strong size={26} anchor="start" />
      </Group>
    );
  }
  if (data.panel === 'weights') {
    return (
      <Group>
        <LabLabel x={PX} y={27} text="Weight (μN)" color={c.text} size={22} strong anchor="start" />
        {data.rows.map((row, i) => {
          const x = i === 0 ? 216 : 294;
          const rr = ballRadius(row.radius, 22);
          return (
            <Group key={i}>
              <Bead x={x} y={65} r={rr} />
              <Path d={`M${x - rr},97 H${x + rr} M${x - rr},93 v8 M${x + rr},93 v8`} stroke={p.draw} strokeWidth={1.6} />
              <LabLabel x={x} y={123} text={row.diameter} color={p.ink} size={21} />
              <LabLabel x={x} y={183} text={row.force === undefined ? '?' : sig(row.force * 1e6)} color={p.forceText} size={27} strong />
            </Group>
          );
        })}
      </Group>
    );
  }
  if (data.panel === 'forces') return <Forces data={data} />;
  return null;
}

/** One scale. F starts at U's tip; don't invent a drag arrow before Check. */
function Forces({ data }: { data: Extract<PanelData, { panel: 'forces' }> }) {
  const { palette: p, level } = useTheme();
  const c = level(levelColors.fluids);
  const cx = 183;
  const cy = 115;
  const k = 76 / data.W;
  const uTop = cy - data.U * k;
  const rows = [['Drag F', data.drag], ['Upthrust U', data.up], ['Weight W', data.weight]];
  return (
    <Group>
      <LabLabel x={226} y={23} text="Steady fall" color={p.ink} strong size={19} anchor="start" />
      <Bead x={cx} y={cy} r={ballRadius(data.r, 29)} />
      <ForceArrow x1={cx} y1={cy} x2={cx} y2={cy + data.W * k} color={p.forceText} width={4.5} />
      <ForceArrow x1={cx} y1={cy} x2={cx} y2={uTop} color={c.text} width={4} />
      {data.F === undefined
        ? <LabLabel x={cx} y={56} text="?" color={p.forceText} size={26} strong />
        : <ForceArrow x1={cx} y1={uTop} x2={cx} y2={uTop - data.F * k} color={p.forceText} width={4.5} />}
      <Circle cx={cx} cy={cy} r={3.5} fill={p.ink} />
      {rows.map(([name, value], i) => (
        <Group key={name}>
          <LabLabel x={211} y={52 + 55 * i} text={name} color={i === 1 ? c.text : p.label} size={17} anchor="start" />
          <LabLabel x={211} y={83 + 55 * i} text={value.replace(' × ', '×')} color={p.ink} strong size={23} anchor="start" />
        </Group>
      ))}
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
