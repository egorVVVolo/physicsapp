import { useContext, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedProps, useDerivedValue, useSharedValue, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, ClipPath, Defs, G as SvgGroup, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import type { LabScreen } from '@/content/types';
import { keepUnits } from '@/content/units';
import { angleExperiment, complementaryFlights, extraDropEvidence, sampleComplementary, type LandingDepth } from '@/physics/projectile-lesson';
import { PlayerActive, SheetVisible } from '@/figures/anim';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { useReducedMotionPref } from '@/ui/motion';
import { VerdictButton } from '@/ui/parts';
import { Frame } from '../Frame';
import { fraction, root, variable } from '../math';
import { MathDisplay } from '../MathDisplay';
import { Body, Prompt, Title } from '../text';
import { ToolButton } from './Controls';
import { useActiveTiming } from './active-timing';
import {
  anglePlot, angleReplayFrame, angleStageTime, plotAngleClock, plotAngleX as x, plotAngleY as y,
  replayMsPerSecond, type AngleStage,
} from './angle-replay';

type Pick = '30' | 'same' | '60';
type ReplayMode = 'launch' | 'first' | 'playing' | 'paused' | 'finished';
const choices: [Pick, string][] = [['30', '30°'], ['same', 'Same range'], ['60', '60°']];
const fmt = (n: number) => n.toFixed(2);

const ux = variable('u', 'x');
const uy = variable('u', 'y');
const t = variable('t');
const g = variable('g');
const h = variable('h');

export function LaunchAngleLab({ screen, onNext }: { screen: LabScreen; onNext: () => void }) {
  const { palette: p } = useTheme();
  const ledge = screen.id === 'ledge';
  // This counterfactual is only available after the learner saw both landings.
  // Never score the original prediction against the substituted surface.
  const [levelPreview, setLevelPreview] = useState(false);
  const depth = ledge && !levelPreview ? 4 : 0;
  const [picked, setPicked] = useState<Pick>();
  const [phase, setPhase] = useState<AngleStage>(0);
  const [replaying, setReplaying] = useState(false);
  const [hasSeenBoth, setHasSeenBoth] = useState(false);
  const [explained, setExplained] = useState(false);
  const [calculation, setCalculation] = useState(false);
  const { shallow, steep } = complementaryFlights(depth);
  const time = angleStageTime(depth, phase);
  const sample = sampleComplementary(time, depth);
  function show(next: AngleStage) {
    setReplaying(false);
    setPhase(next);
    if (next === 2) setHasSeenBoth(true);
    feedback.pick();
  }

  function readExplanation() {
    setReplaying(false);
    setLevelPreview(false);
    setPhase(2);
    setExplained(true);
  }

  if (replaying) return <FlightReplay depth={depth} onBothLanded={() => show(2)} onExplanation={readExplanation} />;

  const correct = picked === (ledge ? '30' : 'same');
  const footer = hasSeenBoth
    ? explained
      ? calculation ? { label: 'Hide calculation', onPress: () => setCalculation(false) } : { label: 'Continue', onPress: onNext }
      : { label: 'Why?', onPress: readExplanation }
    : phase === 1
      ? { label: 'Next landing', onPress: () => show(2) }
      : { label: 'First landing', onPress: () => show(1), disabled: picked === undefined };

  // The prediction and both observations are individual reading blocks.
  // Never page the choice away from the arrows or the clock away from the arcs.
  if (!hasSeenBoth) return <Frame settleOnOpen scrollToTop={phase}
    footer={<VerdictButton key={footer.label} {...footer} />}>
    {phase === 0 ? <View key="prediction" style={styles.block}>
      <Prompt compact>Which lands farther?</Prompt>
      <Body style={styles.question}>{keepUnits(`${screen.title} · ${angleExperiment.speed} m/s each. Ignore drag.`)}</Body>
      <FlightDiagram depth={depth} phase={phase} time={time} />
      <View style={styles.pickRow}>
        {choices.map(([choice, label]) => {
          const selected = picked === choice;
          return <Pressable key={choice} accessibilityRole="button" accessibilityLabel={label}
            accessibilityState={{ selected }} aria-pressed={selected}
            onPress={() => { feedback.pick(); setPicked(choice); }}
            style={({ pressed }) => [styles.pick, choice === 'same' && styles.pickSame, {
              borderColor: selected ? p.select : p.lineStrong,
              backgroundColor: selected || pressed ? p.selectBg : p.page,
            }]}>
            <Text style={[styles.pickLabel, { color: selected ? p.forceText : p.ink }]}>{label}</Text>
          </Pressable>;
        })}
      </View>
    </View> : <View key="first" style={styles.block}>
      <Prompt compact>{keepUnits(`First landing at ${fmt(time)} s`)}</Prompt>
      <FlightDiagram depth={depth} phase={phase} time={time} />
      <View accessibilityLiveRegion="polite">
        <Body style={styles.question}>{keepUnits(`30° lands at ${fmt(shallow.range)} m.`)}</Body>
        <Body style={styles.question}>{keepUnits(`60° is still in the air at ${fmt(sample.steep.x)} m.`)}</Body>
      </View>
    </View>}
  </Frame>;

  if (!explained) return <Frame settleOnOpen scrollToTop={2} nextPartStatus={!levelPreview && picked ? correct ? 'correct' : 'incorrect' : undefined}
    footer={<VerdictButton key={footer.label} {...footer}
      resultStatus={!levelPreview && picked ? correct ? 'correct' : 'incorrect' : undefined} />}>
    <View key="both" style={styles.block}>
      <Prompt compact>{levelPreview ? 'Level ground: same range' : depth === 0 ? 'Same range' : '30° goes farther'}</Prompt>
      <View style={[styles.landingSheet, { backgroundColor: p.paper, borderColor: p.line }]}>
        <FlightDiagram depth={depth} phase={phase} time={time} inset />
        <View style={[styles.landingReadings, { borderTopColor: p.line }]} accessibilityLiveRegion="polite">
          {[shallow, steep].map(flight => (
            <Text key={flight.angle} style={[styles.landingReading, { color: p.ink }]}>
              <Text style={[styles.strong, { color: flight === shallow ? p.forceText : p.ink }]}>{flight.angle}°</Text>
              {keepUnits(`  ${fmt(flight.range)} m · ${fmt(flight.landingTime)} s`)}
            </Text>
          ))}
        </View>
      </View>
      <View style={ledge ? styles.actionRail : styles.controls}>
        <View style={ledge ? styles.actionCell : undefined}>
          <ToolButton label="Replay the flight" onPress={() => { feedback.pick(); setReplaying(true); }} />
        </View>
        {ledge && <View style={styles.actionCell}>
          <ToolButton label={levelPreview ? '4 m ledge' : 'Level ground'}
            onPress={() => { feedback.pick(); setLevelPreview(!levelPreview); }} />
        </View>}
      </View>
    </View>
  </Frame>;

  return <Frame scrollToTop={calculation ? 4 : 3} footer={<VerdictButton key={footer.label} {...footer}
    resultStatus={picked ? correct ? 'correct' : 'incorrect' : undefined} />}>
    <Title>{calculation ? 'Calculate the range' : depth === 0 ? 'Why ranges match' : 'The extra 4 m'}</Title>
      {explained && !calculation && (depth === 0 ? <View style={styles.block}>
        <Body>The launches swap horizontal and vertical speeds. Their product stays the same, so the ranges match.</Body>
        <MathDisplay
          expression={[[ 'Range =', fraction(['2', ux, uy], [g]) ]]}
          spoken="Range equals twice the horizontal launch velocity times the vertical launch velocity, divided by g."/>
      </View> : <>
        <ExtraDropDiagram />
        <Body>Both pass launch height on the way down. The 30° ball is slower downwards and faster sideways, so it travels farther over the last 4 m.</Body>
      </>)}
      {calculation && (depth === 0 ? <>
        <Body>At launch height, vertical displacement is zero.</Body>
        <MathDisplay compact
          expression={[[ '0 =', t, '(', uy, '−', fraction([g, t], '2'), ')' ]]}
          spoken="Zero equals time multiplied by the bracket: vertical launch velocity minus g times time divided by two."/>
        <MathDisplay compact
          expression={[[ t, '= 0' ], [ 'or', t, '=', fraction(['2', uy], [g]) ]]}
          spoken="Time is zero at release, or twice the vertical launch velocity divided by g at landing."/>
        <Body>Multiply the landing time by the horizontal speed.</Body>
      </> : <>
        <Body>Set the vertical displacement to −h: the ground is h below launch.</Body>
        <MathDisplay compact
          expression={[[ '−', h, '=', uy, t], ['−', fraction('1', '2'), variable('gt', undefined, '2')]]}
          spoken="Negative h equals vertical launch velocity times time, minus one half times g times time squared."/>
        <MathDisplay compact
          expression={[[ t, '=', fraction([uy, ' ± ', root([variable('u', 'y', '2'), ' + 2', g, h])], [g]) ]]}
          spoken="Time equals vertical launch velocity plus or minus the square root of vertical launch velocity squared plus two g h, all divided by g."/>
        <View style={[styles.readout, { backgroundColor: p.paper, borderColor: p.line }]} accessibilityLiveRegion="polite">
          <Body>For 30°, keep the root after release:</Body>
          <Body>{keepUnits(`t = −${fmt(Math.abs(shallow.otherRoot))} s: before release.`)}</Body>
          <Body style={styles.strong}>{keepUnits(`t = ${fmt(shallow.landingTime)} s: landing.`)}</Body>
        </View>
        <Body>Multiply the full flight time by the horizontal speed to get the total range.</Body>
      </>)}
      {explained && !calculation && <View style={styles.controls}>
        <ToolButton label="Show calculation" onPress={() => setCalculation(true)} />
      </View>}
  </Frame>;
}

const { width, height, origin: ox, ground } = anglePlot;
const AnimatedBall = Animated.createAnimatedComponent(Circle);
const AnimatedCrop = Animated.createAnimatedComponent(Rect);

type ReplayActions = { depth: LandingDepth; onBothLanded: () => void; onExplanation: () => void };

function FlightReplay(props: ReplayActions) {
  const player = useContext(PlayerActive);
  const [visible, setVisible] = useState(false);
  const active = player !== false && visible;
  return <PlayerActive.Provider value={active}>
    <ReplayControls {...props} active={active} onVisibility={setVisible} />
  </PlayerActive.Provider>;
}

function ReplayControls({ depth, active, onBothLanded, onExplanation, onVisibility }: ReplayActions & {
  active: boolean; onVisibility: (visible: boolean) => void;
}) {
  const { palette: p } = useTheme();
  const reduced = useReducedMotionPref();
  const clock = useSharedValue(0);
  const timing = useActiveTiming(clock);
  const end = angleStageTime(depth, 2);
  const first = angleStageTime(depth, 1);
  const [mode, setMode] = useState<ReplayMode>('launch');
  // A snapshot is for spoken/printed readings. The markers and clock advance on the animation thread.
  const [snapshot, setSnapshot] = useState(0);
  const [reviewImage, setReviewImage] = useState(0);
  const entered = useRef(false);

  function seek(at: number, next: ReplayMode) {
    timing.jump(at);
    setSnapshot(at);
    setMode(next);
  }
  function play(from: number) {
    setSnapshot(from);
    setMode('playing');
    timing.play(from, end, (end - from) * replayMsPerSecond, () => {
      setSnapshot(end);
      setMode('finished');
    });
  }
  useLayoutEffect(() => {
    // Frame initially measures off-screen blocks. Don't burn the beginning of the run there.
    if (active && !entered.current) {
      entered.current = true;
      if (!reduced) play(0);
    }
    if (reduced && (mode === 'playing' || mode === 'paused')) seek(0, 'launch');
  }, [active, reduced, mode]);

  function transport() {
    feedback.pick();
    if (mode === 'playing') seek(clock.get(), 'paused');
    else if (mode === 'paused') play(snapshot);
    else play(0);
  }

  const sample = sampleComplementary(snapshot, depth);
  return <Frame stillContent scrollToTop={reviewImage}
    footer={<VerdictButton label="Why?" onPress={onExplanation} />}>
    <Title key="title">Flight replay</Title>
    <ReplayInstrumentFrame key="instrument" onVisibility={onVisibility}>
      <FlightDiagram depth={depth} phase={mode === 'first' ? 1 : mode === 'finished' ? 2 : 0}
        time={snapshot} replay={mode} clock={clock} />
      {!reduced && <View style={styles.replayActions}>
        <ToolButton label={mode === 'playing' ? 'Pause flight' : mode === 'paused' ? 'Resume flight' : 'Replay the flight'}
          onPress={transport} />
        <Text style={[styles.replayState, { color: p.muted }]} accessibilityLiveRegion="polite">
          {mode === 'playing' ? 'One shared clock' : mode === 'paused' ? 'Paused at ' + fmt(snapshot) + ' s'
            : mode === 'finished' ? 'Both have landed' : mode === 'first' ? '30° has landed' : 'At launch'}
        </Text>
      </View>}
    </ReplayInstrumentFrame>
    <View key="stages" style={styles.stages}>
      {([
        ['Launch', 'launch', () => seek(0, 'launch')],
        ['First landing', 'first', () => seek(first, 'first')],
        ['Both landed', 'finished', onBothLanded],
      ] as const).map(([label, stage, action]) => {
        const selected = mode === stage;
        return <Pressable key={label} accessibilityRole="button" accessibilityLabel={label}
          accessibilityState={{ selected }} aria-pressed={selected}
          onPress={() => {
            if (stage !== 'finished') { feedback.pick(); setReviewImage(value => value + 1); }
            action();
          }}
          style={({ pressed }) => [styles.stage, { backgroundColor: selected ? p.ink : p.page,
            borderColor: selected ? p.ink : p.lineStrong, opacity: pressed ? 0.75 : 1 }]}>
          <Text style={[styles.stageLabel, { color: selected ? p.page : p.ink }]}>{label}</Text>
        </Pressable>;
      })}
    </View>
    {mode === 'first' && <>
      <Text key="first-clock" style={[styles.replayReading, { color: p.ink }]} accessibilityLiveRegion="polite">
        {keepUnits(fmt(snapshot) + ' s · 30° landed at ' + fmt(sample.shallow.x) + ' m')}
      </Text>
      <Text key="first-air" style={[styles.replayReading, { color: p.ink }]}>
        {keepUnits('60° still in the air at ' + fmt(sample.steep.x) + ' m')}
      </Text>
    </>}
  </Frame>;
}

/** The physical clock belongs to the drawing, not an off-page caption or control. */
function ReplayInstrumentFrame({ onVisibility, children }: { onVisibility: (visible: boolean) => void; children: ReactNode }) {
  const visible = useContext(SheetVisible);
  useLayoutEffect(() => { onVisibility(visible); }, [visible, onVisibility]);
  return <View testID="angle-flight-replay" style={styles.replay}>{children}</View>;
}

function FlightDiagram({ depth, phase, time, inset = false, replay, clock }: {
  depth: LandingDepth; phase: AngleStage; time: number; inset?: boolean; replay?: ReplayMode; clock?: SharedValue<number>;
}) {
  const { palette: p } = useTheme();
  const now = sampleComplementary(time, depth);
  const initial = angleReplayFrame(time, depth);
  const showArrows = phase === 0 && (replay === undefined || replay === 'launch');
  const curves = clock || showArrows ? [] : (['shallow', 'steep'] as const).map(key => anglePath(depth, now[key].time, key));
  const start = y(0, depth);
  const landed = [now.shallow, now.steep].filter(ball => ball.landed);
  const rangeEnd = landed.length ? x(Math.max(...landed.map(ball => ball.x))) : ox;
  const location = depth === 0 ? 'The start and finish are on the same level.' : 'The launch point is on a ledge 4 metres above the ground.';
  const reference = depth > 0 ? ' A dashed line marks launch height, above the landing floor.' : '';
  const accessible = (replay === 'playing' ? location + ' Both balls are on one shared clock. Each stops at its own landing.'
    : time <= 0 ? location + ' Both balls start there at ' + angleExperiment.speed + ' metres per second, at 30 and 60 degrees above the horizontal.'
      : location + ' At ' + fmt(time) + ' seconds, the 30 degree ball ' + (now.shallow.landed ? 'has landed' : 'is still in the air')
        + '. The 60 degree ball ' + (now.steep.landed ? 'has also landed' : 'is still in the air') + '.') + reference;
  return <View testID="angle-flight-diagram" style={[styles.trace, !inset && styles.sheet, { backgroundColor: p.paper, borderColor: p.line }]}
      accessible accessibilityRole="image" accessibilityLabel={accessible}>
    <Svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} aria-hidden={true}>
      {!showArrows && <>
        <Line x1={14} y1={17} x2={36} y2={17} stroke={p.force} strokeWidth={4} />
        <SvgText x={43} y={24} fill={p.forceText} fontFamily={font.bodyBold} fontSize={22}>30°</SvgText>
        <Line x1={107} y1={17} x2={132} y2={17} stroke={p.ink} strokeWidth={3.4} strokeDasharray="5 3" />
        <SvgText x={139} y={24} fill={p.ink} fontFamily={font.bodyBold} fontSize={22}>60°</SvgText>
      </>}
      {depth > 0 && (!showArrows || clock) && <SvgText x={width - 11} y={24} textAnchor="end" fill={p.ink}
        fontFamily={font.bodyBold} fontSize={22}>4 m ledge</SvgText>}
      <Rect x={0} y={ground} width={width} height={height - ground} fill={p.drawFill} />
      {depth > 0 && <>
        <Rect x={0} y={start} width={ox} height={ground - start} fill={p.drawFill} />
        <Path d={`M 0 ${start} H ${ox} V ${ground}`} fill="none" stroke={p.muted} strokeWidth={2} />
        <Line testID="angle-flight-release" x1={ox} y1={start} x2={width - 10} y2={start}
          stroke={p.muted} strokeWidth={1.2} strokeDasharray="4 4" />
        {!clock && <SvgText x={width - 11} y={start - 7} textAnchor="end" fill={p.ink}
          fontFamily={font.bodySemi} fontSize={16}>Launch level</SvgText>}
      </>}
      <Line testID="angle-flight-ground" x1={depth > 0 ? ox : 0} y1={ground} x2={width} y2={ground} stroke={p.muted} strokeWidth={2} />
      {!clock && <>
        <SvgText x={width - 11} y={height - 10} textAnchor="end" fill={p.ink} fontFamily={font.bodySemi} fontSize={15}>Ground</SvgText>
        {showArrows && <SvgText x={ox + 5} y={start + 20} fill={p.ink} fontFamily={font.bodySemi} fontSize={15}>Launch</SvgText>}
        {rangeEnd > ox && <>
          <Path testID="angle-flight-range" d={`M${ox} ${ground + 6}v5H${rangeEnd}v-5`}
            fill="none" stroke={p.muted} strokeWidth={1.3} />
          <SvgText x={ox + 6} y={height - 5} fill={p.ink} fontFamily={font.bodySemi} fontSize={15}>Range</SvgText>
        </>}
      </>}
      {showArrows && <>
        {angleExperiment.angles.map((degrees, i) => {
          const a = degrees * Math.PI / 180;
          const dx = Math.cos(a), dy = -Math.sin(a);
          const tipX = ox + 94 * dx, tipY = start + 94 * dy;
          const backX = tipX - 15 * dx, backY = tipY - 15 * dy;
          const color = i === 0 ? p.force : p.ink;
          return <SvgGroup key={degrees}>
            <Line x1={ox} y1={start} x2={backX} y2={backY} stroke={color}
              strokeWidth={4} strokeDasharray={i === 0 ? undefined : '6 4'} />
            <Path d={`M${tipX} ${tipY}L${backX - dy * 6} ${backY + dx * 6}L${backX + dy * 6} ${backY - dx * 6}Z`} fill={color} />
            <SvgText x={tipX + 10} y={tipY + 9} fill={i === 0 ? p.forceText : p.ink}
              fontFamily={font.bodyBold} fontSize={24}>{degrees + '°'}</SvgText>
          </SvgGroup>;
        })}
        {!clock && <Circle cx={ox} cy={start} r={4} fill={p.ink} />}
      </>}
      {clock ? <ReplayTraces depth={depth} time={time} clock={clock} />
      : !showArrows && <>
        <Path d={curves[0]} stroke={p.force} strokeWidth={4} fill="none" />
        <Path d={curves[1]} stroke={p.ink} strokeWidth={3.4} strokeDasharray="6 4" fill="none" />
        <Circle testID="angle-flight-shallow" cx={initial.shallow.cx} cy={initial.shallow.cy} r={6} fill={p.force} />
        <Circle testID="angle-flight-steep" cx={initial.steep.cx} cy={initial.steep.cy} r={now.steep.landed && depth === 0 ? 3 : 5}
          fill={p.paper} stroke={p.ink} strokeWidth={2} />
      </>}
    </Svg>
  </View>;
}

function anglePath(depth: LandingDepth, end: number, key: 'shallow' | 'steep') {
  const points = Array.from({ length: 41 }, (_, i) => sampleComplementary(end * i / 40, depth)[key]);
  return points.map((point, index) => (index === 0 ? 'M ' : 'L ') + x(point.x) + ' ' + y(point.y, depth)).join(' ');
}

function ReplayTraces({ depth, time, clock }: { depth: LandingDepth; time: number; clock: SharedValue<number> }) {
  const { palette: p } = useTheme();
  const id = 'angle-' + useId().replace(/[^a-z0-9]/gi, '');
  const initial = angleReplayFrame(time, depth);
  const pose = useDerivedValue(() => angleReplayFrame(clock.get(), depth));
  const ballA = useAnimatedProps<{ cx: number; cy: number }>(() => {
    const { cx, cy } = pose.get().shallow;
    return { cx, cy };
  });
  const ballB = useAnimatedProps<{ cx: number; cy: number; r: number }>(() => {
    const { cx, cy, landed } = pose.get().steep;
    return { cx, cy, r: landed && depth === 0 ? 3 : 5 };
  });
  // x only increases in either flight and stays fixed at impact. Clip static paths
  // at the live x-positions; no allocation of a new path on each frame.
  const cropA = useAnimatedProps<{ width: number }>(() => ({ width: pose.get().shallow.cx - ox }));
  const cropB = useAnimatedProps<{ width: number }>(() => ({ width: pose.get().steep.cx - ox }));
  const clockMarker = useAnimatedProps<{ cx: number }>(() => ({ cx: pose.get().clockX }));
  return <>
    <Defs>
      <ClipPath id={id + '-30'}><AnimatedCrop x={ox} y={0} height={height} width={initial.shallow.cx - ox} animatedProps={cropA} /></ClipPath>
      <ClipPath id={id + '-60'}><AnimatedCrop x={ox} y={0} height={height} width={initial.steep.cx - ox} animatedProps={cropB} /></ClipPath>
    </Defs>
    <Path d={anglePath(depth, angleStageTime(depth, 1), 'shallow')} stroke={p.force} strokeWidth={4} fill="none" clipPath={'url(#' + id + '-30)'} />
    <Path d={anglePath(depth, angleStageTime(depth, 2), 'steep')} stroke={p.ink} strokeWidth={3.4}
      strokeDasharray="6 4" fill="none" clipPath={'url(#' + id + '-60)'} />
    <AnimatedBall testID="angle-flight-shallow" cx={initial.shallow.cx} cy={initial.shallow.cy} r={6} fill={p.force}
      animatedProps={ballA} />
    <AnimatedBall testID="angle-flight-steep" cx={initial.steep.cx} cy={initial.steep.cy} r={initial.steep.landed && depth === 0 ? 3 : 5}
      fill={p.paper} stroke={p.ink} strokeWidth={2} animatedProps={ballB} />
    <SvgText x={12} y={184} fill={p.ink} fontFamily={font.bodySemi} fontSize={16}>Clock</SvgText>
    <Line x1={plotAngleClock(0)} y1={168} x2={plotAngleClock(2.5)} y2={168} stroke={p.muted} strokeWidth={1.6} />
    {[0, 1, 2].map(t => <SvgGroup key={t}>
      <Line x1={plotAngleClock(t)} y1={165} x2={plotAngleClock(t)} y2={172} stroke={p.muted} strokeWidth={1.5} />
      <SvgText x={plotAngleClock(t)} y={188} textAnchor="middle" fill={p.ink} fontFamily={font.bodySemi} fontSize={14}>{t + ' s'}</SvgText>
    </SvgGroup>)}
    <AnimatedBall testID="angle-flight-clock" cx={initial.clockX} cy={168} r={3.5}
      fill={p.force} stroke={p.paper} strokeWidth={1.4} animatedProps={clockMarker} />
  </>;
}

function ExtraDropDiagram() {
  const { palette: p } = useTheme();
  const { rangeAtLaunchHeight, shallow, steep } = extraDropEvidence;
  const left = 32, top = 41, ground = 118;
  const x = (range: number) => left + range * 48;
  const y = (height: number) => top - height * (ground - top) / 4;
  const strokes = [
    { key: 'shallow', ...shallow, mark: 30, color: p.force, textColor: p.forceText, row: 142 },
    { key: 'steep', ...steep, mark: 60, color: p.ink, textColor: p.ink, row: 166 },
  ] as const;
  const description = `The extra drop only. Both pass launch height at ${fmt(rangeAtLaunchHeight)} metres horizontally from the start, at different times. The 30 degree ball falls the extra 4 metres in ${fmt(shallow.extraTime)} seconds and travels another ${fmt(shallow.extraRange)} metres. The 60 degree ball falls the extra 4 metres in ${fmt(steep.extraTime)} seconds and travels another ${fmt(steep.extraRange)} metres.`;
  return <View style={[styles.sheet, { aspectRatio: 300 / 181, backgroundColor: p.paper, borderColor: p.line }]}
      accessible accessibilityRole="image" accessibilityLabel={description}>
    <Svg width="100%" height="100%" viewBox="0 0 300 181" aria-hidden={true}>
      <SvgText x={left} y={26} fill={p.ink} fontFamily={font.bodySemi} fontSize={14}>
        {keepUnits(`At launch height · ${fmt(rangeAtLaunchHeight)} m from start`)}
      </SvgText>
      <Path d={`M${left} ${top}H287 M${left} ${ground}H287 M${left} ${top}V${ground}`}
        fill="none" stroke={p.muted} strokeWidth={1} strokeDasharray="3 4" />
      {strokes.map(arc => {
        const endX = x(arc.extraRange);
        const dash = arc.key === 'steep' ? '6 4' : undefined;
        const curve = Array.from({ length: 19 }, (_, i) => {
          const point = sampleComplementary(arc.startTime + arc.extraTime * i / 18, 4)[arc.key];
          return `${i === 0 ? 'M' : 'L'}${x(point.x - rangeAtLaunchHeight)} ${y(point.y)}`;
        }).join(' ');
        return <SvgGroup key={arc.key}>
          <Path d={curve} stroke={arc.color} strokeWidth={3} strokeDasharray={dash} fill="none" />
          <Circle cx={endX} cy={ground} r={4.5} fill={arc.key === 'steep' ? p.paper : arc.color} stroke={arc.color} strokeWidth={2} />
          <Line x1={left} x2={endX} y1={arc.row} y2={arc.row} stroke={arc.color} strokeWidth={2} strokeDasharray={dash} />
          <Line x1={endX} x2={endX} y1={ground + 6} y2={arc.row + 3} stroke={arc.color} strokeWidth={1} strokeDasharray="2 3" />
          <SvgText x={left + 3} y={arc.row - 6} fill={arc.textColor} fontFamily={font.bodyBold} fontSize={15}>
            {keepUnits(`${arc.mark}°  +${fmt(arc.extraRange)} m`)}
          </SvgText>
          <SvgText x={289} y={arc.row - 6} textAnchor="end" fill={arc.textColor} fontFamily={font.bodySemi} fontSize={15}>
            {keepUnits(`${fmt(arc.extraTime)} s extra`)}
          </SvgText>
        </SvgGroup>;
      })}
      <Circle cx={left} cy={top} r={4} fill={p.ink} />
    </Svg>
  </View>;
}

const styles = StyleSheet.create({
  block: { gap: 8 },
  question: { fontSize: 17, lineHeight: 23 },
  pickRow: { flexDirection: 'row', gap: 7 },
  actionRail: { flexDirection: 'row', gap: 8 },
  actionCell: { flex: 1, minWidth: 0 },
  pick: { flex: 1, minWidth: 0, minHeight: 44, padding: 5, justifyContent: 'center', alignItems: 'center', borderWidth: 1.5, borderRadius: radius.m },
  pickSame: { flex: 1.5 },
  pickLabel: { fontFamily: font.bodySemi, fontSize: 16, lineHeight: 20, textAlign: 'center' },
  controls: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  readout: { borderWidth: 1, borderRadius: radius.m, padding: 12, gap: 5 },
  // A short desktop column may be wider than a phone is tall. Keep the
  // measurement and its controls in view without changing either axis scale.
  trace: { width: '100%', maxWidth: 470, alignSelf: 'center', aspectRatio: width / height },
  sheet: { width: '100%', maxWidth: 470, alignSelf: 'center', aspectRatio: width / height, borderWidth: 1, borderRadius: radius.m, overflow: 'hidden' },
  landingSheet: { width: '100%', maxWidth: 470, alignSelf: 'center', borderWidth: 1, borderRadius: radius.m, overflow: 'hidden' },
  landingReadings: { borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: 5, paddingHorizontal: 12 },
  landingReading: { fontFamily: font.body, fontSize: 17, lineHeight: 21, fontVariant: ['tabular-nums'] },
  replay: { gap: 8 },
  stages: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  stage: { flexGrow: 1, minHeight: 44, borderWidth: 1, borderRadius: radius.m,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, paddingVertical: 6 },
  stageLabel: { fontFamily: font.bodyMedium, fontSize: 15, textAlign: 'center' },
  replayActions: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 12, rowGap: 4 },
  replayState: { fontFamily: font.bodyMedium, fontSize: 15, lineHeight: 20 },
  replayReading: { fontFamily: font.bodyMedium, fontSize: 15, lineHeight: 21 },
  strong: { fontFamily: font.bodySemi },
});
