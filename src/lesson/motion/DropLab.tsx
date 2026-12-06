import { useEffect, useRef, useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedProps, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { keepUnitsIn } from '@/content/units';
import {
  dropHeights, dropLineFor, dropReadings, dropSample,
  matchesDropEstimate, matchesDropGradient,
} from '@/physics/free-fall-practical';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace, radius } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { useReducedMotionPref } from '@/ui/motion';
import { Body, Prompt } from '../text';
import { ToolButton } from './Controls';

type Reading = (typeof dropReadings)[number];
type DropLine = ReturnType<typeof dropLineFor>;
type Unit = 'm/s' | 'm/s²';
type Result = 'checked' | 'revealed';
const AnimatedBall = Animated.createAnimatedComponent(Circle);
const gateY = 142;
const ballRadius = 8;
const heightScale = 59;

export function DropLab({ onMeasured, onPlot }: { onMeasured: () => void; onPlot?: () => void }) {
  const { palette: p } = useTheme();
  const reduced = useReducedMotionPref();
  const [height, setHeight] = useState<number>(dropHeights[2]);
  const [readings, setReadings] = useState<Reading[]>([]);
  const [running, setRunning] = useState(false);
  const [line, setLine] = useState<DropLine>();
  const [readingsOpen, setReadingsOpen] = useState(false);
  const [entry, setEntry] = useState('');
  const [unit, setUnit] = useState<Unit>();
  const [hint, setHint] = useState('');
  const [gradientResult, setGradientResult] = useState<Result>();
  const [attempted, setAttempted] = useState(false);
  const [result, setResult] = useState<Result>();
  const active = useRef(false);
  const completed = useRef(false);
  const token = useRef(0);
  const clock = useSharedValue(0);
  const currentReading = readings.find(row => row.height === height);

  useEffect(() => () => {
    token.current++;
    cancelAnimation(clock);
  }, [clock]);

  function selectHeight(value: number) {
    if (active.current || height === value) return;
    feedback.pick();
    setHeight(value);
    const previous = readings.some(row => row.height === value);
    clock.set(previous ? dropSample(value, 1).time : 0);
  }

  function record(id: number, releasedHeight: number) {
    if (id !== token.current) return;
    const row = dropReadings.find(item => item.height === releasedHeight);
    if (!row) return;
    setReadings(previous => previous.some(item => item.height === releasedHeight) ? previous
      : [...previous, row].sort((a, b) => a.height - b.height));
    active.current = false;
    setRunning(false);
    feedback.pick();
  }

  function release() {
    if (active.current || currentReading || line) return;
    active.current = true;
    const id = ++token.current;
    const end = dropSample(height, 1).time;
    clock.set(0);
    if (reduced) {
      clock.set(end);
      return record(id, height);
    }
    setRunning(true);
    clock.set(withTiming(end, { duration: Math.round(end * 1900), easing: Easing.linear },
      done => { if (done) scheduleOnRN(record, id, height); }));
  }

  function finish(mode: Result) {
    if (completed.current) return;
    completed.current = true;
    Keyboard.dismiss();
    setHint('');
    setResult(mode);
    if (mode === 'checked') feedback.right();
    onMeasured();
  }

  function acceptGradient(mode: Result) {
    if (gradientResult) return;
    Keyboard.dismiss();
    setGradientResult(mode);
    setEntry('');
    setUnit(undefined);
    setHint('');
    setAttempted(false);
    if (mode === 'checked') feedback.right();
  }

  function check() {
    if (completed.current || !line) return;
    Keyboard.dismiss();
    setAttempted(true);
    const input = entry.trim().replace(',', '.');
    const value = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(input) ? Number(input) : NaN;
    if (unit === 'm/s²' && Number.isFinite(value)) {
      if (!gradientResult && matchesDropGradient(value, line.gradient)) return acceptGradient('checked');
      if (gradientResult && matchesDropEstimate(value, line.estimate)) return finish('checked');
    }
    feedback.wrong();
    if (unit !== 'm/s²') setHint('Height is in metres and the horizontal axis is in seconds squared. Divide those units as well as the numbers.');
    else if (!Number.isFinite(value)) setHint('Enter one number, such as a decimal. Select the unit separately.');
    else if (!gradientResult) setHint('Use the two squares, A and B. Divide their difference in height by their difference in squared time.');
    else if (matchesDropGradient(value, line.gradient)) setHint('That is the gradient, not g. Compare h = ½gt² with the equation of a straight line: what multiplies t²?');
    else setHint('The coefficient of t² is half of g. Use the checked gradient to find g.');
  }

  return <View style={styles.stack}>
    {!line ? <>
      <Apparatus height={height} clock={clock} reading={currentReading} running={running} />
      <View style={styles.options}>
        {dropHeights.map(value => <ToolButton key={value} label={keepUnitsIn(value.toFixed(2) + ' m')}
          selected={height === value} disabled={running} onPress={() => selectHeight(value)} />)}
      </View>
      <Body style={[styles.copy, { color: p.muted }]} accessibilityLiveRegion="polite">
        {running ? 'The timer is running. It stops when the light beam breaks.'
          : currentReading ? `${currentReading.time.toFixed(3)} s recorded. ${readings.length >= 3 ? 'Plot the readings or choose another height.' : 'Choose an unused height.'}`
            : `${readings.length} of 3 different heights recorded. Choose heights spread across the range.`}
      </Body>
      <View style={styles.options}>
        <ToolButton label={running ? 'Timing…' : currentReading ? 'Reading recorded' : 'Release the ball'}
          disabled={running || !!currentReading} selected={!currentReading && !running} onPress={release} />
        {readings.length >= 3 && <ToolButton label="Plot readings" selected={!!currentReading} disabled={running}
          onPress={() => {
            if (active.current || readings.length < 3) return;
            feedback.pick();
            setLine(dropLineFor(readings));
            onPlot?.();
          }} />}
      </View>
      {readings.length > 0 && <ReadingsTable readings={readings} />}
      <Body style={[styles.detail, { color: p.muted }]}>Playback is slowed down. The simulated timer rounds each reading to the nearest 0.001 s.</Body>
    </> : <>
      <DropPlot readings={readings} line={line} />
      <Body style={[styles.detail, { color: p.muted }]}>Dots are your readings. A and B are reference points on a fit to your readings, not extra drops. The fit goes through the origin: for an ideal release from rest, zero drop height means zero fall time.</Body>
      <View style={[styles.points, { borderColor: p.paperLine }]}>
        {line.readings.map((row, i) => <View key={row.timeSquared} style={styles.point}>
          <Text style={[styles.pointName, { color: p.ink }]}>{i === 0 ? 'Point A' : 'Point B'}</Text>
          <Text style={[styles.pointValue, { color: p.ink }]}>{keepUnitsIn(`${row.timeSquared.toFixed(2)} s², ${row.height.toFixed(2)} m`)}</Text>
        </View>)}
      </View>
      {result ? <View accessibilityLiveRegion="polite" style={styles.stack}>
        <Prompt>{result === 'checked' ? 'Estimate checked' : 'Worked estimate'}</Prompt>
        <Body style={styles.copy}>{keepUnitsIn(`Gradient ≈ ${line.gradient.toFixed(2)} m/s². The gradient is g ÷ 2, so double it to estimate g.`)}</Body>
        <Text style={[styles.result, { color: p.ink }]}>{keepUnitsIn(`g ≈ ${line.estimate.toFixed(2)} m/s²`)}</Text>
      </View> : <>
        {gradientResult && <Body style={[styles.copy, { color: p.muted }]} accessibilityLiveRegion="polite">
          {keepUnitsIn(`Gradient ≈ ${line.gradient.toFixed(2)} m/s². In h = ½gt², how does g relate to this gradient?`)}
        </Body>}
        <Prompt>{gradientResult ? 'Estimate g from the gradient' : 'Find the gradient between A and B'}</Prompt>
        <TextInput value={entry} onChangeText={value => { setEntry(value); setHint(''); }}
          accessibilityLabel={gradientResult ? 'Numerical estimate of g' : 'Numerical gradient'} placeholder={gradientResult ? 'Enter your estimate' : 'Enter the gradient'} placeholderTextColor={p.faint}
          keyboardType="decimal-pad" autoCorrect={false} autoCapitalize="none" maxLength={14}
          style={[styles.input, { color: p.ink, borderColor: p.lineStrong }]} />
        <View style={styles.options}>
          {(['m/s', 'm/s²'] as const).map(value => <ToolButton key={value} label={value} selected={unit === value}
            onPress={() => { feedback.pick(); setUnit(value); setHint(''); }} />)}
        </View>
        <View style={styles.options}>
          <ToolButton label={gradientResult ? 'Check estimate' : 'Check gradient'} selected disabled={!entry.trim() || !unit} onPress={check} />
          {attempted && <ToolButton label={gradientResult ? 'Show worked estimate' : 'Show gradient'}
            onPress={() => gradientResult ? finish('revealed') : acceptGradient('revealed')} />}
        </View>
        {!!hint && <Body style={[styles.copy, { color: p.badText }]} accessibilityLiveRegion="polite">{hint}</Body>}
      </>}
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: readingsOpen }}
        style={({ pressed }) => [styles.readingsToggle, { opacity: pressed ? 0.72 : 1 }]}
        onPress={() => { feedback.pick(); setReadingsOpen(value => !value); }}>
        <Text style={[styles.readingsToggleText, { color: p.forceText }]}>
          {readingsOpen ? 'Hide recorded readings' : 'Show recorded readings'}
        </Text>
      </Pressable>
      {readingsOpen && <ReadingsTable readings={readings} />}
    </>}
  </View>;
}

function Apparatus({ height, clock, reading, running }: {
  height: number; clock: SharedValue<number>; reading?: Reading; running: boolean;
}) {
  const { dark, palette: p } = useTheme();
  const metal = dark ? '#9BABBF' : '#687C95';
  const beam = dark ? '#71DDD0' : '#006B68';
  const ball = dark ? '#FFA877' : '#A63F1C';
  const ballProps = useAnimatedProps<{ cy: number }>(() => ({ cy: gateY - ballRadius - (height - dropSample(height, clock.get()).distance) * heightScale }));
  const releaseEdgeY = gateY - height * heightScale;
  const releaseY = releaseEdgeY - ballRadius;
  const alt = `A ball is released from a clamp ${height} metres above the light gate, measured from the bottom of the ball. ` +
    (running ? 'The timer is running.' : reading ? 'The beam broke and the timer stopped at ' + reading.time.toFixed(3) + ' seconds.' : 'The timer is ready.');
  return <View style={[styles.apparatus, { backgroundColor: p.paper }]} accessible accessibilityRole="image" accessibilityLabel={alt}>
    <Svg width="100%" height="100%" viewBox="0 0 340 177" aria-hidden>
      <Path d="M37 24V156H136" stroke={metal} strokeWidth={8} fill="none" strokeLinecap="round" />
      <Rect x={28} y={109} width={18} height={13} rx={3} fill={p.lineStrong} />
      <Path d={`M39 ${releaseY}H99`} stroke={metal} strokeWidth={5} />
      <Path d={`M100 ${releaseY - 5}v10m0 -5h11`} stroke={p.ink} fill="none" strokeWidth={2} />
      <Path d={`M149 ${releaseEdgeY}V${gateY}`} stroke={metal} strokeWidth={1} strokeDasharray="3 4" />
      <Path d={`M145 ${releaseEdgeY}h8M145 ${gateY}h8`} fill="none" stroke={metal} strokeWidth={1.3} />
      <Path d="M94 150v-15h10m32 0h10v15" fill="none" stroke={metal} strokeWidth={6} strokeLinejoin="round" />
      <Line x1={104} y1={gateY} x2={136} y2={gateY} stroke={beam} strokeWidth={2.2}
        strokeDasharray={reading ? '4 5' : undefined} />
      <AnimatedBall cx={120} cy={releaseY} animatedProps={ballProps} r={ballRadius} fill={ball} stroke={p.ink} strokeWidth={1} />
      <SvgText x={168} y={38} fill={p.muted} fontFamily={font.bodySemi} fontSize={17}>Release height</SvgText>
      <SvgText x={168} y={63} fill={p.ink} fontFamily={font.bodyBold} fontSize={23}>{height.toFixed(2)} m</SvgText>
      <SvgText x={168} y={92} fill={p.muted} fontFamily={font.bodySemi} fontSize={17}>Light-gate timer</SvgText>
      <SvgText x={168} y={120} fill={p.ink} fontFamily={font.bodyBold} fontSize={24}>
        {running ? 'Timing…' : reading ? reading.time.toFixed(3) + ' s' : '0.000 s'}
      </SvgText>
      <SvgText x={168} y={145} fill={p.muted} fontFamily={font.bodySemi} fontSize={16}>
        {reading ? 'Beam broken · stopped' : 'Beam at the bottom'}
      </SvgText>
    </Svg>
  </View>;
}

function ReadingsTable({ readings }: { readings: readonly Reading[] }) {
  const { palette: p } = useTheme();
  return <View style={[styles.table, { borderColor: p.lineStrong }]}>
    <View style={[styles.row, { backgroundColor: p.paper }]}>
      {['Height (m)', 'Time (s)', 'Time² (s²)'].map(heading => <Text key={heading} style={[styles.cell, styles.head, { color: p.ink }]}>{heading}</Text>)}
    </View>
    {readings.map(row => <View key={row.height} style={[styles.row, { borderTopWidth: 1, borderColor: p.paperLine }]}
      accessible accessibilityLabel={`${row.height} metres; ${row.time.toFixed(3)} seconds; squared time ${row.timeSquared.toFixed(4)} seconds squared`}>
      {[row.height.toFixed(2), row.time.toFixed(3), row.timeSquared.toFixed(4)].map((value, i) =>
        <Text key={i} style={[styles.cell, { color: p.ink }]}>{value}</Text>)}
    </View>)}
  </View>;
}

const axisLeft = 44;
const axisRight = 306;
const axisTop = 34;
const axisBottom = 169;
const x = (n: number) => axisLeft + n / 0.4 * (axisRight - axisLeft);
const y = (n: number) => axisBottom - n / 2 * (axisBottom - axisTop);

function DropPlot({ readings, line }: { readings: readonly Reading[]; line: DropLine }) {
  const { dark, palette: p } = useTheme();
  const { blue } = dark ? motionTrace.dark : motionTrace.light;
  const data = dark ? '#FFA877' : '#A63F1C';
  const [a, b] = line.readings;
  return <View style={[styles.graph, { backgroundColor: p.paper }]} accessible accessibilityRole="image"
    accessibilityLabel={'Drop height in metres against time squared in seconds squared. ' + readings.length + ' round dots are measured readings. Square marks A and B lie on the through-origin fit to those readings.'}>
    <Svg width="100%" height="100%" viewBox="0 0 340 214" aria-hidden>
      {[0, 0.5, 1, 1.5, 2].map(value => <G key={value}>
        <Line x1={x(0)} x2={x(0.4)} y1={y(value)} y2={y(value)} stroke={p.paperLine} />
        <SvgText x={x(0) - 9} y={y(value) + 5} fill={p.muted} textAnchor="end" fontFamily={font.bodySemi} fontSize={16}>{value}</SvgText>
      </G>)}
      {[0, 0.1, 0.2, 0.3, 0.4].map(value => <G key={value}>
        <Line x1={x(value)} x2={x(value)} y1={y(0)} y2={y(2)} stroke={p.paperLine} />
        <SvgText x={x(value)} y={y(0) + 20} fill={p.muted} textAnchor="middle" fontFamily={font.bodySemi} fontSize={16}>{value}</SvgText>
      </G>)}
      <Path d={`M${x(0)} ${y(2)}V${y(0)}H${x(0.4)}`} fill="none" stroke={p.ink} strokeWidth={1.5} />
      <SvgText x={x(0)} y={21} fill={p.ink} fontFamily={font.bodySemi} fontSize={18}>Drop height (m)</SvgText>
      <SvgText x={x(0.4)} y={209} fill={p.ink} textAnchor="end" fontFamily={font.bodySemi} fontSize={18}>Time squared (s²)</SvgText>
      <Line x1={x(a.timeSquared)} y1={y(a.height)} x2={x(0.4)} y2={y(0.4 * line.gradient)}
        stroke={blue.edge} strokeWidth={2.4} />
      {readings.map(row => <Circle key={row.height} cx={x(row.timeSquared)} cy={y(row.height)} r={4.5}
        fill={data} stroke={p.paper} strokeWidth={1.1} />)}
      {[a, b].map((row, i) => <G key={row.timeSquared}>
        <Rect x={x(row.timeSquared) - 4.5} y={y(row.height) - 4.5} width={9} height={9} fill={p.paper} stroke={blue.edge} strokeWidth={2} />
        <SvgText x={x(row.timeSquared) + (i === 0 ? 13 : -13)} y={y(row.height) - 10} textAnchor={i === 0 ? 'start' : 'end'}
          fill={p.ink} fontFamily={font.bodyBold} fontSize={18}>{i === 0 ? 'A' : 'B'}</SvgText>
      </G>)}
    </Svg>
  </View>;
}

const styles = StyleSheet.create({
  stack: { gap: 12 },
  copy: { fontSize: 17, lineHeight: 24 },
  detail: { fontSize: 16, lineHeight: 23 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  apparatus: { width: '100%', aspectRatio: 340 / 177, borderRadius: radius.m, overflow: 'hidden' },
  graph: { width: '100%', aspectRatio: 340 / 214, borderRadius: radius.m, overflow: 'hidden' },
  table: { borderWidth: 1, borderRadius: radius.m, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 5, paddingVertical: 8, gap: 5 },
  cell: { flex: 1, textAlign: 'center', fontFamily: font.body, fontVariant: ['tabular-nums'], fontSize: 16, lineHeight: 22 },
  head: { fontFamily: font.bodySemi },
  points: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 18, rowGap: 8, borderBottomWidth: 1, paddingBottom: 10 },
  point: { flexGrow: 1 },
  pointName: { fontFamily: font.bodySemi, fontSize: 16, lineHeight: 22 },
  pointValue: { fontFamily: font.body, fontVariant: ['tabular-nums'], fontSize: 17, lineHeight: 24 },
  input: { borderWidth: 1, borderRadius: radius.s, minHeight: 48, paddingHorizontal: 13, paddingVertical: Platform.OS === 'ios' ? 8 : 5, fontFamily: font.bodyMedium, fontSize: 19 },
  readingsToggle: { minHeight: 44, alignSelf: 'flex-start', justifyContent: 'center', paddingHorizontal: 2 },
  readingsToggleText: { fontFamily: font.bodySemi, fontSize: 16, lineHeight: 22 },
  result: { fontFamily: font.displaySemi, fontSize: 28, lineHeight: 35 },
});
