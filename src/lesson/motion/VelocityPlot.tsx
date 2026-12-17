import { useId } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedProps, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, ClipPath, Defs, G, Line, Path, Pattern, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import type { GraphFig } from '@/content/types';
import { tripVelocity } from '@/physics/kinematics';
import type { PuckTrace } from '@/physics/velocity-puck';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius, touch } from '@/theme/tokens';

const AnimatedRect = Animated.createAnimatedComponent(Rect);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const left = 48;
const right = 326;
const top = 33;
const bottom = 205;
const chartHeight = 250;

type Point = { time: number; speed: number };
type PlotInput = { points: readonly Point[]; time: number; selected?: number; wrong: boolean; onPick: (speed: number) => void };

type Props = {
  trace: PuckTrace;
  clock?: SharedValue<number>;
  paper?: boolean;
  area?: boolean;
  slope?: { from: number; to: number };
  areaGuide?: { from: number; to: number };
  heightGuide?: { time: number; highlight: boolean };
  interval?: { from: number; to: number; mode: 'retry' | 'verified' };
  sketch?: PlotInput;
  compact?: boolean;
};

export function VelocityPlot({ trace, clock, area, slope, heightGuide, interval, areaGuide, sketch, compact, paper }: Props) {
  const { palette: p, dark } = useTheme();
  const id = 'velocity-' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const maxTime = trace.times[trace.times.length - 1];
  const minV = trace.velocityTicks[0];
  const maxV = trace.velocityTicks[trace.velocityTicks.length - 1];
  const { trip } = trace;
  const x = (t: number) => left + t / maxTime * (right - left);
  const y = (v: number) => bottom - (v - minV) / (maxV - minV) * (bottom - top);
  const points = sketch?.points ?? trace.times.map(time => ({ time, speed: tripVelocity(time, trip) }));
  const piece = (from: number, to: number) => {
    const edge = [from, ...trace.times.filter(t => t > from && t < to), to];
    return 'M' + x(from) + ' ' + y(0) + edge.map(t => 'L' + x(t) + ' ' + y(tripVelocity(t, trip))).join('') + 'L' + x(to) + ' ' + y(0) + 'Z';
  };
  const signedArea = area && trace.areaBreak !== undefined && minV < 0;
  const returnArea = area && trace.areaBreak !== undefined ? piece(trace.areaBreak, maxTime) : undefined;
  const hatchId = id + '-negative';
  const guideSpeed = heightGuide && tripVelocity(heightGuide.time, trip);
  const description = 'Velocity in metres per second against time in seconds. ' +
    points.map(pt => pt.speed + ' metres per second at ' + pt.time + (pt.time === 1 ? ' second' : ' seconds')).join(', ') + '.' +
    (signedArea ? ' Positive area is shaded above zero. Negative area is striped below zero.' : '') +
    (interval ? ` The marked interval runs from ${interval.from} to ${interval.to} seconds.` : '') +
    (heightGuide ? ` Height at ${heightGuide.time} seconds: ${guideSpeed} metres per second.` : '') +
    (slope ? ` The slope guide spans ${slope.from} to ${slope.to} seconds.` : '') +
    (areaGuide ? ` Shading grows between the trace and zero, from ${areaGuide.from} to ${areaGuide.to} seconds.` : '');
  const blue = paper ? p.ink : dark ? '#A8C6FF' : '#2B51A1';
  const positive = dark ? '#31466D' : '#DAE5FD';
  const negative = dark ? '#573C67' : '#EBDCF6';
  const secondStrip = dark ? '#473E71' : '#DFDAF9';
  const axis = paper ? p.ink : dark ? '#A5B5D9' : '#445677';
  const graphBg = paper ? p.page : dark ? '#1A2335' : '#F6F8FD';
  const windowLine = interval?.mode === 'verified' ? p.okText : axis;
  const crop = useAnimatedProps<{ width: number }>(() => ({ width: (clock?.get() ?? 0) / maxTime * (right - left) }));
  const cursor = useAnimatedProps<{ cx: number; cy: number }>(() => {
    const t = (clock?.get() ?? 0);
    const v = tripVelocity(t, trip);
    return { cx: left + t / maxTime * (right - left), cy: bottom - (v - minV) / (maxV - minV) * (bottom - top) };
  });

  return <View style={[styles.plot, compact && styles.compact, paper && { borderWidth: 1, borderColor: p.lineStrong, borderRadius: 4 }, { backgroundColor: graphBg }]}>
    <View style={StyleSheet.absoluteFill} accessible accessibilityRole="image" accessibilityLabel={description}>
    <Svg width="100%" height="100%" viewBox={`0 0 360 ${chartHeight}`} aria-hidden>
      <Defs>
        <ClipPath id={id}><AnimatedRect x={left} y={top - 2} height={bottom - top + 8} animatedProps={crop} /></ClipPath>
        {signedArea && <Pattern id={hatchId} width={7} height={7} patternUnits="userSpaceOnUse">
          <Path d="M-1 1L1 -1M0 7L7 0M6 8L8 6" fill="none" stroke={dark ? '#C3A6DC' : '#705686'} strokeWidth={1.1} />
        </Pattern>}
      </Defs>
      {area && <G clipPath={'url(#' + id + ')'}>
        <Path d={piece(0, trace.areaBreak ?? maxTime)} fill={positive} />
        {returnArea && <Path d={returnArea} fill={signedArea ? negative : secondStrip} />}
        {returnArea && signedArea && <Path d={returnArea} fill={'url(#' + hatchId + ')'} />}
      </G>}
      {interval?.mode === 'verified' && <G clipPath={'url(#' + id + ')'}>
        <Path d={piece(interval.from, interval.to)} fill={p.okBg} />
      </G>}
      {trace.velocityTicks.map(v => <G key={v}>
        <Line x1={left} x2={right} y1={y(v)} y2={y(v)} stroke={p.paperLine} strokeWidth={0.8} />
        <SvgText x={left - 10} y={y(v) + 5} textAnchor="end" fill={p.ink} fontFamily={font.bodySemi} fontSize={21}>{v < 0 ? '−' + Math.abs(v) : v}</SvgText>
      </G>)}
      {trace.times.map(t => <G key={t}>
        <Line x1={x(t)} x2={x(t)} y1={top} y2={bottom} stroke={p.paperLine} strokeWidth={0.8} />
        <SvgText x={x(t)} y={bottom + 20} textAnchor="middle" fill={p.ink} fontFamily={font.bodySemi} fontSize={21}>{t}</SvgText>
      </G>)}
      {minV <= 0 && maxV >= 0 && <Line x1={left} x2={right} y1={y(0)} y2={y(0)} stroke={axis} strokeWidth={heightGuide ? 2.3 : 1.6} />}
      <Line x1={left} x2={left} y1={top} y2={bottom} stroke={axis} strokeWidth={1.4} />
      <SvgText x={left} y={27} fill={p.ink} fontFamily={font.bodyBold} fontSize={23}>Velocity (m/s)</SvgText>
      <SvgText x={right} y={244} textAnchor="end" fill={p.ink} fontFamily={font.bodyBold} fontSize={23}>Time (s)</SvgText>
      <Polyline points={points.map(pt => x(pt.time) + ',' + y(pt.speed)).join(' ')}
        fill="none" stroke={blue} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
      {sketch && points.map(point => <Circle key={point.time} cx={x(point.time)} cy={y(point.speed)} r={5} fill={blue} />)}
      {heightGuide && guideSpeed !== undefined && <>
        <Path d={`M${left} ${y(guideSpeed)}H${x(heightGuide.time)}V${y(0)}`}
          fill="none" stroke={blue} strokeWidth={2} strokeDasharray="5 5" />
        {heightGuide.highlight && <Line x1={x(heightGuide.time)} x2={x(heightGuide.time)}
          y1={y(guideSpeed)} y2={y(0)} stroke={blue} strokeWidth={4} />}
        <SvgText x={x(heightGuide.time)} y={bottom + 20} textAnchor="middle" fill={blue}
          fontFamily={font.bodyBold} fontSize={21}>{heightGuide.time}</SvgText>
      </>}
      {slope && <Path d={`M${x(slope.from)} ${y(tripVelocity(slope.from, trip))}H${x(slope.to)}V${y(tripVelocity(slope.to, trip))}`}
        fill="none" stroke={blue} strokeWidth={2.2} strokeDasharray="5 5" />}
      {areaGuide && <Path d={`M${x(areaGuide.from)} ${y(0) - 6}v6H${x(areaGuide.to)}v-6`}
        fill="none" stroke={axis} strokeWidth={2} />}
      {interval && <Path
        d={`M${x(interval.from)} ${y(0) - 25}v12H${x(interval.to)}v-12`}
        fill="none" stroke={windowLine} strokeWidth={2.2} strokeDasharray={interval.mode === 'retry' ? '5 4' : undefined} />}
      {clock && <AnimatedCircle animatedProps={cursor} r={5.5} fill={graphBg} stroke={blue} strokeWidth={2.2} />}
    </Svg>
    </View>
    {sketch && trace.velocityTicks.map(speed => {
      const picked = sketch.selected === speed;
      const wrong = picked && sketch.wrong;
      return <Pressable key={speed} accessibilityRole="button"
        accessibilityLabel={`Plot ${speed} metres per second at ${sketch.time} seconds${wrong ? ', incorrect point' : ''}`} accessibilityState={{ selected: picked }}
        style={[styles.target, { left: `${x(sketch.time) / 360 * 100}%`, top: `${y(speed) / chartHeight * 100}%` }]}
        onPress={() => sketch.onPick(speed)}>
        <View style={[styles.dot, { borderColor: wrong ? p.bad : blue, backgroundColor: wrong ? p.badBg : picked ? blue : graphBg }]}>
          {wrong && <Svg width={12} height={12} viewBox="0 0 12 12" aria-hidden>
            <Path d="M3 3l6 6M9 3L3 9" stroke={p.bad} strokeWidth={1.7} strokeLinecap="round" />
          </Svg>}
        </View>
      </Pressable>;
    })}
  </View>;
}

export function VelocityPaper({ fig }: { fig: GraphFig }) {
  const low = fig.yMin ?? 0;
  const times = Array.from({ length: Math.floor(fig.tMax / fig.tTick) + 1 }, (_, index) => index * fig.tTick);
  const velocityTicks = Array.from({ length: Math.floor((fig.yMax - low) / fig.yTick) + 1 }, (_, index) => low + index * fig.yTick);
  return <VelocityPlot trace={{ trip: fig.lines[0].trip, times, velocityTicks }} paper />;
}

const styles = StyleSheet.create({
  plot: { width: '100%', aspectRatio: 360 / chartHeight, borderRadius: radius.m, overflow: 'hidden' },
  target: { position: 'absolute', width: touch, height: touch, marginLeft: -touch / 2, marginTop: -touch / 2, justifyContent: 'center', alignItems: 'center' },
  dot: { width: 18, height: 18, borderWidth: 2, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  compact: { maxWidth: 450, alignSelf: 'center' },
});
