import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { cancelAnimation, Easing, useDerivedValue, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import type { LabScreen } from '@/content/types';
import { checkPlotPoint, positionAt, positionInterval, risingTrace, stoppingTrace, type PositionSample } from '@/physics/position-time';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { Rise, useReducedMotionPref } from '@/ui/motion';
import { MainButton } from '@/ui/parts';
import { Frame } from '../Frame';
import { Body, Title } from '../text';
import { ToolButton } from './Controls';
import { PositionPlot } from './PositionPlot';
import { PositionRail } from './PositionRail';

type Props = { screen: LabScreen; onNext: () => void };

export function PositionLesson(props: Props) {
  if (props.screen.id === 'plot-positions') return <PlotPositions {...props} />;
  if (props.screen.id === 'read-slope') return <ReadSlope {...props} />;
  return <ReadStop {...props} />;
}

const [startReading, middleReading, finishReading] = risingTrace;
const plotPoints = risingTrace.flatMap(({ time }) => risingTrace.map(({ position }) => ({ time, position })));
type PlotStage = 'intro' | 'example' | 'snapshot' | 'forecast' | 'complete';

function PlotPositions({ screen, onNext }: Props) {
  const { palette: p } = useTheme();
  const [stage, setStage] = useState<PlotStage>('intro');
  const [point, setPoint] = useState<PositionSample | null>(null);
  const [hint, setHint] = useState('');
  const { time, position, playing, play } = useRailPlayback(risingTrace);
  const selecting = stage === 'snapshot' || stage === 'forecast';
  const tracing = stage === 'complete' && playing;
  const reading = stage === 'complete' ? finishReading : selecting ? middleReading : startReading;
  const plotted = stage === 'complete' && !playing ? 3 : stage === 'forecast' || stage === 'complete' ? 2 : 1;

  function choose(candidate: PositionSample) {
    setPoint(candidate);
    setHint('');
    feedback.pick();
  }

  function advance() {
    if (playing) return;
    if (stage === 'intro') return setStage('example');
    if (stage === 'example') {
      setStage('snapshot');
      play(startReading.time, middleReading.time);
      return;
    }
    if (stage === 'complete') return onNext();
    if (!point) return;

    const forecast = stage === 'forecast';
    const match = checkPlotPoint(forecast ? finishReading : middleReading, point);
    if (!match.time || !match.position) {
      feedback.wrong();
      if (forecast) setHint(!match.time ? `Choose the ${finishReading.time} s column.` : 'Another 2 s, same distance. Compare your two dots.');
      else if (match.position) setHint('The height is right. Use the snapshot clock to choose the column.');
      else if (match.time) setHint('The time is right. Use the marker on the rail to choose the height.');
      else setHint('Read the time on the clock and the position on the ruler.');
      return;
    }

    feedback.right();
    setPoint(null);
    setHint('');
    if (forecast) {
      setStage('complete');
      play(middleReading.time, finishReading.time);
    } else setStage('forecast');
  }

  const message = hint || (playing ? 'Watch the carrier reach the next snapshot.'
    : stage === 'intro' ? screen.body
    : stage === 'example' ? `It starts at ${startReading.position} m. This dot records its position at ${startReading.time} s.`
    : stage === 'snapshot' ? 'Plot the snapshot using the clock and the ruler.'
    : stage === 'forecast' ? `Same pace, same direction. Plot its position at ${finishReading.time} s.`
    : 'The three points lie on a straight line.');
  const button = playing ? 'Moving…' : stage === 'intro' ? 'Record the start' : stage === 'example' ? 'Watch the next snapshot'
    : stage === 'complete' ? screen.action : 'Check point';

  return <Frame footer={<MainButton label={button} disabled={playing || (selecting && (!point || Boolean(hint)))} onPress={advance} />}>
    <View style={styles.workspace}>
      <Title>{screen.title}</Title>
      <PositionRail position={position} restingAt={playing ? null : reading.position} snapshotTime={playing ? null : reading.time} />
      <Body style={[styles.copy, styles.plotInstruction, { color: p.ink }]} accessibilityLiveRegion="polite">{message}</Body>
      {stage !== 'intro' && <Rise>
        <PositionPlot trace={risingTrace} visibleCount={plotted} linkSamples example={stage === 'example' ? startReading : undefined}
          clock={tracing ? time : undefined} liveFrom={tracing ? middleReading : undefined}
          targets={selecting && !playing ? { points: plotPoints, selected: point, missed: Boolean(hint), onPick: choose } : undefined} />
      </Rise>}
    </View>
  </Frame>;
}

const slopeInterval = 1;
const slopeEnd = risingTrace[slopeInterval + 1];
const slopeStart = risingTrace[slopeInterval];
const slope = positionInterval(slopeStart, slopeEnd);

function ReadSlope({ screen, onNext }: Props) {
  const [pick, setPick] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const right = checked && pick === slope.displacement;

  function advance() {
    if (right) return onNext();
    if (checked) {
      setChecked(false);
      setPick(null);
      return;
    }
    if (pick === null) return;
    setChecked(true);
    if (pick === slope.displacement) feedback.right();
    else feedback.wrong();
  }

  return <Frame follow={checked ? 1 : undefined}
    footer={<MainButton label={right ? screen.action : checked ? 'Try again' : 'Check'} disabled={pick === null} onPress={advance} />}>
    <Heading title={screen.title} body={right ? 'The slope tells you its velocity.' : screen.body} />
    <PositionPlot trace={risingTrace} intervalIndex={slopeInterval} triangle={right} />
    {right ? <SlopeResult /> : <View style={styles.values}>
      {[slope.elapsed, slope.displacement, slopeEnd.position].map(value =>
        <ToolButton key={value} label={value + ' m'} selected={pick === value} disabled={checked}
          onPress={() => { feedback.pick(); setPick(value); }} />)}
    </View>}
    {checked && !right && <Message>
      {`It starts this interval at ${slopeStart.position} m and ends at ${slopeEnd.position} m. Find the change in position.`}
    </Message>}
  </Frame>;
}

function SlopeResult() {
  const { palette: p } = useTheme();
  return <View style={styles.slopeResult} accessibilityLiveRegion="polite">
    <View accessible accessibilityLabel={`Velocity equals ${slope.displacement} metres divided by ${slope.elapsed} seconds, or positive ${slope.velocity} metres per second.`}
      style={styles.formula}>
      <View style={styles.fraction}>
        <Text style={[styles.math, styles.rise, { color: p.ink, borderColor: p.ink }]}>{'+' + slope.displacement + ' m'}</Text>
        <Text style={[styles.math, { color: p.ink }]}>{slope.elapsed + ' s'}</Text>
      </View>
      <Text style={[styles.math, { color: p.ink }]}>{'= +' + slope.velocity + ' m/s'}</Text>
    </View>
    <Message>The slope is constant, so the velocity stays the same.</Message>
  </View>;
}

const stopIndex = stoppingTrace.findIndex((point, index) => point.position === stoppingTrace[index + 1]?.position);
const reverseIndex = stopIndex + 1;
type Direction = 'lower' | 'higher';

function ReadStop({ screen, onNext }: Props) {
  const [selectingDirection, setSelectingDirection] = useState(false);
  const [interval, setIntervalIndex] = useState<number>();
  const [direction, setDirection] = useState<Direction>();
  const [checked, setChecked] = useState(false);
  const [restingAt, setRestingAt] = useState(stoppingTrace[0].position);
  const { time, position, playing, play } = useRailPlayback(stoppingTrace);
  const active = selectingDirection ? reverseIndex : interval;
  const right = selectingDirection ? direction === 'lower' : active === stopIndex;
  const ready = selectingDirection ? direction !== undefined : interval !== undefined;

  function advance() {
    if (!ready || active === undefined || playing) return;
    if (!checked) {
      const start = stoppingTrace[active];
      const end = stoppingTrace[active + 1];
      play(start.time, end.time);
      setRestingAt(end.position);
      setChecked(true);
      if (right) feedback.right();
      else feedback.wrong();
    } else if (right && selectingDirection) onNext();
    else {
      if (right) setSelectingDirection(true);
      setChecked(false);
      setIntervalIndex(undefined);
      setDirection(undefined);
    }
  }

  const prompt = selectingDirection ? 'How does its position change after the stop?' : screen.body;
  const title = selectingDirection ? 'Read the direction' : screen.title;
  const button = !checked ? 'Check' : !right ? 'Try again' : selectingDirection ? screen.action : 'After the stop';
  let explanation = '';
  if (checked && active !== undefined) {
    const start = stoppingTrace[active];
    const end = stoppingTrace[active + 1];
    if (selectingDirection) explanation = right
      ? 'Position falls from 6 m to 2 m. The downward slope means negative velocity.'
      : 'Watch the marker move from 6 m to 2 m. Are those positions getting higher or lower?';
    else explanation = right
      ? 'The time changes and the position stays at 6 m. The carrier is at rest.'
      : `The position changes from ${start.position} m to ${end.position} m. Look for a flat stretch.`;
  }

  function select(index: number) {
    feedback.pick();
    setIntervalIndex(index);
  }

  return <Frame follow={checked ? 1 : undefined} footer={<MainButton label={button} disabled={!ready || playing} onPress={advance} />}>
    <Heading title={title} body={prompt} />
    <View style={styles.workspace}>
      <PositionRail position={position} restingAt={playing ? null : restingAt} />
      <PositionPlot trace={stoppingTrace} intervalIndex={active}
        onInterval={selectingDirection || checked ? undefined : select} clock={checked ? time : undefined} />
    </View>
    {selectingDirection ? <View style={styles.values}>
      <ToolButton label="Position rises" selected={direction === 'higher'} disabled={checked} onPress={() => { feedback.pick(); setDirection('higher'); }} />
      <ToolButton label="Position falls" selected={direction === 'lower'} disabled={checked} onPress={() => { feedback.pick(); setDirection('lower'); }} />
    </View> : null}
    {explanation ? <Message>{explanation}</Message> : null}
  </Frame>;
}

function useRailPlayback(trace: readonly PositionSample[]) {
  const reduced = useReducedMotionPref();
  const time = useSharedValue(trace[0].time);
  const position = useDerivedValue(() => positionAt(trace, time.get()));
  const [playing, setPlaying] = useState(false);
  const token = useRef(0);

  useEffect(() => () => {
    token.current++;
    cancelAnimation(time);
  }, [time]);

  function settle(request: number) {
    if (request === token.current) setPlaying(false);
  }

  function play(from: number, to: number) {
    const request = ++token.current;
    cancelAnimation(time);
    if (reduced) {
      setPlaying(false);
      time.set(to);
      return;
    }
    setPlaying(true);
    time.set(from);
    time.set(withTiming(to, { duration: 920, easing: Easing.linear }, done => {
      if (done) scheduleOnRN(settle, request);
    }));
  }

  return { time, position, playing, play };
}

function Heading({ title, body }: { title: string; body: string }) {
  const { palette: p } = useTheme();
  return <View style={styles.heading}>
    <Title>{title}</Title>
    <Body style={[styles.copy, { color: p.muted }]} accessibilityLiveRegion="polite">{body}</Body>
  </View>;
}

function Message({ children }: { children: string }) {
  const { palette: p } = useTheme();
  return <Body style={[styles.note, { color: p.ink, backgroundColor: p.paper }]} accessibilityLiveRegion="polite">{children}</Body>;
}

const styles = StyleSheet.create({
  heading: { gap: 5 },
  workspace: { gap: 12 },
  copy: { fontSize: 17, lineHeight: 24 },
  plotInstruction: { minHeight: 48 },
  values: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10 },
  slopeResult: { gap: 13 },
  formula: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 12 },
  fraction: { alignItems: 'stretch' },
  math: { fontFamily: font.displaySemi, fontSize: 27, lineHeight: 35, textAlign: 'center' },
  rise: { borderBottomWidth: 1.8, paddingHorizontal: 10 },
  note: { borderRadius: radius.m, paddingVertical: 11, paddingHorizontal: 14, fontSize: 17, lineHeight: 23 },
});
