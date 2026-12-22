import { useEffect, useId, useLayoutEffect, useRef, useState, type ComponentRef } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedProps, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { useActiveTiming } from './active-timing';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Line, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import type { LabScreen } from '@/content/types';
import { equalDistanceRun, equalTimeRun, pacePosition } from '@/physics/average-speed';
import { rounded } from '@/physics/motion-lab';
import { readMeasurement } from '@/session/measurement';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { useReducedMotionPref } from '@/ui/motion';
import { feedback } from '@/ui/feedback';
import { MainButton, VerdictFooter } from '@/ui/parts';
import { desktopAnswer, useDesktopAnswer } from '@/ui/desktop-answer';
import { Frame } from '../Frame';
import { Body, Prompt, Title } from '../text';
import { ToolButton } from './Controls';
import { GateWaitLab } from './GateWaitLab';
import type { AverageRuleDraft } from '@/session/average-rule-draft';
import { diamondTime } from './diamondTime';
import { clockNumber } from './finishClockVerdict';

const AnimatedTrail = Animated.createAnimatedComponent(Rect);
const AnimatedGroup = Animated.createAnimatedComponent(G);
const web = Platform.OS === 'web';
const runA = equalTimeRun;
const runB = equalDistanceRun;
const trackStart = 51;
const trackEnd = 308;
const trackLength = trackEnd - trackStart;
const cartA = { shell: '#537FE9', edge: '#244C99', light: '#C4DBFF' };
const cartB = { shell: '#9675D9', edge: '#58428A', light: '#EEDEFF' };
const trailColor = (dark: boolean) => dark ? '#83D8C0' : '#287862';
type Run = typeof runA;

type RaceProps = { screen: LabScreen; onNext: () => void; saved?: AverageRuleDraft; onDraft: (d: AverageRuleDraft) => void };

export function AverageSpeedLab({ screen, onNext, saved, onDraft }: RaceProps) {
  if (screen.experiment === 'cycle') return <CartRace screen={screen} onNext={onNext} />;
  return <WorkedRace screen={screen} onNext={onNext} saved={saved} onDraft={onDraft} />;
}

function CartRace({ screen, onNext }: { screen: LabScreen; onNext: () => void }) {
  const { palette: p } = useTheme();
  const reduced = useReducedMotionPref();
  const elapsed = useSharedValue(0);
  const timing = useActiveTiming(elapsed);
  const desktop = useDesktopAnswer();
  const [picked, setPicked] = useState<'A' | 'B' | null>(null);
  const prediction = useRef<'A' | 'B' | null>(null);
  const [running, setRunning] = useState(false);
  const result = picked !== null && !running;

  function reveal() {
    timing.jump(runB.total);
    setRunning(false);
  }

  function play() {
    if (reduced) {
      reveal();
      return;
    }
    setRunning(true);
    timing.play(0,runB.total,3000,() => setRunning(false));
  }

  useEffect(() => {
    if (reduced && running) reveal();
  }, [reduced, running]);

  function pick(cart: 'A' | 'B') {
    if (prediction.current) return;
    prediction.current = cart;
    setPicked(cart);
    play();
  }

  const cue = [styles.setup, desktop && desktopAnswer.cue];
  const status = result ? picked === 'A' ? 'correct' : 'incorrect' : undefined;
  const footer = picked ? (
    <View style={styles.raceActions}>
      {result && !reduced && <ToolButton label="Replay" onPress={play} />}
      <View style={{ flex: 1 }}>
        <MainButton resultStatus={status}
          label={result ? 'Continue' : 'Show result'} onPress={result ? onNext : reveal} />
      </View>
    </View>
  ) : null;

  return (
    <Frame center settleOnOpen footer={footer} nextPartStatus={status} figAfterHeading
      figAfter={room => <RaceTrack room={room} elapsed={elapsed} measured={result} onPick={picked ? undefined : pick} />}>
      <View style={styles.heading} accessibilityLiveRegion="polite">
        {result ? (
          <Text accessibilityRole="header" style={[styles.resultTitle, desktop && desktopAnswer.title, { color: p.ink }]}>
            Cart A arrives first
          </Text>
        ) : <Title>{screen.title}</Title>}
        <Body style={[cue, { color: p.muted }]}>{result
          ? `You picked ${picked}. A reached its diamond first, so it spent less time at **3 m/s**.`
          : screen.body}</Body>
      </View>
      {!result && <Body style={[cue, styles.raceCue]} accessibilityLiveRegion="polite">
        {running ? 'Watch the trails.' : desktop ? 'Pick the winner to start the race.' : 'Tap a cart to race.'}
      </Body>}
    </Frame>
  );
}

function RaceTrack({ elapsed, measured, onPick, room }: {
  elapsed: SharedValue<number>; measured: boolean; onPick?: (cart: 'A' | 'B') => void; room: number;
}) {
  const { dark } = useTheme();
  const id = 'cart-race-' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const caption = dark ? '#E1E9FD' : '#283F62';
  const lane = dark ? '#3A4B69' : '#FCFDFF';
  const track = dark ? '#23324A' : '#B0C7E4';
  const trackDescription = measured
    ? 'Cart A finishes in 8 seconds. Cart B finishes in 9 seconds.'
    : !onPick ? 'The race is running on two equal length tracks.'
    : 'Two equal length tracks. Cart A speeds up one third of the way along. Cart B speeds up halfway along.';

  return (
    <View style={[styles.scene, { maxWidth: Math.max(288, Math.floor(room * 360 / 224)) }]}>
      <View testID="average-race-track" style={StyleSheet.absoluteFill} accessible accessibilityRole="image" accessibilityLabel={trackDescription}>
        <Svg width="100%" height="100%" viewBox="0 0 360 224" aria-hidden>
          <Defs>
            <LinearGradient id={id} x1="0%" y1="0%" x2="95%" y2="100%">
              <Stop offset="0" stopColor={dark ? '#293C61' : '#E5F5FC'} />
              <Stop offset="0.64" stopColor={dark ? '#23354D' : '#DCEAFE'} />
              <Stop offset="1" stopColor={dark ? '#373451' : '#E7E0F7'} />
            </LinearGradient>
          </Defs>
          <Rect width={360} height={224} fill={'url(#' + id + ')'} />
          <Path d="M0 24C71 45 147 1 217 0H0Z" fill={dark ? '#607DA8' : '#FFFFFF'} opacity={dark ? 0.18 : 0.5} />
          <Path d="M232 224C272 193 301 206 360 188V224Z" fill={dark ? '#5B5779' : '#FFFFFF'} opacity={dark ? 0.32 : 0.55} />
          <SvgText x={180} y={31} textAnchor="middle" fill={caption} fontFamily={font.bodyBold} fontSize={24}>36 m</SvgText>
          <SvgText x={trackEnd} y={31} textAnchor="middle" fill={caption} fontFamily={font.bodySemi} fontSize={18}>Finish</SvgText>
          {[{ y: 80, name: 'A', run: runA, colors: cartA }, { y: 161, name: 'B', run: runB, colors: cartB }].map(({ y, name, run, colors }) => {
            const marker = trackStart + trackLength * run.change / run.length;
            return (
              <G key={name}>
                <Rect x={29} y={y - 16} width={302} height={40} rx={13} fill={track} />
                <Rect x={29} y={y - 20} width={302} height={40} rx={13} fill={lane} />
                <Path d={'M' + trackStart + ' ' + y + 'H' + trackEnd} stroke={track} strokeWidth={2} strokeDasharray="2 7" strokeLinecap="round" />
                <Path d={'M' + marker + ' ' + (y + 14) + 'V' + (y - 13)} stroke={colors.shell} strokeWidth={2} strokeDasharray="3 4" />
                <FastTrail name={name.toLowerCase()} elapsed={elapsed} run={run} y={y} marker={marker} />
                <Path d={'M' + (marker - 9) + ' ' + (y - 24) + 'l9 -9 9 9 -9 9z'}
                  fill={dark ? colors.light : colors.edge} />
                <Line x1={trackEnd} y1={y - 19} x2={trackEnd} y2={y + 19} stroke={caption} strokeWidth={2} strokeDasharray="3 3" />
                <SvgText x={trackStart} y={y + 42} textAnchor="middle" fill={caption} fontFamily={font.bodyBold} fontSize={23}>{name}</SvgText>
                <ArrivalStamp elapsed={elapsed} name={name.toLowerCase()} run={run} y={y} ink={caption} />
                <Cart testID={'average-race-cart-' + name.toLowerCase()} elapsed={elapsed} run={run} y={y} colors={colors} />
              </G>
            );
          })}
        </Svg>
      </View>
      {onPick && (['A', 'B'] as const).map((name, index) => (
        <Pressable key={name} accessibilityRole="button" accessibilityLabel={`Cart ${name}`}
          onPress={() => onPick(name)}
          style={({ pressed }) => [styles.cartTarget, {
            left: `${(trackStart - 33) / 360 * 100}%`, top: `${((index === 0 ? 80 : 161) - 23) / 224 * 100}%`,
            borderColor: caption, backgroundColor: pressed ? 'rgba(125,155,220,0.2)' : 'transparent',
          }]} />
      ))}
    </View>
  );
}

// Draw only the distance already covered at 6 m/s, from the exact switch
// position. The next screen uses the same green segment on the distance bars.
function FastTrail({ name, elapsed, run, marker, y }: {
  name: string; elapsed: SharedValue<number>; run: Run; marker: number; y: number;
}) {
  const { dark } = useTheme();
  const trail = useAnimatedProps(() => ({
    width: trackLength * Math.max(0, pacePosition(run, elapsed.get()) - run.change) / run.length,
  }));
  return <AnimatedTrail testID={'average-race-trail-' + name} x={marker} y={y - 4} height={8} width={0} rx={4}
    fill={trailColor(dark)} animatedProps={trail} />;
}

function ArrivalStamp({ elapsed, run, y, ink, name }: {
  elapsed: SharedValue<number>; run: Run; y: number; ink: string; name: string;
}) {
  // Same clock as the carts: A earns its time while B is still moving.
  // Don't fade or interpolate the stamp before either cart actually arrives.
  const arrived = useAnimatedProps(() => ({ opacity: elapsed.get() >= run.total ? 1 : 0 }));
  return <AnimatedGroup testID={'average-race-arrival-' + name} opacity={0} animatedProps={arrived}>
    <SvgText x={trackEnd} y={y + 42} textAnchor="middle" fill={ink} fontFamily={font.bodyBold} fontSize={23}>{run.total + ' s'}</SvgText>
  </AnimatedGroup>;
}

function Cart({ elapsed, run, y, colors, testID }: {
  elapsed: SharedValue<number>; run: Run; y: number; colors: typeof cartA; testID?: string;
}) {
  const movement = useAnimatedProps<{ transform?: string; matrix?: number[] }>(() => {
    const x = trackStart + trackLength * pacePosition(run, elapsed.get()) / run.length;
    return web ? { transform: `translate(${x} ${y})` } : { matrix: [1, 0, 0, 1, x, y] };
  });
  return (
    <AnimatedGroup testID={testID} transform={`translate(${trackStart} ${y})`} animatedProps={movement}>
      <Ellipse cx={1} cy={8} rx={22} ry={12} fill="#172945" opacity={0.19} />
      <Rect x={-15} y={-13} width={31} height={7} rx={2} fill="#27344D" />
      <Rect x={-15} y={7} width={31} height={7} rx={2} fill="#27344D" />
      <Path d="M-19 -9H11L20 -3V7L13 12H-16L-20 8V-6Z" fill={colors.edge} />
      <Path d="M-19 -12H11L20 -6V4L13 9H-16L-20 5V-8Z" fill={colors.shell} />
      <Path d="M-16 -10H10L16 -6H-16Z" fill={colors.light} opacity={0.8} />
      <Path d="M-3 -7H11L16 -3V2L11 5H-3Z" fill="#24354E" />
      <Path d="M0 -5H11L14 -2H0Z" fill={colors.light} opacity={0.88} />
      <Circle cx={-12} cy={1} r={2} fill={colors.light} />
      <Path d="M18 -3V-1M18 1V3" stroke="#FFFFFF" strokeWidth={1.5} strokeLinecap="round" />
    </AnimatedGroup>
  );
}

type ClockReport = Exclude<ReturnType<typeof diamondTime>, { kind: 'hit' }> | { kind: 'editing'; cue: string };
type ClockTrial = Extract<ClockReport, { kind: 'miss' }>;

function DiamondClock({ onRead }: { onRead: (result: 'solved' | 'shown') => void }) {
  const { palette: p } = useTheme();
  const reduced = useReducedMotionPref();
  const elapsed = useSharedValue(0);
  const timing = useActiveTiming(elapsed);
  const [entry, setEntry] = useState('');
  const desktop = useDesktopAnswer();
  const { height } = useWindowDimensions();
  const compactDesk = desktop && height <= 680;
  const field = useRef<ComponentRef<typeof TextInput>>(null);
  const [editRequest, setEditRequest] = useState(0);
  // A short window may be on the diagram page. Frame follows the request
  // to the field first, then select the old trial for instant replacement.
  useEffect(() => {
    if (!editRequest || !web) return;
    const source = document.activeElement;
    const deadline = performance.now() + 400;
    let frame = requestAnimationFrame(selectTrial);
    function selectTrial() {
      const node = field.current;
      if (!(node instanceof HTMLInputElement) || node.closest('[inert]')) return;
      if (document.activeElement !== source && document.activeElement !== document.body) return;
      if (node.closest('[aria-hidden=true]')) {
        if (performance.now() < deadline) frame = requestAnimationFrame(selectTrial);
        return;
      }
      node.focus({ preventScroll: true });
      node.select();
    }
    return () => cancelAnimationFrame(frame);
  }, [editRequest]);
  const [shot, setShot] = useState<ClockReport>();
  const pending = useRef<ClockTrial | null>(null);
  const [moving, setMoving] = useState(false);
  const [lastTime, setLastTime] = useState<number>();
  const trial = readMeasurement(entry);
  const sameTime = lastTime !== undefined && trial?.value === lastTime && (!trial.unit || trial.unit === 's');
  const invalid = shot?.kind === 'invalid';
  const disabled = moving || !entry.trim() || sameTime || invalid;
  const marker = trackStart + trackLength * runB.change / runB.length;
  const position = shot?.kind === 'miss' ? shot.position : 0;
  const metres = clockNumber(position, 5) + ' m';
  const diamond = 'The diamond at ' + runB.change + ' m is halfway to the finish.';

  function finish(trial: ClockTrial) {
    if (pending.current !== trial) return;
    pending.current = null;
    feedback.wrong();
    setLastTime(trial.time);
    setMoving(false);
    setShot(trial);
  }

  function showStill(trial: ClockTrial) {
    timing.jump(Math.min(trial.time, runB.total));
    finish(trial);
  }

  useLayoutEffect(() => {
    if (reduced && pending.current) showStill(pending.current);
  }, [reduced]);

  function check() {
    if (disabled || pending.current) return;
    Keyboard.dismiss();
    const reading = diamondTime(entry);
    if (reading.kind === 'hit') {
      feedback.right();
      onRead('solved');
      return;
    }
    if (reading.kind === 'invalid') {
      setShot(reading);
      return;
    }
    const time = Math.min(reading.time, runB.total);
    pending.current = reading;
    setShot(undefined);
    if (reduced || time === 0) showStill(reading);
    else {
      setMoving(true);
      timing.play(0, time, time * 100, () => finish(reading));
    }
  }

  const correction = desktop && shot && shot.kind !== 'editing' && (
    <VerdictFooter stage="retry" verdict={{
      status: invalid ? 'invalid' : 'incorrect', tone: invalid ? 'neutral' : 'bad', title: invalid ? 'Check the time format' : 'Not quite',
      text: shot.cue,
    }} button={{ label: 'Edit time', onPress: () => setEditRequest(n => n + 1) }} />
  );
  return (
    <Frame center stillContent footer={<MainButton label="Check time"
      resultStatus={invalid ? 'invalid' : shot?.kind === 'miss' ? 'incorrect' : undefined} disabled={disabled} onPress={check} />}
      follow={editRequest} answerFooter={correction}>
      <View style={[styles.clockHeading, compactDesk && styles.clockRow]}>
        {(!shot || shot.kind === 'editing' || desktop) && <Prompt>When does B reach the diamond?</Prompt>}
        <Body style={[styles.setup, desktop && desktopAnswer.cue]}>
          {`${runB.change} m at ${runB.slow} m/s`}
        </Body>
      </View>
      <View style={[styles.clockTrack, { backgroundColor: p.paper }]} accessible accessibilityRole="image"
        accessibilityLabel={(moving ? 'Cart B is running the trial.' : 'Cart B is at ' + metres + '.') + ' ' + diamond}>
        <Text testID="diamond-position" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
          style={[styles.clockPosition, { color: p.ink }]}>
          {moving ? 'Running trial…' : 'Cart B · ' + metres}
        </Text>
        <View style={[styles.clockRail, compactDesk && styles.shortRail]}>
          <Svg width="100%" height="100%" viewBox="0 0 360 96" aria-hidden>
            <Line x1={trackStart} x2={trackEnd} y1={40} y2={40} stroke={p.muted} strokeWidth={2} strokeDasharray="3 6" />
            <Line x1={trackStart} x2={marker} y1={40} y2={40} stroke={p.forceText} strokeWidth={3} />
            <Path d={'M' + marker + ' 2l10 10-10 10-10-10z'} fill={p.forceText} />
            <Line x1={marker} x2={marker} y1={22} y2={56} stroke={p.forceText} strokeWidth={2} strokeDasharray="3 4" />
            <Line x1={trackEnd} x2={trackEnd} y1={24} y2={56} stroke={p.muted} strokeWidth={2} />
            {[0, runB.change, runB.length].map(m =>
              <SvgText key={m} x={trackStart + trackLength * m / runB.length} y={80}
                textAnchor="middle" fill={m === runB.change ? p.forceText : p.ink} fontFamily={m === runB.change ? font.bodyBold : font.bodySemi} fontSize={23}>{m + ' m'}</SvgText>)}
            <Cart elapsed={elapsed} run={runB} y={40} colors={cartB} />
          </Svg>
        </View>
      </View>
      <View style={[styles.clockAnswer, compactDesk && styles.clockRow]}>
        <View style={[styles.clockInput, compactDesk && styles.shortInput, { backgroundColor: p.paper, borderColor: invalid ? p.bad : p.lineStrong }]}>
          <TextInput ref={field} value={entry} onChangeText={value => {
            setEntry(value);
            // Editing cancels the real clip, not just its picture. An old
            // completion queued on the animation thread cannot reveal a stale shot.
            if (pending.current || (shot && shot.kind !== 'editing')) {
              pending.current = null;
              timing.jump(0);
              setMoving(false);
              setShot(lastTime === undefined ? undefined
                : { kind: 'editing', cue: 'Up to the diamond, B covers ' + runB.slow + ' m each second.' });
            }
          }} inputMode="decimal" returnKeyType="done" onSubmitEditing={check}
            aria-invalid={invalid} accessibilityHint={invalid ? shot.cue : undefined}
            accessibilityLabel="Time for cart B in seconds" placeholder="Time for cart B" placeholderTextColor={p.muted}
            style={[styles.clockField, desktop && desktopAnswer.button, { color: p.ink }]} />
          {!/[a-df-z]/i.test(entry) && <Text aria-hidden style={[styles.timeTitle, { color: p.ink }]}>s</Text>}
        </View>
        {shot && !correction && (desktop || shot.kind !== 'editing') && <Body style={[styles.setup, desktop && desktopAnswer.cue, invalid && { color: p.badText }]} accessibilityLiveRegion="polite">{shot.kind === 'miss' ? shot.observation : shot.cue}</Body>}
        {lastTime !== undefined && !moving && <ToolButton label="Show calculation"
          onPress={() => { Keyboard.dismiss(); feedback.reveal(); onRead('shown'); }} />}
      </View>
    </Frame>
  );
}

function WorkedRace({ screen, onNext, saved, onDraft }: RaceProps) {
  const desktop = useDesktopAnswer();
  const [detail, setDetail] = useState(false);
  const [reading, setReading] = useState<'solved' | 'shown'>();
  const [metres, setMetres] = useState(false);
  const raceData = screen.id === 'average-rule' && saved?.phase === 'data';
  if (screen.id === 'average-rule' && saved && saved.phase !== 'data')
    return <GateWaitLab saved={saved} onDraft={onDraft} onNext={onNext} nextLabel={screen.action} />;
  if (screen.id === 'compare-times' && !reading) return <DiamondClock onRead={setReading} />;
  if (screen.id === 'whole-distance') return (
    <Frame center settleOnOpen footer={<MainButton label={detail ? screen.action : 'Show the speed changes'}
      onPress={detail ? onNext : () => setDetail(true)} />}>
      <View style={styles.heading}>
        <Title>{screen.title}</Title>
        <RaceBars distances detail={detail} />
        <Body style={[styles.setup, desktop && desktopAnswer.cue]} accessibilityLiveRegion="polite">
          {detail ? screen.body : 'Which cart left the longer trail?'}
        </Body>
      </View>
    </Frame>
  );
  if (reading && !detail) {
    const calculation = 'B takes ' + runB.change + ' m ÷ (' + runB.slow + ' m/s) = ' + runB.first + ' s.';
    const solved = reading === 'solved';
    return <Frame center stillContent settleOnOpen answerFooter={desktop && <VerdictFooter
      verdict={{ status: solved ? 'correct' : 'shown', tone: solved ? 'ok' : 'neutral', title: solved ? 'Correct' : 'Calculation shown',
        text: calculation, why: 'Use the speed before the diamond. B only speeds up after covering the first 18 m.' }}
      button={{ label: 'Compare both journeys', onPress: () => setDetail(true) }} />}
      footer={<MainButton resultStatus={solved ? 'correct' : 'shown'} label="Add the faster legs" onPress={() => setDetail(true)} />}>
      <View style={styles.comparisonTools}>
        <Prompt>{screen.title}</Prompt>
        <RaceBars distances={false} detail={false} />
        {!desktop && <Body style={styles.setup} accessibilityLiveRegion="polite">
          {(solved ? 'Correct. ' : 'Calculation shown. ') + calculation}
        </Body>}
      </View>
    </Frame>;
  }
  if (reading) return (
    <Frame key="compare" center stillContent settleOnOpen footer={<MainButton label={screen.action} onPress={onNext} />}>
      <View key="race-comparison" style={styles.comparisonTools}>
        <Body accessibilityRole="header" accessibilityLiveRegion="polite" style={[styles.splitCue, desktop && desktopAnswer.cue]}>
          {metres ? 'B covers 18 m twice: 6 s, then 3 s.' : 'Cart B spends 2 s more, then saves 1 s.'}
        </Body>
        <RaceBars distances={metres} detail compare />
        <ToolButton label={metres ? 'Compare seconds' : 'Compare metres'}
          onPress={() => { feedback.pick(); setMetres(value => !value); }} />
      </View>
    </Frame>
  );
  return (
    <Frame key={raceData ? 'worked' : 'rule'} center stillContent settleOnOpen footer={<MainButton label={raceData ? 'Test a delayed run' : 'Use the race data'}
      onPress={() => onDraft({ phase: raceData ? 'predict' : 'data' })} />}>
      <View style={styles.comparisonTools}>
        {!raceData && <Prompt>{screen.title}</Prompt>}
        {raceData ? <RaceBars distances={false} detail showAverages /> : <AverageFormula />}
      </View>
      <Body style={[styles.setup, desktop && desktopAnswer.cue]} accessibilityLiveRegion="polite">
        {raceData ? 'Only A spends equal time at both speeds.' : screen.body}
      </Body>
    </Frame>
  );
}

function RaceBars({ distances, detail, compare = false, showAverages = false }: {
  distances: boolean; detail: boolean; compare?: boolean; showAverages?: boolean;
}) {
  const { dark, palette: p } = useTheme();
  const desktop = useDesktopAnswer();
  const { height } = useWindowDimensions();
  const dense = !desktop || height <= 680;
  const firstLeg = !distances && !detail;
  const colors = dark
    ? { slow: '#334C74', fast: '#315F5C', label: '#F1F6FF' }
    : { slow: '#DBE9FF', fast: '#D5F0E7', label: '#233752' };
  const unit = distances ? 'm' : 's';
  return (
    <View testID={compare ? 'average-race-bars' : undefined}
      style={[styles.comparison, dense && styles.comparisonDense, dense && showAverages && styles.worked, { backgroundColor: p.paper }]}>
      {[{ name: 'Cart A', run: runA }, { name: 'Cart B', run: runB }].map(({ name, run }) => {
        const total = distances ? run.length : run.total;
        const split = distances ? run.change : run.first;
        const proportional: `${number}%` = distances || showAverages ? '100%' : `${100 * total / runB.total}%`;
        return (
          <View key={name} style={[styles.times, { width: proportional }]}>
            <View style={styles.timeHeader}>
              <Text style={[styles.timeTitle, { color: p.ink }]}>{name}</Text>
              <Text style={[styles.timeTotal, { color: p.ink }]}>
                {firstLeg ? run.change + ' m' : total + ' ' + unit}
              </Text>
            </View>
            <View style={[styles.timeBar, showAverages && { width: `${100 * total / runB.total}%` }, { backgroundColor: p.page }]}>
              {distances && !detail ? (
                <View style={styles.trailPreview} accessible accessibilityRole="image"
                  accessibilityLabel={`${name}’s trail runs from the diamond at ${split} m to the finish at ${total} m.`}>
                  <View style={{ flex: split }} />
                  <View style={[styles.distanceTrail, { flex: total - split, backgroundColor: trailColor(dark) }]} />
                </View>
              ) : (
                <>
                  <View style={[styles.timeLeg, dense && styles.timeLegDense, (showAverages || firstLeg) && styles.timeOnly, { flex: split, backgroundColor: colors.slow }]}>
                    <Text style={[styles.timeValue, { color: colors.label }]}>{split} {unit}</Text>
                    {!showAverages && !firstLeg && <Text style={[styles.timeSpeed, { color: colors.label }]}>{run.slow} m/s</Text>}
                  </View>
                  {detail ? (
                    <View style={[styles.timeLeg, dense && styles.timeLegDense, (showAverages || firstLeg) && styles.timeOnly, { flex: total - split, backgroundColor: colors.fast }]}>
                      <Text style={[styles.timeValue, { color: colors.label }]}>{total - split} {unit}</Text>
                      {!showAverages && <Text style={[styles.timeSpeed, { color: colors.label }]}>{run.fast} m/s</Text>}
                    </View>
                  ) : <View style={{ flex: total - split }} />}
                </>
              )}
              {!showAverages && <View aria-hidden style={[styles.diamond, {
                left: `${100 * split / total}%`, backgroundColor: colors.label, borderColor: p.paper,
              }]} />}
            </View>
            {showAverages && <Text style={[styles.timeAverage, { color: p.ink }]}>
              {run.length} m ÷ {run.total} s = {rounded(run.mean)} m/s
            </Text>}
          </View>
        );
      })}
    </View>
  );
}

function AverageFormula() {
  const { palette: p } = useTheme();
  return (
    <View style={[styles.formulaPanel, { backgroundColor: p.paper }]}>
      <View style={styles.formula} accessible accessibilityLabel="Average speed equals total distance divided by total time">
        <Text style={[styles.fraction, { color: p.ink }]}>Total distance</Text>
        <View style={[styles.fractionRule, { backgroundColor: p.select }]} />
        <Text style={[styles.fraction, { color: p.ink }]}>Total time</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { gap: 7 },
  setup: { fontSize: 17, lineHeight: 24 },
  clockHeading: { gap: 3 },
  clockRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12 },
  shortRail: { maxWidth: 360, alignSelf: 'center' },
  shortInput: { flexGrow: 1, minWidth: 210 },
  clockTrack: { width: '100%', borderRadius: 18, paddingTop: 6 },
  clockRail: { width: '100%', aspectRatio: 360 / 96 },
  clockPosition: { textAlign: 'center', fontFamily: font.displaySemi, fontSize: 18, lineHeight: 23, fontVariant: ['tabular-nums'] },
  clockAnswer: { gap: 8 },
  clockInput: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, borderRadius: 14, borderWidth: 1 },
  clockField: { flex: 1, minWidth: 0, minHeight: 50, fontFamily: font.bodySemi, fontSize: 19, paddingRight: 8 },
  scene: { alignSelf: 'center', width: '100%', aspectRatio: 360 / 224, overflow: 'hidden', borderRadius: 22 },
  cartTarget: { position: 'absolute', width: `${66 / 360 * 100}%`, height: `${72 / 224 * 100}%`,
    borderWidth: 1.5, borderStyle: 'dashed', borderRadius: 16 },
  raceCue: { textAlign: 'center' },
  trailPreview: { flex: 1, flexDirection: 'row', alignItems: 'center', minHeight: 58 },
  distanceTrail: { height: 8, borderRadius: 4 },
  raceActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 58, gap: 10 },
  resultTitle: { fontFamily: font.displaySemi, fontSize: 21, lineHeight: 26 },
  comparison: { borderRadius: 22, padding: 18, gap: 20 },
  comparisonDense: { paddingHorizontal: 12, paddingVertical: 8, gap: 10 },
  worked: { paddingHorizontal: 8 },
  comparisonTools: { gap: 8 },
  splitCue: { fontFamily: font.bodySemi, fontSize: 18, lineHeight: 24 },
  formulaPanel: { padding: 8, borderRadius: 22 },
  times: { gap: 7 },
  timeHeader: { flexDirection: 'row', justifyContent: 'space-between', gap: 6 },
  timeTitle: { fontFamily: font.bodyBold, fontSize: 18 },
  timeTotal: { fontFamily: font.bodyBold, fontSize: 18, fontVariant: ['tabular-nums'] },
  timeBar: { borderRadius: 8, overflow: 'hidden', flexDirection: 'row' },
  timeLeg: { minHeight: 58, paddingVertical: 5, alignItems: 'center', justifyContent: 'center' },
  timeLegDense: { paddingVertical: 2 },
  timeOnly: { minHeight: 38 },
  diamond: { position: 'absolute', top: '50%', marginLeft: -6, marginTop: -6, width: 12, height: 12,
    borderWidth: 1.5, transform: [{rotate:'45deg'}] },
  timeValue: { fontFamily: font.bodyBold, fontSize: 19 },
  timeSpeed: { fontFamily: font.bodySemi, fontSize: 18, textAlign: 'center' },
  formula: { alignSelf: 'center', alignItems: 'center', gap: 5, paddingVertical: 8 },
  fraction: { fontFamily: font.bodyBold, fontSize: 29, lineHeight: 35, textAlign: 'center' },
  fractionRule: { height: 2, alignSelf: 'stretch' },
  timeAverage: { fontFamily: font.bodySemi, fontSize: 19, lineHeight: 25, letterSpacing: -0.3 },
});
