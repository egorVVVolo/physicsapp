import { StyleSheet, View, Pressable } from 'react-native';
import Animated, { useAnimatedProps, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, G, Line, Path, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { positionAt, positionInterval, type PositionSample } from '@/physics/position-time';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius, touch } from '@/theme/tokens';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedLine = Animated.createAnimatedComponent(Line);
const width = 360;
const height = 270;
const left = 51;
const right = 326;
const top = 33;
const baseline = 216;
const verticalRange = 12;
const yTicks = [0, 2, 4, 6, 8, 10, 12];

type PlotTargets = {
  points: readonly PositionSample[];
  selected: PositionSample | null;
  missed: boolean;
  onPick: (point: PositionSample) => void;
};

type Props = {
  trace: readonly PositionSample[];
  visibleCount?: number;
  targets?: PlotTargets;
  example?: PositionSample;
  linkSamples?: boolean;
  intervalIndex?: number;
  onInterval?: (index: number) => void;
  triangle?: boolean;
  misread?: 'height' | 'time';
  clock?: SharedValue<number>;
  liveFrom?: PositionSample;
};

export function PositionPlot({ trace, visibleCount = trace.length, targets, example, linkSamples, intervalIndex, onInterval, triangle, misread, clock, liveFrom }: Props) {
  const { palette: p, dark } = useTheme();
  const timeMax = trace[trace.length - 1].time;
  const visible = trace.slice(0, visibleCount);
  const color = dark ? '#9DC9FF' : '#275BAC';
  const grid = dark ? '#42576C' : '#DDE6EE';
  const line = dark ? '#B4C7DB' : '#3B5673';
  const detail = dark ? '#1A2939' : '#F6F9FC';
  const selected = dark ? '#243E59' : '#E5EFFD';
  const x = (time: number) => left + time * (right - left) / timeMax;
  const description = visible.length > 0
    ? 'Plotted positions. ' + visible.map(point => point.position + ' metres at ' + point.time + ' seconds').join(', ') + '.'
    : 'Empty position–time graph. Time runs along the bottom and position up the left.';
  const start = intervalIndex === undefined ? undefined : trace[intervalIndex];
  const end = intervalIndex === undefined ? undefined : trace[intervalIndex + 1];
  const prompt = misread === 'height' ? ' Compare the starting and ending heights on the vertical axis.'
    : misread === 'time' ? ' The marked horizontal span is time in seconds.' : '';
  const interval = start && end ? ` Selected interval: ${start.time} to ${end.time} seconds.` : '';
  const guide = targets?.selected ?? example;
  const timeInFocus = (tick: number) => tick === guide?.time || tick === start?.time || tick === end?.time;
  const candidates = targets?.points.filter(point => !visible.some(recorded => samePoint(recorded, point)));

  return (
    <View style={[styles.plot, { backgroundColor: detail }]}>
      <View style={StyleSheet.absoluteFill} accessible accessibilityRole="image" accessibilityLabel={description + interval + prompt}>
        <Svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} aria-hidden>
          {start && end && <Rect x={x(start.time)} y={top} width={x(end.time) - x(start.time)} height={baseline - top} fill={selected} />}
          {yTicks.map(tick => <G key={tick}>
            <Line x1={left} x2={right} y1={y(tick)} y2={y(tick)} stroke={grid} />
            <SvgText x={left - 12} y={y(tick) + 5} fill={tick === guide?.position ? color : p.muted} textAnchor="end"
              fontFamily={tick === guide?.position ? font.bodyBold : font.body} fontSize={tick === guide?.position ? 24 : 20}>{tick}</SvgText>
          </G>)}
          {trace.map(({ time: tick }) => <G key={tick}>
            <Line x1={x(tick)} x2={x(tick)} y1={top} y2={baseline + 5} stroke={grid} />
            <SvgText x={x(tick)} y={baseline + 24} fill={timeInFocus(tick) ? color : p.muted} textAnchor="middle"
              fontFamily={timeInFocus(tick) ? font.bodyBold : font.body} fontSize={timeInFocus(tick) ? 24 : 20}>{tick}</SvgText>
          </G>)}
          <Path d={`M${left} ${top}V${baseline}H${right + 10}`} fill="none" stroke={line} strokeWidth={1.4} />
          <SvgText x={left} y={23} fill={p.ink} fontFamily={font.bodyBold} fontSize={23}>Position (m)</SvgText>
          <SvgText x={right} y={258} fill={p.ink} textAnchor="end" fontFamily={font.bodyBold} fontSize={23}>Time (s)</SvgText>
          {guide && <Path d={`M${left - 5} ${y(guide.position)}H${x(guide.time)}V${baseline + 6}`}
            fill="none" stroke={color} strokeWidth={2.6} strokeDasharray="4 5" />}
          {(visibleCount === trace.length || (linkSamples && visible.length > 1)) && <Polyline points={visible.map(point => `${x(point.time)},${y(point.position)}`).join(' ')}
            fill="none" stroke={color} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" />}
          {start && end && <Line x1={x(start.time)} y1={y(start.position)} x2={x(end.time)} y2={y(end.position)}
            stroke={color} strokeWidth={6} strokeLinecap="round" />}
          {start && end && misread === 'height' && <>
            {[start, end].map(point => <Line key={point.time} x1={left} x2={x(point.time)}
              y1={y(point.position)} y2={y(point.position)} stroke={p.ink} strokeWidth={2} strokeDasharray="5 5" />)}
            <Path d={`M${left + 22} ${y(start.position)}h-11V${y(end.position)}h11`}
              fill="none" stroke={p.ink} strokeWidth={3} strokeLinecap="round" />
          </>}
          {start && end && misread === 'time' && <>
            <Path d={`M${x(start.time)} ${baseline - 21}v11H${x(end.time)}v-11`}
              fill="none" stroke={p.ink} strokeWidth={3} strokeLinecap="round" />
            <SvgText x={(x(start.time) + x(end.time)) / 2} y={baseline - 21}
              textAnchor="middle" fill={p.ink} fontFamily={font.bodySemi} fontSize={20}>{(end.time - start.time) + ' s'}</SvgText>
          </>}
          {visible.map(point => <Circle key={point.time} cx={x(point.time)} cy={y(point.position)} r={5.5} fill={color} stroke={detail} strokeWidth={1.6} />)}
          {start && end && !clock && [start, end].map(point =>
            <Circle key={'rim' + point.time} cx={x(point.time)} cy={y(point.position)}
              r={9} fill="none" stroke={color} strokeWidth={2} />)}
          {triangle && start && end && <SlopeTriangle start={start} end={end} from={x(start.time)} to={x(end.time)} color={color} />}
          {clock && <PlotCursor trace={trace} clock={clock} color={color} background={detail} from={liveFrom} />}
        </Svg>
      </View>
      {targets && candidates?.map(point => {
        const picked = samePoint(targets.selected, point);
        const missed = picked && targets.missed;
        return <Pressable key={`${point.time}-${point.position}`} accessibilityRole="button"
          accessibilityLabel={`Plot ${point.position} m at ${point.time} s`} accessibilityState={{ selected: picked }}
          onPress={() => targets.onPick(point)} style={[
            styles.target, { left: `${x(point.time) / width * 100}%`, top: `${y(point.position) / height * 100}%` },
          ]}>
          <View style={[styles.targetDot, { borderColor: missed ? p.bad : color, backgroundColor: missed ? p.badBg : picked ? color : detail }]}>
            {missed && <Svg width={13} height={13} viewBox="0 0 13 13"><Path d="M3 3l7 7M10 3l-7 7" stroke={p.bad} strokeWidth={1.7} strokeLinecap="round" /></Svg>}
          </View>
        </Pressable>;
      })}
      {onInterval && trace.slice(0, -1).map((point, index) => {
        const until = trace[index + 1].time;
        return <Pressable key={point.time} accessibilityRole="button" accessibilityLabel={`${point.time} to ${until} seconds`}
          accessibilityState={{ selected: intervalIndex === index }} onPress={() => onInterval(index)} style={[
            styles.intervalTarget, { left: `${x(point.time) / width * 100}%`, width: `${(x(until) - x(point.time)) / width * 100}%` },
          ]} />;
      })}
    </View>
  );
}

function samePoint(a: PositionSample | null, b: PositionSample): boolean {
  return a?.time === b.time && a.position === b.position;
}

function SlopeTriangle({ start, end, from, to, color }: { start: PositionSample; end: PositionSample; from: number; to: number; color: string }) {
  const delta = positionInterval(start, end);
  return <G>
    <Path d={`M${from} ${y(start.position)}H${to}V${y(end.position)}`} fill="none" stroke={color} strokeWidth={1.9} strokeDasharray="5 4" />
    <SvgText x={(from + to) / 2} y={y(start.position) + 23} fill={color} textAnchor="middle" fontFamily={font.bodySemi} fontSize={19}>{delta.elapsed + ' s'}</SvgText>
    <SvgText x={to - 8} y={y(start.position) - 13} fill={color} textAnchor="end" fontFamily={font.bodySemi} fontSize={19}>{'+' + delta.displacement + ' m'}</SvgText>
  </G>;
}

function PlotCursor({ trace, clock, color, background, from }: {
  trace: readonly PositionSample[]; clock: SharedValue<number>; color: string; background: string; from?: PositionSample;
}) {
  const timeMax = trace[trace.length - 1].time;
  const point = (time: number) => {
    'worklet';
    return { x: left + time * (right - left) / timeMax, y: baseline - positionAt(trace, time) * (baseline - top) / verticalRange };
  };
  // Capture the shared clock in each updater. A clock only captured inside a
  // nested worklet is not an animation mapper input.
  const cursor = useAnimatedProps<{ cx: number; cy: number }>(() => {
    const current = point(clock.get());
    return { cx: current.x, cy: current.y };
  });
  const segment = useAnimatedProps<{ x2: number; y2: number }>(() => {
    const current = point(clock.get());
    return { x2: current.x, y2: current.y };
  });
  return <G>
    {from && <AnimatedLine x1={left + from.time * (right - left) / timeMax} y1={y(from.position)}
      animatedProps={segment} stroke={color} strokeWidth={3} strokeLinecap="round" />}
    <AnimatedCircle animatedProps={cursor} r={8} fill={background} stroke={color} strokeWidth={2.8} />
  </G>;
}

function y(position: number) {
  return baseline - position * (baseline - top) / verticalRange;
}

const styles = StyleSheet.create({
  plot: { width: '100%', aspectRatio: width / height, borderRadius: radius.m },
  target: { position: 'absolute', width: touch, height: touch, marginLeft: -touch / 2, marginTop: -touch / 2, alignItems: 'center', justifyContent: 'center', borderRadius: touch / 2 },
  targetDot: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  intervalTarget: { position: 'absolute', top: '12%', bottom: '19%' },
});
