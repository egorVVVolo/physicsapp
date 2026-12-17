import { TrialRevision } from './TrialRevision';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useDerivedValue, useSharedValue } from 'react-native-reanimated';
import { useActiveTiming } from './active-timing';
import type { LabScreen } from '@/content/types';
import { checkPlotPoint, positionAt, positionInterval, risingTrace, stoppingTrace, type PositionSample } from '@/physics/position-time';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { useReducedMotionPref } from '@/ui/motion';
import { MainButton } from '@/ui/parts';
import { Frame } from '../Frame';
import { Body, Prompt, Title } from '../text';
import { useLessonType } from '../reading';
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
  const compact = useWindowDimensions().height <= 620;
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
      if (forecast) setHint(!match.time ? `Choose the ${finishReading.time} s column.` : 'Repeat the first rise.');
      else if (match.position) setHint('Right height. Check the clock.');
      else if (match.time) setHint('Right time. Check the pointer.');
      else setHint('Check clock and pointer.');
      return;
    }

    setPoint(null);
    setHint('');
    if (forecast) {
      setStage('complete');
      play(middleReading.time, finishReading.time, () => feedback.right());
    } else {
      feedback.right();
      setStage('forecast');
    }
  }

  const message = hint || (playing ? tracing ? 'Watch the line grow.' : 'Follow the pointer.'
    : stage === 'intro' ? screen.body
    : stage === 'example' ? `At ${startReading.time} s, the dot sits at ${startReading.position} m.`
    : stage === 'snapshot' ? 'Tap where time and position meet.'
    : stage === 'forecast' ? `Same velocity. Plot ${finishReading.time} s.`
    : 'Straight line: steady velocity.');
  const button = playing ? 'Moving…' : stage === 'intro' ? 'Record the start' : stage === 'example' ? 'Watch the carrier'
    : stage === 'complete' ? screen.action : 'Check point';

  return <Frame center settleOnOpen footer={<MainButton label={button} resultStatus={hint ? 'incorrect' : stage === 'complete' && !playing ? 'correct' : undefined}
    disabled={playing || (selecting && (!point || Boolean(hint)))} onPress={advance} />}>
    <Instrument
      title={stage === 'intro' ? screen.title : undefined}
      rail={<PositionRail compact={compact && stage !== 'intro'} position={position} restingAt={playing ? null : reading.position} snapshotTime={playing ? null : reading.time} />}
      message={message} outcome={hint ? 'retry' : stage === 'complete' && !playing ? 'right' : undefined}
      plot={stage !== 'intro' && <PositionPlot trace={risingTrace} visibleCount={plotted} linkSamples example={stage === 'example' ? startReading : undefined}
        clock={tracing ? time : undefined} liveFrom={tracing ? middleReading : undefined}
        targets={selecting && !playing ? { points: plotPoints, selected: point, missed: Boolean(hint), onPick: choose } : undefined} />} />
  </Frame>;
}

const slopeInterval = 1;
const slopeEnd = risingTrace[slopeInterval + 1];
const slopeStart = risingTrace[slopeInterval];
const slope = positionInterval(slopeStart, slopeEnd);

function ReadSlope({ screen, onNext }: Props) {
  const [pick, setPick] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [testing, setTesting] = useState(false);
  const right = checked && pick === slope.displacement;
  if (testing) return <TrialRevision kind="slope" onNext={onNext} nextLabel={screen.action} />;

  function advance() {
    if (right) return setTesting(true);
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

  const message = !checked ? screen.body : right ? 'Slope gives average velocity.'
    : pick === slopeEnd.position
      ? `${slopeEnd.position} m is the end. Subtract the start.`
      : `${slope.elapsed} s is time. Read the rise from ${slopeStart.position} m to ${slopeEnd.position} m.`;

  return <Frame center settleOnOpen
    footer={<MainButton label={right ? 'Try a slower run' : checked ? 'Try again' : 'Check'} resultStatus={checked ? right ? 'correct' : 'incorrect' : undefined} disabled={pick === null} onPress={advance} />}>
    <Instrument title={!checked ? screen.title : undefined} message={message}
      outcome={!checked ? undefined : right ? 'right' : 'retry'}
      plot={<PositionPlot trace={risingTrace} intervalIndex={slopeInterval} triangle={right}
        misread={checked && !right ? (pick === slopeEnd.position ? 'height' : 'time') : undefined} />}>
      {right ? <SlopeResult /> : <View style={styles.values}>
        {[slope.elapsed, slope.displacement, slopeEnd.position].map(value =>
          <ReadingChoice key={value} label={value + ' m'} selected={pick === value} disabled={checked}
            onPress={() => { feedback.pick(); setPick(value); }} />)}
      </View>}
    </Instrument>
  </Frame>;
}

function SlopeResult() {
  const { palette: p } = useTheme();
  return <View accessibilityLiveRegion="polite" accessible
    accessibilityLabel={`Velocity equals ${slope.displacement} metres divided by ${slope.elapsed} seconds, or positive ${slope.velocity} metres per second.`}
    style={styles.formula}>
    <View style={styles.fraction}>
      <Text style={[styles.math, styles.rise, { color: p.ink, borderColor: p.ink }]}>{'+' + slope.displacement + ' m'}</Text>
      <Text style={[styles.math, { color: p.ink }]}>{slope.elapsed + ' s'}</Text>
    </View>
    <Text style={[styles.math, { color: p.ink }]}>{'= +' + slope.velocity + ' m/s'}</Text>
  </View>;
}

const stopIndex = stoppingTrace.findIndex((point, index) => point.position === stoppingTrace[index + 1]?.position);
const reverseIndex = stopIndex + 1;
type Direction = 'lower' | 'higher';

function ReadStop({ screen, onNext }: Props) {
  const compact = useWindowDimensions().height <= 620;
  const [selectingDirection, setSelectingDirection] = useState(false);
  const [interval, setIntervalIndex] = useState<number>();
  const [direction, setDirection] = useState<Direction>();
  const [checked, setChecked] = useState(false);
  const [restingAt, setRestingAt] = useState(stoppingTrace[0].position);
  const { time, position, playing, play, reset } = useRailPlayback(stoppingTrace);
  const active = selectingDirection ? reverseIndex : interval;
  const right = selectingDirection ? direction === 'lower' : active === stopIndex;
  const ready = selectingDirection ? direction !== undefined : interval !== undefined;

  function advance() {
    if (!ready || active === undefined || playing) return;
    if (!checked) {
      const start = stoppingTrace[active];
      const end = stoppingTrace[active + 1];
      play(start.time, end.time, () => {
        setRestingAt(end.position);
        setChecked(true);
        if (right) feedback.right();
        else feedback.wrong();
      });
    } else if (right && selectingDirection) onNext();
    else {
      if (right) setSelectingDirection(true);
      else if (!selectingDirection) {
        reset();
        setRestingAt(stoppingTrace[0].position);
      }
      setChecked(false);
      setIntervalIndex(undefined);
      setDirection(undefined);
    }
  }

  const prompt = selectingDirection ? 'After the stop, does position rise or fall?' : screen.body;
  const button = playing ? 'Replaying…' : !checked ? 'Check' : !right ? 'Try again' : selectingDirection ? screen.action : 'After the stop';
  let message = prompt;
  if (playing) message = 'Follow the ring and pointer.';
  if (checked && active !== undefined) {
    const start = stoppingTrace[active];
    const end = stoppingTrace[active + 1];
    if (selectingDirection) message = right
      ? 'Falling line: negative velocity.'
      : `${start.position} m to ${end.position} m. Which way?`;
    else message = right
      ? `Flat at ${start.position} m. No motion.`
      : `${start.position} m to ${end.position} m. Find a flat line.`;
  }

  function select(index: number) {
    feedback.pick();
    setIntervalIndex(index);
  }

  return <Frame center settleOnOpen footer={<MainButton label={button} resultStatus={checked && !playing ? right ? 'correct' : 'incorrect' : undefined}
    disabled={!ready || playing} onPress={advance} />}>
    <Instrument message={message} outcome={!checked ? undefined : right ? 'right' : 'retry'}
      rail={(!selectingDirection || playing || checked) && <PositionRail compact={compact} position={position} restingAt={playing ? null : restingAt}
        snapshotTime={playing ? null : checked && active !== undefined ? stoppingTrace[active + 1].time : undefined} />}
      plot={<PositionPlot trace={stoppingTrace} intervalIndex={active}
        onInterval={selectingDirection || checked || playing ? undefined : select} clock={checked || playing ? time : undefined} />}>
      {selectingDirection && !checked && !playing && <View style={styles.values}>
        <ReadingChoice label="Rises" selected={direction === 'higher'} onPress={() => { feedback.pick(); setDirection('higher'); }} />
        <ReadingChoice label="Falls" selected={direction === 'lower'} onPress={() => { feedback.pick(); setDirection('lower'); }} />
      </View>}
    </Instrument>
  </Frame>;
}

function useRailPlayback(trace: readonly PositionSample[]) {
  const reduced = useReducedMotionPref();
  const time = useSharedValue(trace[0].time);
  const position = useDerivedValue(() => positionAt(trace, time.get()));
  const [playing, setPlaying] = useState(false);
  const timing = useActiveTiming(time);
  function play(from: number, to: number, finish?: () => void) {
    if (reduced) {
      setPlaying(false);
      timing.jump(to);
      finish?.();
      return;
    }
    setPlaying(true);
    timing.play(from, to, 920, () => {
      setPlaying(false);
      finish?.();
    });
  }

  return { time, position, playing, play, reset: () => timing.jump(trace[0].time) };
}

function ReadingChoice({ label, selected, disabled, onPress }: {
  label: string; selected: boolean; disabled?: boolean; onPress: () => void;
}) {
  const { palette: p } = useTheme();
  return <Pressable accessibilityRole="button" accessibilityState={{ selected, disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.choice, { borderColor: selected ? p.ink : p.lineStrong,
      backgroundColor: selected ? p.ink : p.page, opacity: pressed ? 0.75 : 1 }]}>
    <Text style={[styles.choiceLabel, { color: selected ? p.page : p.ink }]}>{label}</Text>
  </Pressable>;
}

// Keep the measurement, question and action in one Frame block. On a
// laptop the plot sits alongside the readings, not below the viewport.
function Instrument({ title, rail, message, outcome, plot, children }: {
  title?: string; rail?: ReactNode; message: string; outcome?: 'right' | 'retry'; plot?: ReactNode; children?: ReactNode;
}) {
  const { palette: p } = useTheme();
  const { height } = useWindowDimensions();
  const desk = useLessonType();
  const beside = Boolean(desk && plot);
  const color = outcome === 'retry' ? p.badText : outcome === 'right' ? p.okText : p.ink;
  // Reserve two lines at enlarged type above the 360 × (128 + 270)
  // instrument. Keep at least a 288-wide plot for the 44-point dot targets.
  const maxWidth = !plot || beside ? undefined : Math.max(288, Math.floor((height - 240) * 360 / 398));
  return <View style={[styles.task, !beside && !!rail && !!plot && height <= 620 && styles.compactStack, beside && styles.beside, { maxWidth }]}>
    <View style={[styles.reading, beside && styles.aside]}>
      {title && (plot && !beside && height <= 680 ? <Prompt>{title}</Prompt> : <Title>{title}</Title>)}
      {rail}
      <Body style={[styles.cue, desk?.body, rail && plot ? styles.pairedCue : undefined, { color }]} accessibilityRole={outcome ? undefined : 'header'}
        accessibilityLiveRegion="polite">{message}</Body>
      {beside && children}
    </View>
    {plot && <View style={beside ? styles.plotSide : undefined}>{plot}</View>}
    {!beside && children}
  </View>;
}

const styles = StyleSheet.create({
  pairedCue: { minHeight: 48 },
  choice: { minHeight: 48, minWidth: 74, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center', borderRadius: 12, borderWidth: 1 },
  choiceLabel: { fontFamily: font.bodySemi, fontSize: 19, lineHeight: 25 },
  task: { width: '100%', alignSelf: 'center', gap: 8 },
  compactStack: { gap: 5 },
  beside: { flexDirection: 'row', alignItems: 'center', gap: 20 },
  reading: { gap: 8 },
  aside: { width: '44%', gap: 16 },
  plotSide: { flex: 1 },
  cue: { fontFamily: font.bodySemi, fontSize: 18, lineHeight: 24 },
  values: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10 },
  formula: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 12 },
  fraction: { alignItems: 'stretch' },
  math: { fontFamily: font.displaySemi, fontSize: 27, lineHeight: 35, textAlign: 'center' },
  rise: { borderBottomWidth: 1.8, paddingHorizontal: 10 },
});
