import { useId } from 'react';
import Svg, { Circle, ClipPath, Defs, G, Line, Path, Pattern, Rect, Text as SvgText } from 'react-native-svg';
import { tripBreaks, tripVelocity } from '@/physics/kinematics';
import { chase, curvedVelocity, signedTrip, signedTripDuration } from '@/physics/motion-lab';
import type { VelocityExperiment } from '@/content/types';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace } from '@/theme/tokens';
import { sample, type Point } from './plot';

const width = 360;
const left = 43;
const right = 338;
const top = 33;
const bottom = 199;
const journeyBreaks = tripBreaks(0, signedTripDuration, signedTrip);
const turnaround = journeyBreaks.find(t => tripVelocity(t, signedTrip) === 0)!;
const velocityAt = (t: number) => tripVelocity(t, signedTrip);
const journeyPoints: Point[] = [0, ...journeyBreaks, signedTripDuration].map(t => [t, velocityAt(t)]);
const curvePoints = sample(4, t => curvedVelocity(t).velocity);
const leaderPoints: Point[] = [0, 6].map(t => [t, chase(t).vA]);
const followerPoints: Point[] = [0, 6].map(t => [t, chase(t).vB]);

export function VelocityPlot({ experiment, time }: { experiment: VelocityExperiment; time: number }) {
  const { palette: p, dark } = useTheme();
  const id = useId();
  const hatch = `${id}-hatch`;
  const bounds = `${id}-bounds`;
  const { blue: { edge: blue }, teal: { edge: teal } } = motionTrace[dark ? 'dark' : 'light'];
  const paper = dark ? '#192230' : '#EFF5FC';
  const grid = dark ? '#344456' : '#CDDBEA';
  const journey = experiment === 'velocityJourney';
  const pursuit = experiment === 'velocityPursuit';
  const duration = journey ? signedTripDuration : pursuit ? 6 : 4;
  const min = journey ? -2 : 0;
  const max = journey ? 4 : pursuit ? 12 : 8;
  const vertical = journey ? [-2, 0, 2, 4] : pursuit ? [0, 3, 6, 9, 12] : [0, 2, 4, 6, 8];
  const horizontal = journey ? [0, 2, 4, 6, 8] : pursuit ? [0, 1, 2, 3, 4, 5, 6] : [0, 1, 2, 3, 4];
  const x = (t: number) => left + (t / duration) * (right - left);
  const y = (v: number) => bottom - ((v - min) / (max - min)) * (bottom - top);
  const trace = (points: Point[]) => points.map(([t, v], i) => `${i === 0 ? 'M' : 'L'}${x(t)},${y(v)}`).join(' ');
  const area = (points: Point[]) => {
    const first = points[0][0];
    const last = points[points.length - 1][0];
    return `${trace(points)} L${x(last)},${y(0)} H${x(first)} Z`;
  };
  const runningArea = (from: number, to: number) => area(
    [from, ...journeyBreaks.filter(t => t > from && t < to), to].map(t => [t, velocityAt(t)]),
  );
  const readings = chase(time);
  const gapRegion = (from: number, to: number) => {
    const start = chase(from), finish = chase(to);
    return `${trace([[from, start.vA], [to, finish.vA], [to, finish.vB], [from, start.vB]])} Z`;
  };
  const velocity = journey ? velocityAt(time) : pursuit ? readings.vB : curvedVelocity(time).velocity;
  const slope = curvedVelocity(time).acceleration;
  const tangent = (t: number) => velocity + slope * (t - time);
  const midpoint = chase(3).vA;
  const text = { fill: p.muted, fontFamily: font.bodyMedium, fontSize: 13 };

  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${width} 244`} aria-hidden>
      <Defs>
        <ClipPath id={bounds}><Rect x={left} y={top - 4} width={right - left} height={bottom - top + 8} /></ClipPath>
        <Pattern id={hatch} width={6} height={6} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <Line x1={0} y1={0} x2={0} y2={6} stroke={teal} strokeWidth={2} strokeOpacity={0.75} />
        </Pattern>
      </Defs>
      <Rect width={width} height={244} rx={16} fill={paper} />
      <SvgText x={left} y={22} fill={p.ink} fontFamily={font.bodySemi} fontSize={15}>Velocity (m/s)</SvgText>
      {horizontal.map(t => (
        <G key={t}>
          <Line x1={x(t)} x2={x(t)} y1={top} y2={bottom} stroke={grid} />
          <SvgText {...text} x={x(t)} y={218} textAnchor="middle">{t}</SvgText>
        </G>
      ))}
      {vertical.map(v => (
        <G key={v}>
          <Line x1={left} x2={right} y1={y(v)} y2={y(v)} stroke={grid} />
          <SvgText {...text} x={left - 10} y={y(v) + 4} textAnchor="end">{String(v).replace('-', '−')}</SvgText>
        </G>
      ))}
      {journey && time > 0 && <Path d={runningArea(0, Math.min(time, turnaround))} fill={blue} fillOpacity={0.22} />}
      {journey && time > turnaround && <Path d={runningArea(turnaround, time)} fill={`url(#${hatch})`} />}
      {pursuit && time > 0 && <Path d={gapRegion(0, Math.min(time, 3))} fill={teal} fillOpacity={0.2} />}
      {pursuit && time > 3 && <Path d={gapRegion(3, time)} fill={blue} fillOpacity={0.22} />}
      <Path d={`M${left},${top} V${bottom} M${left},${y(0)} H${right}`} fill="none" stroke={p.muted} strokeWidth={1.2} />
      <Line x1={x(time)} x2={x(time)} y1={top} y2={bottom} stroke={p.muted} strokeWidth={1.3} strokeDasharray="3 4" />
      <Path d={trace(journey ? journeyPoints : pursuit ? followerPoints : curvePoints)} stroke={blue} strokeWidth={3} strokeLinejoin="round" fill="none" />
      {pursuit && <Path d={trace(leaderPoints)} stroke={teal} strokeWidth={3} strokeDasharray="6 4" fill="none" />}
      {pursuit && <>
        <Circle cx={x(3)} cy={y(midpoint)} r={5} fill={paper} stroke={p.muted} strokeWidth={1.5} />
        <SvgText x={right - 6} y={y(midpoint) + 18} textAnchor="end" fill={teal} fontFamily={font.bodyBold} fontSize={14}>A</SvgText>
        <SvgText x={right - 12} y={y(12) + 18} textAnchor="end" fill={blue} fontFamily={font.bodyBold} fontSize={14}>B</SvgText>
        <Circle cx={x(time)} cy={y(readings.vA)} r={5} fill={teal} stroke={paper} strokeWidth={1.8} />
      </>}
      {!pursuit && !journey && (
        <G clipPath={`url(#${bounds})`}>
          <Path d={trace([[time - 1.25, tangent(time - 1.25)], [time + 1.25, tangent(time + 1.25)]])} stroke={teal} strokeWidth={3} strokeDasharray="6 4" />
        </G>
      )}
      <Circle cx={x(time)} cy={y(velocity)} r={5.5} fill={blue} stroke={paper} strokeWidth={1.8} />
      <SvgText {...text} x={right} y={236} textAnchor="end">Time (s)</SvgText>
    </Svg>
  );
}

export function TrolleyTrack({ time, pursuit, displacement }: { time: number; pursuit: boolean; displacement: number }) {
  const { palette: p, dark } = useTheme();
  const { blue: { edge: blue }, teal: { edge: teal } } = motionTrace[dark ? 'dark' : 'light'];
  const positions = chase(time);
  const end = pursuit ? chase(6).leader : 12;
  const x = (distance: number) => 38 + (distance / end) * 284;
  const xA = x(positions.leader);
  const xB = x(pursuit ? positions.follower : displacement);
  const ticks = pursuit ? [0, 12, 24, 36] : [0, 3, 6, 9, 12];
  return (
    <Svg width="100%" height="100%" viewBox="0 0 360 73" aria-hidden>
      <Line x1={22} x2={338} y1={49} y2={49} stroke={p.lineStrong} strokeWidth={2} />
      {ticks.map(n => (
        <G key={n}>
          <Line x1={x(n)} x2={x(n)} y1={47} y2={54} stroke={p.muted} />
          <SvgText x={x(n)} y={69} fill={p.muted} fontFamily={font.bodyMedium} fontSize={12} textAnchor="middle">{n === end ? `${n} m` : n}</SvgText>
        </G>
      ))}
      {pursuit && <>
        <Trolley x={xA} y={8} color={teal} label="A" labelColor={p.page} />
        <Line x1={xA} x2={xA} y1={21} y2={47} stroke={teal} strokeDasharray="2 3" />
      </>}
      <Trolley x={xB} y={32} color={blue} label={pursuit ? 'B' : undefined} labelColor={p.page} />
      {!pursuit && <Line x1={x(0)} x2={x(0)} y1={26} y2={48} stroke={p.muted} strokeDasharray="2 3" />}
    </Svg>
  );
}

function Trolley({ x, y, color, label, labelColor }: { x: number; y: number; color: string; label?: string; labelColor: string }) {
  return (
    <G>
      <Rect x={x - 22} y={y - 5} width={44} height={15} rx={4} fill={color} />
      <Line x1={x - 16} x2={x + 16} y1={y - 1} y2={y - 1} stroke={labelColor} strokeOpacity={0.33} />
      <Circle cx={x - 13} cy={y + 11} r={3} fill={color} />
      <Circle cx={x + 13} cy={y + 11} r={3} fill={color} />
      {label && <SvgText x={x} y={y + 7} textAnchor="middle" fill={labelColor} fontFamily={font.bodyBold} fontSize={10}>{label}</SvgText>}
    </G>
  );
}
