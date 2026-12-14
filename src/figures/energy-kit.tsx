// Equipment shared between the animated experiment and its later field notes.
// Object origin = centre at the contact line, so a change of scale never lifts a tyre.
import { useContext, useEffect, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { Circle, Ellipse, G, Path, Rect, Text as SvgText } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';
import { font, levelColors } from '@/theme/tokens';
import { SheetReplay, useFrame, type DrawClock } from './anim';
import { advanceClip } from './energy-clock';
import { diagramLabel } from './energy-layout';

export function useCopper() {
  const { palette: p, material: m, level } = useTheme();
  return { p, m, c: level(levelColors.energy) };
}

export type Clip = { playing: boolean; still?: boolean; setEnded?: (ended: boolean) => void; clock?: DrawClock };

/** No restarts on pause/resume. A new measurement, replay or reduced-motion
 * preference invalidates the previous endpoint, even if the sheet has paused its clock. */
export function useEnergyClip({ playing, still, setEnded }: Clip, duration: number, measurement = 0) {
  const replay = useContext(SheetReplay);
  const key = `${measurement}/${duration}/${replay}/${!!still}`;
  const [stamp, setStamp] = useState({ key, elapsed: 0 });
  const elapsed = still ? duration : stamp.key === key ? stamp.elapsed : 0;
  const finished = elapsed >= duration;
  useEffect(() => {
    setEnded?.(!still && duration > 0 && finished);
  }, [setEnded, still, duration, finished]);
  useFrame(playing && !still && !finished, dt => {
    // Slow commits can batch two frames. Advance from the queued value,
    // not the last painted one; the finished render stops this clock.
    setStamp(previous => advanceClip(previous, key, duration, dt));
  }, key);
  return elapsed;
}

export function Instrument({ label, children }: { label: string; children: ReactNode }) {
  return <G {...diagramLabel(Platform.OS, label)}>{children}</G>;
}

type Readout = {
  x: number; y: number; children: string | number; anchor?: 'start' | 'middle' | 'end';
  size?: number; color?: string; strong?: boolean; metric?: boolean;
};

export function Label({ x, y, children, anchor = 'middle', size = 17, color, strong, metric }: Readout) {
  const { palette: p } = useTheme();
  return <SvgText x={x} y={y} fontFamily={strong ? font.bodyBold : font.bodySemi}
    fontSize={size} textAnchor={anchor} fill={color ?? p.ink} testID={metric ? 'energy-reading' : undefined}>{children}</SvgText>;
}

/** Reserve the larger type for readings used in the next reasoning step. */
export function Datum({ size = 26, ...props }: Omit<Readout, 'strong' | 'metric'>) {
  return <Label {...props} size={size} strong metric />;
}

/** Blue filled heads indicate forces; open heads indicate motion. Strengthen
 * the stroke without changing the signed length or exaggerating weak forces. */
export function Vector({ x, y, dx = 0, dy = 0, force = false, color, subtle = false }: {
  x: number; y: number; dx?: number; dy?: number; force?: boolean; color?: string; subtle?: boolean;
}) {
  const { palette: p } = useTheme();
  const length = Math.hypot(dx, dy);
  if (length < 0.3) return null;
  const size = Math.min(length * 0.42, subtle ? 9 : force ? 15 : 12);
  const weight = subtle ? 2.45 : force ? 4.8 : 3.6;
  const ink = color ?? (force ? p.force : p.ink);
  return <G transform={`translate(${x} ${y}) rotate(${Math.atan2(dy, dx) * 180 / Math.PI})`}>
    <Path d={`M0 0H${length - (force ? size * 0.8 : 0)}`} fill="none" stroke={ink} strokeWidth={weight} strokeLinecap="round" />
    <Path d={`M${length - size} ${-0.57 * size}L${length} 0l${-size} ${0.57 * size}${force ? 'Z' : ''}`}
      fill={force ? ink : 'none'} stroke={force ? 'none' : ink} strokeWidth={weight} strokeLinejoin="round" strokeLinecap="round" />
  </G>;
}

export function Gauge({ x, y, length, vertical = false }: { x: number; y: number; length: number; vertical?: boolean }) {
  const { palette: p } = useTheme();
  return <Path transform={`translate(${x} ${y}) rotate(${vertical ? 90 : 0})`}
    d={`M0 -5V5M0 0H${length}M${length} -5V5`} stroke={p.label} strokeWidth={1.6} fill="none" />;
}

export function Deck({ x = 7, y, width = 326, travel = 0 }: { x?: number; y: number; width?: number; travel?: number }) {
  const { p, m } = useCopper();
  let marks = '';
  for (let at = 22 - travel % 22; at < width - 6; at += 22) marks += `M${at} 8l5 -5`;
  return <G transform={`translate(${x} ${y})`}>
    <Rect width={width} height={10} rx={3} fill={p.drawFill} />
    <Path d={`M1 0H${width - 1}`} stroke={m.metalSide} strokeWidth={2} />
    <Path d={marks} stroke={p.label} strokeOpacity={0.4} strokeWidth={1.5} />
  </G>;
}

export function Wheel({ x, y, r, turn = 0 }: { x: number; y: number; r: number; turn?: number }) {
  const { p, m } = useCopper();
  return <G transform={`translate(${x} ${y}) scale(${r / 12})`}>
    <Circle r={12} fill={m.rubber} stroke={m.metalSide} strokeWidth={0.9} />
    <Circle r={7.6} fill={m.metalSide} />
    <Path d="M-6 2Q-5 -7 4 -5" stroke={p.scalesTop} strokeWidth={2} fill="none" />
    <G transform={`rotate(${turn})`}>
      <Path d="M-6 0H6M0 -6V6" stroke={m.metal} strokeWidth={2.8} />
      <Circle r={3.5} fill={m.rubber} />
    </G>
  </G>;
}

type Place = { x: number; y: number; scale?: number; turn?: number };

export function Car({ x, y, scale = 1, turn = 0, van }: Place & { van?: boolean }) {
  const { p, m, c } = useCopper();
  const body = van ? 'M-70 -12V-61Q-70 -66 -64 -66H25Q31 -66 35 -59L50 -38L62 -35Q72 -32 72 -14V-12Z'
    : 'M-72 -12L-69 -33Q-69 -40 -56 -41L-32 -54Q-25 -58 -16 -58H7Q16 -58 24 -51L39 -38L62 -34Q72 -32 72 -14V-12Z';
  return <G transform={`translate(${x} ${y}) scale(${scale})`}>
    <Ellipse cy={-1} cx={3} rx={73} ry={4} fill={p.ink} opacity={0.13} />
    <Path d={body} fill={c.face} />
    <Path d={van ? 'M-63 -58H4V-35H-63ZM12 -58H27L42 -38H12Z'
      : 'M-48 -39L-28 -50Q-24 -53 -12 -53H-8V-39ZM-2 -53H9Q13 -53 20 -48L32 -38H-2Z'} fill={m.rubber} />
    <Path d={van ? 'M-61 -38L-44 -56H-36L-52 -38ZM15 -46L23 -56H27L15 -41Z'
      : 'M-36 -41L-24 -51H-16L-28 -41ZM2 -47L7 -51H11L2 -42Z'} fill={m.metal} opacity={0.72} />
    <Path d="M-65 -32Q-35 -35 57 -31" stroke={c.inner} strokeWidth={2.8} fill="none" strokeLinecap="round" />
    <Path d="M-71 -20H72V-12H-72Z" fill={c.side} />
    <Path d="M-21 -29h7M6 -29h7" stroke={c.lip} strokeWidth={2.8} strokeLinecap="round" />
    <Path d="M55 -32L64 -30L69 -25H59Z" fill={m.ball} />
    <Wheel x={-43} y={-13} r={13} turn={turn} />
    <Wheel x={43} y={-13} r={13} turn={turn} />
  </G>;
}

export function Freight({ x, y, scale = 1 }: Place) {
  const { p, m, c } = useCopper();
  return <G transform={`translate(${x} ${y}) scale(${scale})`}>
    <Ellipse cx={3} rx={36} ry={3.8} fill={p.ink} opacity={0.14} />
    <Path d="M-30 -43L-19 -50H33L23 -43Z" fill={c.inner} />
    <Path d="M23 -43L33 -50V-6L23 0Z" fill={c.side} />
    <Rect x={-30} y={-43} width={53} height={43} fill={c.face} />
    <Path d="M-20 0V-43L-10 -50M12 0V-43L22 -50" stroke={c.lip} strokeWidth={5} fill="none" />
    <Rect x={-12} y={-30} width={16} height={13} rx={1} fill={m.ball} />
    <Path d="M-9 -26H1M-9 -22H-3" stroke={m.rubber} strokeWidth={1.5} />
  </G>;
}
