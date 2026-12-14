// Apparatus shared by the tank, bead and independent bench tasks. Volumes
// are read from the front elevation. Reflections never move the measuring edge.
import { memo, useContext, useEffect, useRef, useState } from 'react';
import { Circle, Ellipse, G, Line, Path, Rect, Text } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';
import { font, levelColors } from '@/theme/tokens';
import { useReducedMotionPref } from '@/ui/motion';
import { SheetReplay, useFrame } from './anim';
import { SheetMinText, useMonoSize, useTooSmall } from './draw';

export type Clip = { playing: boolean; still?: boolean; setEnded?: (ended: boolean) => void };
const noEnd = () => {};

/** A single run. Pause freezes this instant, Replay starts a new release.
 * Backgrounding doesn't use up the part of the trial the learner missed. */
export function useFluidClip({ playing, still, setEnded = noEnd }: Clip, key: string, seconds: number) {
  const reduced = useReducedMotionPref();
  const compact = useContext(SheetMinText) > 0;
  const replay = useContext(SheetReplay);
  const end = still || reduced || compact;
  const [time, setTime] = useState(0);
  const now = useRef(0);
  const release = `${key}:${seconds}:${replay}`;
  useEffect(() => {
    now.current = 0;
    setTime(0);
    setEnded(false);
  }, [release, setEnded]);
  useFrame(playing && !end && seconds > 0, dt => {
    now.current = Math.min(now.current + dt, seconds);
    setTime(now.current);
    if (now.current === seconds) {
      setEnded(true);
      return false;
    }
  }, release);
  return end ? seconds : time;
}

type Caption = { x: number; y: number; text: string; color?: string; size?: number; anchor?: 'start' | 'middle' | 'end'; strong?: boolean };
export const LabLabel = memo(function LabLabel({ x, y, text, color, size = 17, anchor = 'middle', strong }: Caption) {
  const { palette: p } = useTheme();
  const fontSize = useMonoSize(size);
  if (useTooSmall(fontSize)) return null;
  return <Text x={x} y={y} fill={color ?? p.ink} fontFamily={strong ? font.bodyBold : font.bodySemi}
    fontSize={fontSize} textAnchor={anchor}>{text}</Text>;
});

export const Bead = memo(function Bead({ x, y, r, ceramic }: { x: number; y: number; r: number; ceramic?: boolean }) {
  const { palette: p, material: m, dark } = useTheme();
  return <G x={x} y={y}>
    <Circle r={r} fill={ceramic ? m.woodSide : m.metalSide} stroke={p.ink} strokeWidth={r < 7 ? 1.2 : 1.7} />
    <Circle cx={-r * 0.1} cy={-r * 0.12} r={r * 0.84} fill={ceramic ? m.ball : dark ? p.label : m.metal} />
    <Path d={`M${-0.83 * r} ${0.25 * r} Q0 ${0.83 * r} ${0.88 * r} ${-0.16 * r} A${r * 0.87} ${r * 0.87} 0 0 1 ${-0.83 * r} ${0.25 * r}Z`}
      fill={ceramic ? m.woodSide : m.rubber} opacity={0.67} />
    <Ellipse cx={-r * 0.34} cy={-r * 0.39} rx={r * 0.31} ry={r * 0.23} fill={dark ? p.ink : p.page} />
  </G>;
});

type Solid = { x: number; y: number; w: number; h: number; depth?: number; wood?: boolean };
export const Block = memo(function Block({ x, y, w, h, depth, wood }: Solid) {
  const { palette: p, material: m, dark } = useTheme();
  const d = depth ?? Math.min(w * 0.14, 8);
  const side = wood ? m.woodSide : m.metalSide;
  const face = wood ? m.wood : m.metal;
  const light = dark ? p.ink : p.page;
  return <G x={x} y={y} strokeLinejoin="round">
    <Path d={`M0 0 l${d} ${-d / 2} h${w} v${h} l${-d} ${d / 2} H0Z`} fill={side} stroke={p.draw} strokeWidth={1.6} />
    <Path d={`M0 0 l${d} ${-d / 2} h${w} L${w} 0Z`} fill={light} opacity={0.58} />
    <Rect width={w} height={h} fill={face} stroke={p.draw} strokeWidth={1.4} />
    <Path d={`M2 ${h - 2} V2 H${w - 2}`} fill="none" stroke={light} opacity={0.74} strokeWidth={1.6} />
    <Path d={`M${w + 0.5} 1 v${h - 1} L${w + d} ${h - d / 2} V${-d / 2}Z`}
      fill={m.rubber} opacity={0.36} />
    {!wood && <Path d={`M${w * 0.18} ${h - 1} L${w * 0.54} 1 H${w * 0.72} L${w * 0.36} ${h - 1}Z`}
      fill={light} opacity={0.42} />}
  </G>;
});

type Vessel = { x: number; w: number; bottom: number; surface: number };

export const Water = memo(function Water({ x, w, bottom, surface }: Vessel) {
  const { material: m, level } = useTheme();
  const c = level(levelColors.fluids);
  if (bottom <= surface) return null;
  return <G>
    <Rect x={x} y={surface} width={w} height={bottom - surface} fill={m.water} />
    <Path d={`M${x} ${surface} Q${x + 0.12 * w} ${surface - 6} ${x + 0.5 * w} ${surface - 5} T${x + w} ${surface}Z`}
      fill={m.waterLine} opacity={0.8} />
    <Rect x={x} y={surface} width={w * 0.08} height={bottom - surface} fill={c.face} opacity={0.16} />
    <Rect x={x + 0.82 * w} y={surface} width={w * 0.18} height={bottom - surface} fill={c.main} opacity={0.13} />
  </G>;
});

/** The precise front meniscus is drawn over the object in the tank. */
export const Meniscus = memo(function Meniscus({ x, w, bottom, surface }: Vessel) {
  const { level, material: m, palette: p, dark } = useTheme();
  if (bottom <= surface) return null;
  return <G>
    <Rect x={x} y={surface} width={w} height={bottom - surface} fill={m.waterLine} opacity={0.34} />
    <Line x1={x} y1={surface} x2={x + w} y2={surface} stroke={level(levelColors.fluids).text} strokeWidth={2} />
    <Path d={`M${x + w * 0.09} ${surface + 2} h${w * 0.27} m${w * 0.06} 0 h${w * 0.09}`}
      stroke={dark ? p.ink : p.page} strokeWidth={1.6} strokeLinecap="round" opacity={0.8} />
  </G>;
});

export const Glass = memo(function Glass({ x, w, top, bottom }: Omit<Vessel, 'surface'> & { top: number }) {
  const { palette: p, material: m, dark } = useTheme();
  const z = x + w;
  return <G>
    <Ellipse cx={x + w / 2 + 3} cy={bottom + 6} rx={w * 0.55 + 3} ry={4} fill={p.ink} opacity={0.09} />
    <Path d={`M${x - 1} ${top} V${bottom} q0 3 3 3 H${z - 2} q3 0 3 -3 V${top}`}
      fill="none" stroke={p.draw} strokeWidth={2} />
    <Path d={`M${z - 2} ${top + 1} V${bottom} H${x + 2}`} fill="none" stroke={m.waterLine} strokeWidth={3} />
    <Path d={`M${x + 3} ${top + 3} V${bottom - 4}`} fill="none" stroke={dark ? p.ink : p.page} opacity={0.78} strokeWidth={2.2} />
    <Path d={`M${x - 4} ${top} h7 M${z - 3} ${top} h7`} stroke={p.draw} strokeWidth={2.4} strokeLinecap="round" />
  </G>;
});
