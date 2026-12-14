import { useContext, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';
import { Bead, Glass, LabLabel, Meniscus, Water } from '@/figures/FluidMaterials';
import { SheetVisible } from '@/figures/anim';
import { fixed, sig } from '@/physics/format';
import { useTheme } from '@/theme/ThemeContext';
import { font, levelColors, radius, stroke } from '@/theme/tokens';
import { useReducedMotionPref } from '@/ui/motion';
import { disclosedRepeat, gateTrace, type FallLogProps, type RunSeconds } from './fall-geometry';

export type { FallLogProps, RunSeconds } from './fall-geometry';

const marks = ['A', 'B', 'C', 'D'];
const railWidth = 110;
const tracks = [21, railWidth - 21];
const magnification = 4;
const seconds = (value: number) => fixed(value, 2);

function describe(id: string, times: RunSeconds) {
  return id + ': ' + times.map((n, i) => marks[i] + ' to ' + marks[i + 1] + ', ' + seconds(n) + ' seconds').join('; ') + '.';
}

type Trace = NonNullable<ReturnType<typeof gateTrace>>;
type Rails = { gap: number; top: number };

/** Establish the one-gap convention without exposing either timing record. */
export function GateSketch({ gapCm }: { gapCm: number }) {
  const { palette: p, level } = useTheme();
  const c = level(levelColors.fluids);
  const tank = { x: 62, w: 115, top: 2, surface: 10, bottom: 177 };
  const description = `Four timing gates ${sig(gapCm)} centimetres apart. The first interval starts when the centre crosses A and stops at B.`;
  return <View style={s.sketch} accessible accessibilityRole="image" accessibilityLabel={description} aria-label={description}>
    <Svg width="100%" height="100%" viewBox="0 0 310 184" aria-hidden>
      <Water {...tank} />
      <Meniscus {...tank} />
      <Glass {...tank} />
      {marks.map((mark, i) => <G key={mark} y={31 + i * 42}>
        <LabLabel x={37} y={7} text={mark} size={21} strong />
        <Path d="M55 -4 H86 L91 0 L86 4 H55Z M184 -4 H153 L148 0 L153 4 H184Z" fill={p.draw} />
        <Path d="M91 0 H148" stroke={p.draw} strokeWidth={1.5} strokeDasharray="4 4" />
      </G>)}
      <Circle cx={117.5} cy={31} r={16} stroke={c.text} strokeWidth={2} strokeDasharray="4 3" fill="none" />
      <Bead x={117.5} y={73} r={16} ceramic />
      <Circle cx={117.5} cy={73} r={2.25} fill={p.ink} />
      <Path d="M186 31 H199 M186 73 H199 M193 31 V73" stroke={c.text} strokeWidth={2} fill="none" />
      <LabLabel x={211} y={38} text="Start" size={20} color={c.text} strong anchor="start" />
      <LabLabel x={211} y={80} text="Stop" size={20} color={c.text} strong anchor="start" />
      <LabLabel x={205} y={120} text={`${sig(gapCm)} cm`} size={24} strong anchor="start" />
      <LabLabel x={205} y={143} text="per gap" anchor="start" />
    </Svg>
  </View>;
}

/** A single short replay of the measured crossings. Never animate a restored token. */
function Beads({ trace, replay, gap, top }: Rails & { trace: Trace; replay: number }) {
  const { palette: p, level } = useTheme();
  const fluid = level(levelColors.fluids);
  const previous = useRef(replay);
  const [elapsed, setElapsed] = useState<number | null>(null);
  useEffect(() => {
    const start = Number.isSafeInteger(replay) && replay > 0 && replay > previous.current;
    previous.current = replay;
    if (!start) {
      setElapsed(null);
      return;
    }
    let origin: number | undefined;
    let frame: number;
    function tick(now: number) {
      origin ??= now;
      // Use elapsed time, not the number of frames: the two centres share one clock.
      const t = (now - origin) * magnification / 1000;
      if (t >= trace.end) {
        setElapsed(null);
        return;
      }
      setElapsed(t);
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [replay, trace.end]);

  const pair = trace.at(elapsed ?? trace.end);
  return tracks.map((x, i) => {
    const y = top + gap * (pair?.[i] ?? 3);
    return <G key={x}>
      {/* These are separate exposures at measured gates, never a string
          tethering the sphere to a point at the top of the column. */}
      {marks.map((mark, j) => y > top + gap * j + 12 &&
        <Circle key={mark} cx={x} cy={top + gap * j} r={6} fill={p.paper} stroke={fluid.text} strokeWidth={1.7} />)}
      <Bead x={x} y={y} r={10.5} ceramic />
      <Circle cx={x} cy={y} r={1.8} fill={p.draw} />
    </G>;
  });
}

/** Open timing rails, not the walls of the vessel. The dot on each bead registers with the gate. */
function Gates({ top, gap }: Rails) {
  const { material: m, palette: p } = useTheme();
  return tracks.map(x => <G key={x} x={x}>
    <Rect x={-14} y={top - 8} width={28} height={gap * 3 + 16} rx={6} fill={m.water} />
    <Rect x={-12} y={top - 6} width={2} height={gap * 3 + 12} fill={p.page} opacity={0.65} />
    <Rect x={10} y={top - 6} width={3} height={gap * 3 + 12} fill={m.waterLine} opacity={0.7} />
    {marks.map((key, index) => <G key={key} y={top + gap * index}>
      <Line x1={-18} x2={18} y1={0} y2={0} stroke={p.draw} strokeWidth={stroke.thin} strokeDasharray="3 3" />
      <Path d="M-19 -3H-15L-12 0L-15 3H-19ZM19 -3H15L12 0L15 3H19Z" fill={p.draw} />
    </G>)}
  </G>);
}

function Durations({ times, top }: { times: RunSeconds; top: number }) {
  const { palette: p } = useTheme();
  return <View style={[s.column, { alignSelf: 'stretch', paddingVertical: top }]}>
    {times.map((value, i) => <View key={i} style={s.cell}>
      <Text style={[s.number, { color: p.ink }]}>{seconds(value)}</Text>
    </View>)}
  </View>;
}

export function FallLogFigure(props: FallLogProps) {
  const { palette: p } = useTheme();
  const reduced = useReducedMotionPref();
  const visible = useContext(SheetVisible);
  const [line, setLine] = useState(22);
  const { R, S, replay, gapCm } = props;
  const trace = gateTrace(R, S);
  if (!trace || !Number.isFinite(gapCm) || gapCm <= 0) return null;
  const repeat = disclosedRepeat(props);
  const largeType = line > 30;
  const headingWidth = Math.max(railWidth, (largeType ? 3.35 : 4.65) * line);
  const top = line / 2 + 1;
  const gap = Math.max(32, line + 6);
  const height = 2 * top + 3 * gap;
  const caption = reduced ? 'Time for each gap.' :
    largeType ? '4× · schematic' : '4× replay · motion is schematic.';
  const summary = 'Seconds per ' + sig(gapCm) + ' centimetre gap. ' + describe('R', R) + ' ' + describe('S', S) +
    (repeat ? ' ' + describe('S repeat', repeat) : '') + ' Only crossings are timed.';
  // Fresh data, a new disclosure or a change of motion preference cancels a running sweep.
  // Arrays recreated by the player with the same readings must not restart it.
  const key = [props.stage, gapCm, ...R, ...S, ...(repeat ?? []), reduced, visible].join(':');
  return <View accessible accessibilityRole="image" accessibilityLabel={summary} aria-label={summary}
    style={[s.sheet, { backgroundColor: p.paper }]}>
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={s.row}>
        <Text style={[s.heading, s.column, { color: p.ink }]}>R (s)</Text>
        <View style={[s.row, { width: headingWidth, justifyContent: 'center', gap: 4 }]}>
          {largeType && <Svg width={12} height={28}>
            <Path d="M0 2H12M0 26H12M6 4V24M2 9L6 4L10 9M2 19L6 24L10 19"
              fill="none" stroke={p.muted} strokeWidth={stroke.body} />
          </Svg>}
          <Text style={[s.caption, { color: p.muted }]}>{sig(gapCm)} cm{!largeType && ' gaps'}</Text>
        </View>
        <Text style={[s.heading, s.column, { color: p.ink }]}>S (s)</Text>
      </View>
      <View style={[s.row, { height }]}>
        <Durations times={R} top={top} />
        <View style={s.rail}>
          <Svg width={railWidth} height={height}>
            <Gates gap={gap} top={top} />
            <Beads key={key} gap={gap} top={top} trace={trace} replay={visible && !reduced ? replay : 0} />
          </Svg>
          <View style={s.marks}>
            {marks.map((name, i) => <Text key={name} style={[s.mark, { color: p.ink }]}
              onLayout={i === 0 ? e => setLine(e.nativeEvent.layout.height) : undefined}>{name}</Text>)}
          </View>
        </View>
        <Durations times={S} top={top} />
      </View>
      {repeat ? <View style={[s.repeat, { borderColor: p.paperLine }]}>
        <Text style={[s.heading, { color: p.muted }]}>{largeType ? 'S repeat per gap' : 'S repeat (s)'}</Text>
        <Text style={[s.heading, { color: p.ink }]}>{repeat.map(seconds).join('   ')}</Text>
      </View> : <Text style={[s.caption, { color: p.muted }]}>{caption}</Text>}
    </View>
  </View>;
}

const s = StyleSheet.create({
  sketch: { width: '100%', maxWidth: 350, aspectRatio: 310 / 184, alignSelf: 'center' },
  sheet: { alignSelf: 'center', width: '100%', maxWidth: 430, borderRadius: radius.m, paddingVertical: 5, paddingHorizontal: 8 },
  row: { flexDirection: 'row', alignItems: 'center' },
  column: { flex: 1 },
  rail: { width: railWidth },
  marks: { ...StyleSheet.absoluteFill, paddingVertical: 1, justifyContent: 'space-between', alignItems: 'center' },
  mark: { fontFamily: font.bodySemi, fontSize: 17, lineHeight: 22 },
  cell: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  number: { fontFamily: font.bodyBold, fontSize: 22, lineHeight: 27, fontVariant: ['tabular-nums'] },
  heading: { fontFamily: font.bodySemi, fontSize: 18, lineHeight: 23, textAlign: 'center', fontVariant: ['tabular-nums'] },
  caption: { fontFamily: font.bodyMedium, fontSize: 15, lineHeight: 20, textAlign: 'center' },
  repeat: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly', flexWrap: 'wrap', columnGap: 6,
    marginTop: 1, paddingTop: 1, borderTopWidth: StyleSheet.hairlineWidth },
});
