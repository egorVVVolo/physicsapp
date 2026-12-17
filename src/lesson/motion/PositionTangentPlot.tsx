import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type ViewProps } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { cancelAnimation, Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import Svg, { Circle, ClipPath, Defs, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { examTangent, practiceTangent, practiceTimes, tangentPosition } from '@/physics/position-tangent';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace } from '@/theme/tokens';
import { useReducedMotionPref } from '@/ui/motion';

const WIDTH = 320;
const HEIGHT = 252;
const LEFT = 37;
const RIGHT = 302;
const TOP = 31;
const BOTTOM = 205;
const HANDLE_TARGET = 44;
const TURN_STEP = 0.25;
const AnimatedLine = Animated.createAnimatedComponent(Line);

const guided = {
  model: practiceTangent, duration: 3, ceiling: 16, tick: 2, handleAt: 2.8,
  min: -5, max: 3, reference: practiceTimes, initialSlope: -1,
};
const exam = {
  model: examTangent, duration: 6, ceiling: 20, tick: 4, handleAt: 5.5,
  min: -1.5, max: 6.5, reference: [2, 6] as const, initialSlope: 1.5,
};

export const initialPracticeSlope = guided.initialSlope;
export const initialExamSlope = exam.initialSlope;
export const clampExamSlope = (slope: number) => Math.max(exam.min, Math.min(exam.max, slope));

function rounded(value: number) {
  return value.toLocaleString('en-GB', { maximumFractionDigits: 2, useGrouping: false });
}

export function PositionTangentPlot({ mode, slope, onSlope, worked, compare = false, secant = false, compactControls = false }: {
  mode: 'practice' | 'exam'; slope: number; onSlope: (slope: number) => void; worked: boolean; compare?: boolean; secant?: boolean; compactControls?: boolean;
}) {
  const { palette: p, dark } = useTheme();
  const reduced = useReducedMotionPref();
  const isExam = mode === 'exam';
  const { model, duration, ceiling, tick, handleAt, min, max, reference } = isExam ? exam : guided;
  const { time, height } = model;
  const shownSlope = worked ? model.slope : slope;
  const angle = useSharedValue(shownSlope);
  const progress = useSharedValue(isExam || reduced ? 1 : 0);
  const width = useSharedValue(0);
  const startSlope = useSharedValue(slope);
  const [focused, setFocused] = useState(false);
  const curve = isExam ? p.ink : (dark ? motionTrace.dark : motionTrace.light).blue.edge;
  const line = isExam ? p.ink : dark ? '#F3AD7A' : '#963A19';
  const grid = isExam ? p.lineStrong : p.paperLine;
  const background = isExam ? p.page : p.paper;
  const clip = isExam ? 'examPositionTangentBounds' : 'practicePositionTangentBounds';
  const x = (t: number) => LEFT + (t / duration) * (RIGHT - LEFT);
  const y = (position: number) => {
    'worklet';
    return BOTTOM - (position / ceiling) * (BOTTOM - TOP);
  };
  const anchorX = x(time);
  const handleX = x(handleAt);
  const handleOffset = handleAt - time;
  const endPosition = tangentPosition(model, duration, slope);
  const lineReading = `At ${duration} seconds the line reaches ${rounded(endPosition)} metres.`;

  useEffect(() => {
    angle.set(worked && !reduced
      ? withTiming(shownSlope, { duration: 180, easing: Easing.out(Easing.cubic) }) : shownSlope);
    return () => cancelAnimation(angle);
  }, [angle, shownSlope, worked, reduced]);
  useEffect(() => {
    if (reduced || isExam) progress.set(1);
    else progress.set(withTiming(1, { duration: 220, easing: Easing.out(Easing.cubic) }));
    return () => cancelAnimation(progress);
  }, [progress, reduced, isExam]);

  const animateLine = useAnimatedProps(() => {
    const fraction = progress.get();
    const currentSlope = angle.get();
    return {
      x1: anchorX + (LEFT - anchorX) * fraction,
      y1: y(height - time * currentSlope * fraction),
      x2: anchorX + (RIGHT - anchorX) * fraction,
      y2: y(height + (duration - time) * currentSlope * fraction),
    };
  });
  const handleStyle = useAnimatedStyle(() => {
    const scale = width.get() / WIDTH;
    return {
      opacity: scale > 0 ? Math.min(1, progress.get() * 1.2) : 0,
      transform: [
        { translateX: handleX * scale - HANDLE_TARGET / 2 },
        { translateY: y(height + handleOffset * angle.get()) * scale - HANDLE_TARGET / 2 },
      ],
    };
  });
  const snap = (value: number) => {
    'worklet';
    return Math.max(min, Math.min(max, value));
  };
  const changeSlope = (value: number) => {
    const next = Math.round(snap(value) * 100) / 100;
    angle.set(next);
    onSlope(next);
  };
  const gesture = Gesture.Pan()
    .enabled(!worked)
    .minDistance(0)
    .onStart(() => {
      cancelAnimation(progress);
      progress.set(1);
      startSlope.set(angle.get());
    })
    .onUpdate(event => {
      const unitsPerPixel = ceiling / ((BOTTOM - TOP) * Math.max(1, width.get()) / WIDTH);
      angle.set(snap(startSlope.get() - event.translationY * unitsPerPixel / handleOffset));
    })
    .onEnd((_event, success) => {
      if (success) scheduleOnRN(changeSlope, angle.get());
      else angle.set(startSlope.get());
    });
  const keyboard: ViewProps | undefined = Platform.OS === 'web' ? {
    tabIndex: 0,
    'aria-valuemin': tangentPosition(model, duration, min),
    'aria-valuemax': tangentPosition(model, duration, max),
    'aria-valuenow': endPosition,
    'aria-valuetext': lineReading,
    onKeyDown: event => {
      const key = 'key' in event && typeof event.key === 'string' ? event.key : event.nativeEvent.key;
      if (key === 'ArrowUp' || key === 'ArrowDown') {
        event.preventDefault();
        changeSlope(slope + (key === 'ArrowUp' ? TURN_STEP : -TURN_STEP));
      }
    },
  } : undefined;
  const first = reference[0];
  const last = reference[1];
  const firstY = y(tangentPosition(model, first));
  const lastY = y(tangentPosition(model, last));
  const reading = worked && !isExam;
  const curvePath = Array.from({ length: 49 }, (_, i) => {
    const t = duration * (i / 48);
    return `${i === 0 ? 'M' : 'L'}${x(t).toFixed(2)} ${y(model.position(t)).toFixed(2)}`;
  }).join(' ');
  const nearby = isExam ? [3, 5] : [1.5, 2.5];
  const readingAt = (t: number) => `${rounded(model.position(t))} metres at ${t} seconds`;
  const traceDescription = `Position against time. The marked point is ${readingAt(time)}. `
    + `The curve runs from ${readingAt(0)} to ${readingAt(duration)}. `
    + `Near the marked point, it passes through ${nearby.map(readingAt).join(' and ')}.`
    + (worked ? compare
      ? ` At ${duration} seconds your dashed line reaches ${rounded(endPosition)} metres and the solid tangent reaches ${rounded(tangentPosition(model, last))} metres.`
      : ` The solid tangent passes through ${rounded(tangentPosition(model, first))} metres at ${first} seconds and ${rounded(tangentPosition(model, last))} metres at ${last} seconds.`
      : '')
    + (secant ? ` A dashed secant joins the curve at ${readingAt(first)} and ${readingAt(last)}.` : '');

  return (
    <View style={styles.group}>
      <View style={[styles.plot, { backgroundColor: background, borderColor: p.line, borderRadius: isExam ? 4 : 15 }]}
        onLayout={event => width.set(event.nativeEvent.layout.width - 2)}>
        <View style={StyleSheet.absoluteFill} pointerEvents="none" accessible accessibilityRole="image" accessibilityLabel={traceDescription}>
          <Svg width="100%" height="100%" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden>
            <Defs><ClipPath id={clip}><Rect x={LEFT} y={TOP} width={RIGHT - LEFT} height={BOTTOM - TOP} /></ClipPath></Defs>
            <SvgText x={LEFT} y={23} fill={p.ink} fontFamily={font.bodyBold} fontSize={23}>Position / m</SvgText>
            {Array.from({ length: ceiling / tick + 1 }, (_, idx) => {
              const value = idx * tick;
              return <G key={value}>
                <Line x1={LEFT} x2={RIGHT} y1={y(value)} y2={y(value)} stroke={grid} strokeWidth={0.75} />
                {(!reading || Math.abs(y(value) - firstY) > 16) &&
                  <SvgText x={LEFT - 8} y={y(value) + 5} textAnchor="end" fill={reading && y(value) === lastY ? line : p.ink}
                    fontFamily={reading && y(value) === lastY ? font.bodyBold : font.body} fontSize={20}>{value}</SvgText>}
              </G>;
            })}
            {reading && <G>
              <SvgText x={LEFT - 8} y={firstY + 5} textAnchor="end" fill={line} fontFamily={font.bodyBold} fontSize={21}>
                {tangentPosition(model, first)}
              </SvgText>
              <Line x1={LEFT} x2={x(last)} y1={lastY} y2={lastY} stroke={line} strokeDasharray="2 5" />
            </G>}
            {Array.from({ length: duration + 1 }, (_, value) => (
              <G key={value}>
                <Line x1={x(value)} x2={x(value)} y1={TOP} y2={BOTTOM} stroke={grid} strokeWidth={0.75} />
                <SvgText x={x(value)} y={BOTTOM + 18} textAnchor="middle" fill={p.ink} fontFamily={font.body} fontSize={20}>{value}</SvgText>
              </G>
            ))}
            <Path d={`M${LEFT} ${TOP}V${BOTTOM}H${RIGHT}`} fill="none" stroke={p.ink} strokeWidth={1.4} />
            <SvgText x={RIGHT} y={HEIGHT - 8} textAnchor="end" fill={p.ink} fontFamily={font.bodyBold} fontSize={23}>Time / s</SvgText>
            {!secant && <Line x1={anchorX} x2={anchorX} y1={y(height)} y2={BOTTOM} stroke={p.muted} strokeWidth={1} strokeDasharray="3 4" />}
            <G clipPath={`url(#${clip})`}>
              <Path d={curvePath} fill="none" stroke={curve} strokeWidth={isExam ? 4 : 4.5} strokeLinecap="round" strokeLinejoin="round" />
              {secant && <Line x1={x(first)} x2={x(last)} y1={y(model.position(first))} y2={y(model.position(last))}
                stroke={p.muted} strokeWidth={2} strokeDasharray="6 4" />}
              {worked && compare && <Line x1={LEFT} x2={RIGHT} y1={y(tangentPosition(model, 0, slope))} y2={y(tangentPosition(model, duration, slope))}
                stroke={p.muted} strokeWidth={1.7} strokeDasharray="5 5" />}
              <AnimatedLine animatedProps={animateLine} stroke={line} strokeWidth={worked || !isExam ? 3.1 : 2.6}
                strokeDasharray={isExam && !worked ? '6 3' : undefined} />
              {worked && !secant && <Path d={`M${x(first)} ${firstY}H${x(last)}V${lastY}`} fill="none" stroke={line} strokeWidth={1.2} strokeDasharray="4 4" />}
            </G>
            <Circle cx={anchorX} cy={y(height)} r={4.5} stroke={background} strokeWidth={1.6} fill={curve} />
            {worked && <>
              <Circle cx={x(first)} cy={firstY} r={3.5} stroke={background} strokeWidth={1.3} fill={line} />
              <Circle cx={x(last)} cy={lastY} r={3.5} stroke={background} strokeWidth={1.3} fill={line} />
            </>}
          </Svg>
        </View>
        {!worked && (
          <GestureDetector gesture={gesture}>
            <Animated.View {...keyboard} accessible accessibilityRole="adjustable" accessibilityLabel="Turn the line"
              accessibilityValue={{ text: lineReading }} accessibilityLiveRegion="polite"
              accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
              onAccessibilityAction={event => changeSlope(slope + (event.nativeEvent.actionName === 'increment' ? TURN_STEP : -TURN_STEP))}
              onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
              style={[styles.handleTarget, { borderColor: focused ? p.select : 'transparent' }, handleStyle]}>
              <View style={[styles.handle, { backgroundColor: background, borderColor: line }]} pointerEvents="none">
                <View style={[styles.grip, { backgroundColor: line }]} />
                <View style={[styles.grip, { backgroundColor: line }]} />
              </View>
            </Animated.View>
          </GestureDetector>
        )}
      </View>
      {!worked && <View style={styles.controls}>
        {([['Turn down', -TURN_STEP], ['Turn up', TURN_STEP]] as const).map(([label, amount]) => (
          <Pressable key={label} accessibilityRole="button" accessibilityLabel={label} onPress={() => changeSlope(slope + amount)}
            style={({ pressed }) => [styles.control, { backgroundColor: pressed ? p.selectBg : p.page, borderColor: p.lineStrong }]}>
            <Text style={[styles.controlText, { color: p.ink }]}>{compactControls ? (amount < 0 ? 'Down' : 'Up') : label}</Text>
          </Pressable>
        ))}
      </View>}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 9, width: '100%', maxWidth: 450, alignSelf: 'center' },
  plot: { width: '100%', aspectRatio: WIDTH / HEIGHT, borderWidth: 1 },
  handleTarget: {
    position: 'absolute', top: 0, left: 0, width: HANDLE_TARGET, height: HANDLE_TARGET,
    borderWidth: 2, borderRadius: HANDLE_TARGET / 2, alignItems: 'center', justifyContent: 'center',
  },
  handle: { width: 23, height: 23, borderRadius: 12, borderWidth: 2, gap: 3, alignItems: 'center', justifyContent: 'center' },
  grip: { width: 8, height: 1.5, borderRadius: 1 },
  controls: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  control: { flexGrow: 1, flexBasis: 105, minHeight: 44, padding: 8, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  controlText: { fontFamily: font.bodySemi, fontSize: 16, textAlign: 'center' },
});
