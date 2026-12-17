import { useEffect, useRef, useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedProps, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { keepUnitsIn } from '@/content/units';
import {
  dropHeights, dropLineFor, dropReadings, dropSample,
  matchesDropEstimate, matchesDropGradient,
} from '@/physics/free-fall-practical';
import { readDropLabDraft, writeDropLabDraft, type SquareMistake } from '@/session/drop-lab-draft';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace, radius } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { useReducedMotionPref } from '@/ui/motion';
import { MainButton } from '@/ui/parts';
import { Frame } from '../Frame';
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

function parseEntry(entry: string) {
  const input = entry.trim().replace(',', '.');
  return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(input) ? Number(input) : NaN;
}

function retryHint(value: number, unit: Unit | undefined, line: DropLine, estimating: boolean) {
  if (unit !== 'm/s²') return 'Height is in metres and the horizontal axis is in seconds squared. Divide those units as well as the numbers.';
  if (!Number.isFinite(value)) return 'Enter one number, such as a decimal. Select the unit separately.';
  if (!estimating) return 'Use the two squares, A and B. Divide their difference in height by their difference in squared time.';
  if (matchesDropGradient(value, line.gradient)) return 'That is the gradient, not g. Compare h = ½gt² with the equation of a straight line: what multiplies t²?';
  return 'The coefficient of t² is half of g. Use the checked gradient to find g.';
}

export function DropLab({ title, intro, onNext, saved, onDraft }: {
  title: string; intro: string; onNext: () => void; saved?: string; onDraft?: (value: string) => void;
}) {
  const { palette: p } = useTheme();
  const reduced = useReducedMotionPref();
  const { width, height: viewHeight } = useWindowDimensions();
  const compact = width <= 520 && viewHeight <= 680;
  const tightFit = viewHeight <= 680;
  const stationWidth = width > 520 ? Math.min(520, Math.max(348, viewHeight - 250)) : undefined;
  const station = stationWidth === undefined ? undefined : { alignSelf: 'center' as const, width: '100%' as const, maxWidth: stationWidth };
  const [initial] = useState(() => {
    const draft = readDropLabDraft(saved);
    return { draft, readings: dropReadings.filter(row => draft.heights.includes(row.height)) };
  });
  const [height, setHeight] = useState<number>(initial.draft.selectedHeight);
  const [readings, setReadings] = useState<Reading[]>(initial.readings);
  const [running, setRunning] = useState(false);
  const [line, setLine] = useState<DropLine | undefined>(() => initial.draft.plotted ? dropLineFor(initial.readings) : undefined);
  const [plotReading, setPlotReading] = useState<Reading | undefined>(() => initial.readings.find(row => row.height === initial.draft.plotHeight));
  const [squareMistake, setSquareMistake] = useState<SquareMistake | undefined>(initial.draft.squareMistake);
  const [readingsOpen, setReadingsOpen] = useState(false);
  const [entry, setEntry] = useState(initial.draft.entry ?? '');
  const [unit, setUnit] = useState<Unit | undefined>(initial.draft.unit);
  const [hint, setHint] = useState(() => {
    if (!initial.draft.entryChecked || !line || !entry.trim() || !unit || initial.draft.result) return '';
    const value = parseEntry(entry);
    const estimating = !!initial.draft.gradientResult;
    const matches = estimating ? matchesDropEstimate(value, line.estimate) : matchesDropGradient(value, line.gradient);
    return unit === 'm/s²' && matches ? '' : retryHint(value, unit, line, estimating);
  });
  const [gradientResult, setGradientResult] = useState<Result | undefined>(initial.draft.gradientResult);
  const [attempted, setAttempted] = useState(!!initial.draft.attempted);
  const [result, setResult] = useState<Result | undefined>(initial.draft.result);
  const active = useRef(false);
  const completed = useRef(initial.draft.result !== undefined);
  const token = useRef(0);
  const clock = useSharedValue(initial.draft.heights.includes(initial.draft.selectedHeight)
    ? dropSample(initial.draft.selectedHeight, 1).time : 0);
  const currentReading = readings.find(row => row.height === height);

  const [canonicalInitial] = useState(() => writeDropLabDraft(initial.draft));
  const lastDraft = useRef(canonicalInitial);
  useEffect(() => {
    if (!onDraft) return;
    const next = writeDropLabDraft({
      heights: readings.map(row => row.height), selectedHeight: height, plotHeight: plotReading?.height,
      plotted: !!line, squareMistake, gradientResult, result,
      ...(line && !result ? {
        entry, unit, attempted: attempted ? true as const : undefined, entryChecked: hint ? true as const : undefined,
      } : {}),
    });
    if (lastDraft.current === next) return;
    lastDraft.current = next;
    onDraft(next);
  }, [attempted, entry, gradientResult, height, hint, line, onDraft, plotReading, readings, result, squareMistake, unit]);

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
    const value = parseEntry(entry);
    if (unit === 'm/s²' && Number.isFinite(value)) {
      if (!gradientResult && matchesDropGradient(value, line.gradient)) return acceptGradient('checked');
      if (gradientResult && matchesDropEstimate(value, line.estimate)) return finish('checked');
    }
    feedback.wrong();
    setHint(retryHint(value, unit, line, !!gradientResult));
  }

  function preparePlot() {
    if (active.current || readings.length < 3) return;
    feedback.pick();
    setPlotReading(currentReading ?? readings.at(-1));

  }

  function checkSquaredTime(option: 'squared' | SquareMistake) {
    if (!plotReading || line) return;
    if (option !== 'squared') {
      feedback.wrong();
      setSquareMistake(option);
      return;
    }
    feedback.right();
    setSquareMistake(undefined);
    setLine(dropLineFor(readings));

  }

  const squareOptions = ['raw', 'squared', 'double'] as const;
  const optionOffset = plotReading ? dropHeights.findIndex(value => value === plotReading.height) : 0;

  const model = !line && !plotReading;
  const phase = result ? 4 : gradientResult ? 3 : line ? 2 : plotReading ? 1 : 0;
  let content;

  if (readingsOpen) return <Frame settleOnOpen footer={<MainButton label="Hide recorded readings" onPress={() => setReadingsOpen(false)} />}>
    <View style={[styles.rig, station]}>
      <Prompt compact={compact}>Recorded drops</Prompt>
      <ReadingsTable readings={readings} showSquared={!!line} />
      <Body style={[styles.detail, { color: p.muted }]}>Playback is slowed down. The timer rounds to the nearest 0.001 s.</Body>
    </View>
  </Frame>;

  if (model) content = <View key="apparatus" style={[styles.rig, station]}>
    <View style={styles.measureHeading}>
      <Prompt compact={compact}>{compact ? 'Measure g' : title}</Prompt>
      <Text style={[styles.heights, { color: p.muted }]} accessibilityLiveRegion="polite"
        accessibilityLabel={`${readings.length} heights recorded. Use at least three.`}>
        {compact ? `${readings.length} / 3` : readings.length < 3 ? `${readings.length} / 3 heights` : `${readings.length} heights`}
      </Text>
    </View>
    <Apparatus height={height} clock={clock} reading={currentReading} running={running} />
    {readings.length === 0 && <Body style={styles.copy} accessibilityLabel={compact ? intro : undefined}>
      {compact ? 'Time to the beam.' : intro}
    </Body>}
    <View style={styles.options}>
      {dropHeights.map(value => {
        const label = keepUnitsIn(value.toFixed(2) + ' m');
        return compact ? <BenchButton key={value} label={label} tile selected={height === value}
          disabled={running} onPress={() => selectHeight(value)} />
          : <ToolButton key={value} label={label} selected={height === value} disabled={running} onPress={() => selectHeight(value)} />;
      })}
    </View>
    <View style={styles.options}>
      <ToolButton label={running ? 'Timing…' : currentReading ? 'Reading recorded' : 'Release the ball'}
        disabled={running || !!currentReading} selected={!currentReading && !running} onPress={release} />
      {readings.length >= 3 && <ToolButton label="Plot readings" selected={!!currentReading} disabled={running} onPress={preparePlot} />}
    </View>
  </View>;
  else if (!line && plotReading) content = <View key="square-time" style={[styles.stack, station]}>
    <Prompt compact={compact}>{compact ? 'Square the time' : 'Square the recorded time'}</Prompt>
    <View style={[styles.sample, { backgroundColor: p.paper }]}>
      <Text style={[styles.sampleText, { color: p.ink }]}>{keepUnitsIn(`Drop ${plotReading.height.toFixed(2)} m`)}</Text>
      <Text style={[styles.sampleText, { color: p.ink }]}>{keepUnitsIn(`Timer ${plotReading.time.toFixed(3)} s`)}</Text>
    </View>
    <Body style={styles.copy}>t² goes on the x-axis. Use four decimal places.</Body>
    <View style={styles.options}>
      {squareOptions.map((_, index) => {
        const option = squareOptions[(optionOffset + index) % squareOptions.length];
        const value = option === 'squared' ? plotReading.timeSquared : option === 'raw' ? plotReading.time : 2 * plotReading.time;
        return <ToolButton key={option} label={keepUnitsIn(`${value.toFixed(4)} s²`)} onPress={() => checkSquaredTime(option)} />;
      })}
    </View>
    {squareMistake && <Body style={[styles.copy, { color: p.badText }]} accessibilityLiveRegion="polite">
      {squareMistake === 'raw' ? 'That is the time in seconds. Square it.' : 'Multiply the time by itself, not by two.'}
    </Body>}
  </View>;
  else if (line) {
    const [a, b] = line.readings;
    const rise = (b.height - a.height).toFixed(2);
    const run = (b.timeSquared - a.timeSquared).toFixed(2);
    const slope = line.gradient.toFixed(3);
    const value = parseEntry(entry);
    const clue = !hint ? '' : !tightFit ? hint : unit !== 'm/s²' ? 'Divide those units: m ÷ s².'
      : !Number.isFinite(value) ? 'Enter a number; choose a unit.'
      : !gradientResult ? 'Use A and B: rise ÷ run.'
      : matchesDropGradient(value, line.gradient) ? 'That is the gradient, not g.' : 'The gradient is half of g.';
    const step = result ? result === 'checked' ? 'Estimate checked' : 'Worked estimate'
      : gradientResult ? tightFit ? 'Estimate g' : 'Estimate g from the gradient'
        : tightFit ? 'Gradient' : 'Find the gradient between A and B';
    const cue = gradientResult
      ? tightFit ? `Slope ≈ ${slope} m/s² · h = ½gt²`
        : `Gradient ≈ ${slope} m/s². Keep your unrounded result. In h = ½gt², how does g relate to this gradient?`
      : tightFit ? `A to B: ${rise} m ÷ ${run} s²`
        : `Rise ${rise} m ÷ run ${run} s². Use the squares on the fitted line, not the round readings.`;
    content = <View key="fit-station" style={[styles.rig, station]}>
      <View style={styles.fitHeading}>
        <View style={styles.headingText}><Prompt compact={tightFit}>{step}</Prompt></View>
        <BenchButton label={tightFit ? 'Readings' : 'Show recorded readings'} name="Show recorded readings"
          onPress={() => { feedback.pick(); setReadingsOpen(true); }} />
      </View>
      <DropPlot readings={readings} line={line} showArm={!result} />
      {result ? <View accessibilityLiveRegion="polite" style={styles.rig}>
        <Body style={styles.copy}>{keepUnitsIn(tightFit ? `Double the ${slope} m/s² slope.` : `Slope ≈ ${slope} m/s². Since h = ½gt², double the slope.`)}</Body>
        <Text style={[styles.result, { color: p.ink }]}>{keepUnitsIn(`g ≈ ${line.estimate.toFixed(2)} m/s²`)}</Text>
      </View> : <>
        <Body style={[styles.copy, { color: clue ? p.badText : p.ink }]} accessibilityLiveRegion="polite">
          {keepUnitsIn(clue || cue)}
        </Body>
        <TextInput value={entry} onChangeText={value => { setEntry(value); setHint(''); }}
          accessibilityLabel={gradientResult ? 'Numerical estimate of g' : 'Numerical gradient'} placeholder={gradientResult ? 'Enter your estimate' : 'Enter the gradient'} placeholderTextColor={p.faint}
          keyboardType="decimal-pad" autoCorrect={false} autoCapitalize="none" maxLength={14}
          style={[styles.input, { color: p.ink, borderColor: p.lineStrong }]} />
        <View style={styles.options}>
          {(['m/s', 'm/s²'] as const).map(value => <BenchButton key={value} label={value} selected={unit === value}
            onPress={() => { feedback.pick(); setUnit(value); setHint(''); }} />)}
          {attempted && <BenchButton label={tightFit ? 'Worked' : gradientResult ? 'Show worked estimate' : 'Show gradient'}
            name={gradientResult ? 'Show worked estimate' : 'Show gradient'}
            onPress={() => gradientResult ? finish('revealed') : acceptGradient('revealed')} />}
        </View>
      </>}
    </View>;
  }
  // The graph, input and checked action share one reading group at large text
  // sizes. Opening the optional table never advances or edits the draft.
  const footer = !line ? null : result ? <MainButton label="Continue" resultStatus={result === 'checked' ? 'correct' : 'shown'} onPress={onNext} />
    : <MainButton label={gradientResult ? 'Check estimate' : 'Check gradient'} resultStatus={hint ? Number.isFinite(parseEntry(entry)) ? 'incorrect' : 'invalid' : undefined}
      disabled={!entry.trim() || !unit} onPress={check} />;
  return <Frame settleOnOpen scrollToTop={phase} footer={footer}>{content}</Frame>;
}

function BenchButton({ label, name, onPress, selected = false, disabled = false, tile = false }: {
  label: string; name?: string; onPress: () => void; selected?: boolean; disabled?: boolean; tile?: boolean;
}) {
  const { palette: p } = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={name} accessibilityState={{ selected, disabled }}
    disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.benchButton, tile && styles.heightTile, {
      borderColor: selected ? p.ink : p.lineStrong, backgroundColor: selected ? p.ink : p.page,
      opacity: disabled ? 0.48 : pressed ? 0.75 : 1,
    }]}>
    <Text style={[styles.benchLabel, { color: selected ? p.page : p.ink }]}>{label}</Text>
  </Pressable>;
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
  return <View style={[styles.apparatus, { backgroundColor: p.paper }]} accessible accessibilityRole="image" accessibilityLiveRegion="polite" accessibilityLabel={alt}>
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
      <SvgText x={168} y={38} fill={p.muted} fontFamily={font.bodySemi} fontSize={17}>Height</SvgText>
      <SvgText x={168} y={63} fill={p.ink} fontFamily={font.bodyBold} fontSize={23}>{height.toFixed(2)} m</SvgText>
      <SvgText x={168} y={92} fill={p.muted} fontFamily={font.bodySemi} fontSize={17}>Timer</SvgText>
      <SvgText x={168} y={120} fill={p.ink} fontFamily={font.bodyBold} fontSize={24}>
        {running ? 'Timing…' : reading ? reading.time.toFixed(3) + ' s' : '0.000 s'}
      </SvgText>

    </Svg>
  </View>;
}

function ReadingsTable({ readings, showSquared = false }: { readings: readonly Reading[]; showSquared?: boolean }) {
  const { palette: p } = useTheme();
  return <View style={[styles.table, { borderColor: p.lineStrong }]}>
    <View style={[styles.row, { backgroundColor: p.paper }]}>
      {['Height (m)', 'Time (s)', ...(showSquared ? ['Time² (s²)'] : [])].map(heading => <Text key={heading} style={[styles.cell, styles.head, { color: p.ink }]}>{heading}</Text>)}
    </View>
    {readings.map(row => <View key={row.height} style={[styles.row, { borderTopWidth: 1, borderColor: p.paperLine }]}
      accessible accessibilityLabel={`${row.height} metres; ${row.time.toFixed(3)} seconds` + (showSquared ? `; squared time ${row.timeSquared.toFixed(4)} seconds squared` : '')}>
      {[row.height.toFixed(2), row.time.toFixed(3), ...(showSquared ? [row.timeSquared.toFixed(4)] : [])].map((value, i) =>
        <Text key={i} style={[styles.cell, { color: p.ink }]}>{value}</Text>)}
    </View>)}
  </View>;
}

const axisLeft = 44;
const axisRight = 306;
const axisTop = 29;
const axisBottom = 144;
const x = (n: number) => axisLeft + n / 0.4 * (axisRight - axisLeft);
const y = (n: number) => axisBottom - n / 2 * (axisBottom - axisTop);

function DropPlot({ readings, line, showArm }: { readings: readonly Reading[]; line: DropLine; showArm: boolean }) {
  const { dark, palette: p } = useTheme();
  const { blue } = dark ? motionTrace.dark : motionTrace.light;
  const data = dark ? '#FFA877' : '#A63F1C';
  const [a, b] = line.readings;
  return <View style={[styles.graph, { backgroundColor: p.paper }]} accessible accessibilityRole="image"
    accessibilityLabel={'Drop height in metres against time squared in seconds squared. ' + readings.length +
      ` round dots are measured readings. Squares A (${a.timeSquared.toFixed(2)} seconds squared, ${a.height.toFixed(2)} metres) and B (${b.timeSquared.toFixed(2)} seconds squared, ${b.height.toFixed(2)} metres) are on the fitted line.`}>
    <Svg width="100%" height="100%" viewBox="0 0 340 192" aria-hidden>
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
      <SvgText x={x(0.4)} y={187} fill={p.ink} textAnchor="end" fontFamily={font.bodySemi} fontSize={18}>Time squared (s²)</SvgText>
      <Line x1={x(a.timeSquared)} y1={y(a.height)} x2={x(0.4)} y2={y(0.4 * line.gradient)}
        stroke={blue.edge} strokeWidth={2.4} />
      {readings.map(row => <Circle key={row.height} cx={x(row.timeSquared)} cy={y(row.height)} r={4.5}
        fill={data} stroke={p.paper} strokeWidth={1.1} />)}
      {showArm && <Path d={`M${x(a.timeSquared)} ${y(a.height)}H${x(b.timeSquared)}V${y(b.height)}`}
        fill="none" stroke={p.muted} strokeWidth={1.6} strokeDasharray="4 4" />}
      {[a, b].map((row, i) => <G key={row.timeSquared}>
        <Rect x={x(row.timeSquared) - 8} y={y(row.height) - 8} width={16} height={16} rx={2} fill="none" stroke={blue.edge} strokeWidth={2} />
        <SvgText x={x(row.timeSquared) + (i === 0 ? 14 : -14)} y={y(row.height) - 11} textAnchor={i === 0 ? 'start' : 'end'}
          fill={p.ink} fontFamily={font.bodyBold} fontSize={18}>{i === 0 ? 'A' : 'B'}</SvgText>
      </G>)}
    </Svg>
  </View>;
}

const styles = StyleSheet.create({
  stack: { gap: 12 },
  rig: { gap: 8 },
  measureHeading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 8 },
  heights: { fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 23 },
  copy: { fontSize: 17, lineHeight: 24 },
  detail: { fontSize: 16, lineHeight: 23 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  apparatus: { width: '100%', aspectRatio: 340 / 177, borderRadius: radius.m, overflow: 'hidden' },
  graph: { width: '100%', aspectRatio: 340 / 192, borderRadius: radius.m, overflow: 'hidden' },
  table: { borderWidth: 1, borderRadius: radius.m, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 5, paddingVertical: 8, gap: 5 },
  cell: { flex: 1, textAlign: 'center', fontFamily: font.body, fontVariant: ['tabular-nums'], fontSize: 16, lineHeight: 22 },
  head: { fontFamily: font.bodySemi },
  input: { borderWidth: 1, borderRadius: radius.s, minHeight: 48, paddingHorizontal: 13, paddingVertical: Platform.OS === 'ios' ? 8 : 5, fontFamily: font.bodyMedium, fontSize: 19 },
  fitHeading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headingText: { flex: 1, minWidth: 0 },
  sample: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between', padding: 10, borderRadius: radius.s },
  sampleText: { fontFamily: font.bodySemi, fontSize: 16, lineHeight: 22 },
  benchButton: { minHeight: 44, justifyContent: 'center', alignItems: 'center', borderRadius: 12, borderWidth: 1, paddingHorizontal: 8 },
  heightTile: { width: '31%', paddingHorizontal: 3 },
  benchLabel: { fontFamily: font.bodyMedium, fontSize: 15 },
  result: { fontFamily: font.displaySemi, fontSize: 28, lineHeight: 35 },
});
