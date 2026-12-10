import { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedProps, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { position } from '@/physics/kinematics';
import { afterMeeting, carriers, inspectMark, meeting, railReading, type Carrier, type GraphPoint } from '@/physics/position-meeting';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { useReducedMotionPref } from '@/ui/motion';
import { MainButton, VerdictFooter } from '@/ui/parts';
import { Frame } from '../Frame';
import { Body, Title } from '../text';
import { ToolButton } from './Controls';

export const signed = (value: number) => value > 0 ? '+' + value : value < 0 ? '−' + Math.abs(value) : '0';
export const carrierColours = (dark: boolean) => dark ? { A: '#9AD5F8', B: '#FFBC82' } : { A: '#17698F', B: '#955116' };
const carrierNames = ['A', 'B'] as const;
const AnimatedGroup = Animated.createAnimatedComponent(G);

export function CrossingMark({ point, onRetry }: { point: GraphPoint; onRetry: () => void }) {
  const match = inspectMark(point);
  const clue = match === 'height' ? 'Right time. Both carriers line up, but not at your mark.'
    : match === 'A' || match === 'B' ? 'Your mark is on ' + match + '’s trace only. Look for a time when both line up.'
    : 'Neither carrier is at your mark at this time. Try another clock reading.';
  return <Frame footer={null} answerFooter={<VerdictFooter stage="settled" previewWhy={false}
    verdict={{ tone: 'bad', title: 'Not quite', text: clue,
      why: match === 'height' ? 'Keep your clock reading. Both traces have the same height here. Read that shared height on the position axis and move your mark to it.'
        : 'A point on a position graph is a clock reading paired with a place. At your chosen time, follow one vertical line. If it cuts the traces at different heights, the carriers are apart.' }}
    button={{ label: 'Move my mark', onPress: onRetry }} />}>
    <Title>Your clock reading</Title>
    <RailSlice time={point.time} mark={point.position} />
  </Frame>;
}

type Prediction = 'A' | 'level' | 'B';
const labels: Record<Prediction, string> = { A: 'A is farther right', level: 'Still side by side', B: 'B is farther right' };
const finish = railReading(afterMeeting);
const leader: Prediction = finish.A > finish.B ? 'A' : finish.B > finish.A ? 'B' : 'level';

export function CrossingPass({ onNext }: { onNext: () => void }) {
  const [pick, setPick] = useState<Prediction>();
  const [checked, setChecked] = useState(false);
  const [time, setTime] = useState(meeting.time);
  const right = pick === leader;
  function check() {
    if (!pick) return;
    if (right) feedback.right(); else feedback.wrong();
    setTime(afterMeeting); setChecked(true);
  }
  if (!checked) return <Frame key="predict" footer={<MainButton label="Check prediction" disabled={!pick} onPress={check} />}>
    <View style={styles.heading}>
      <Title>One second later</Title>
      <Body>{'The carriers meet at ' + meeting.time + ' s. Their velocities stay the same. Which carrier is farther right at ' + afterMeeting + ' s, or are they still level?'}</Body>
    </View>
    <RailSlice time={meeting.time} mark={meeting.position} />
    <View style={styles.rates}>
      {carrierNames.map(c => <Body key={c}>{c + '  ' + signed(carriers[c].u) + ' m/s'}</Body>)}
    </View>
    <View style={styles.choices}>{(['B', 'level', 'A'] as const).map(id => <ToolButton key={id}
      label={labels[id]} selected={pick === id} onPress={() => { feedback.pick(); setPick(id); }} />)}</View>
    <View style={styles.actions}><ToolButton label="Skip challenge" onPress={onNext} /></View>
  </Frame>;
  const reason = right ? 'A moves right as B moves left. They only share a position for an instant.'
    : pick === 'level' ? 'Their positions matched for an instant. Their velocities never matched.'
    : 'B’s position is falling. After the crossing, it moves to the left of A.';
  return <Frame key="evidence" footer={null} answerFooter={<VerdictFooter stage="settled" previewWhy={false}
    verdict={{tone: right ? 'ok' : 'bad', title: right ? 'Correct' : 'Not quite', text: reason,
      why: 'The height at the crossing gives their shared position, ' + signed(meeting.position) + ' m. The two slopes stay different. In the next second A moves ' + signed(carriers.A.u) + ' m and B moves ' + signed(carriers.B.u) + ' m. At ' + afterMeeting + ' s, A is ' + (finish.A - finish.B) + ' m to the right of B.' }}
    button={{label: 'Continue', onPress: onNext}} />}>
    <View style={styles.inspection}>
      <RailSlice time={time} mark={meeting.position} from={meeting.time} />
      <View style={styles.actions}>{[meeting.time, afterMeeting].map(t => <ToolButton key={t} selected={t === time}
        label={t + ' s'} onPress={() => { feedback.pick(); setTime(t); }} />)}</View>
    </View>
  </Frame>;
}

const railStart = 39;
const railEnd = 308;
const railPosition = (value: number) => {
  'worklet';
  return railStart + (value + 6) / 12 * (railEnd - railStart);
};

function RailSlice({ time, mark, from = time }: { time: number; mark: number; from?: number }) {
  const { palette: p, dark } = useTheme();
  const reduced = useReducedMotionPref();
  const colours = carrierColours(dark);
  const clock = useSharedValue(reduced ? time : from);
  const reading = railReading(time);
  const label = 'At ' + time + ' s: A at ' + signed(reading.A) + ' m, B at ' + signed(reading.B) + ' m.';
  useEffect(() => {
    if (reduced) clock.set(time);
    else clock.set(withTiming(time, { duration: 550, easing: Easing.linear }));
    return () => cancelAnimation(clock);
  }, [clock, reduced, time]);

  return <View style={styles.slice}>
    <View accessible accessibilityRole="image" style={[styles.rails, { backgroundColor: p.paper }]}
      accessibilityLabel={label + ' The dashed ruler mark is at ' + signed(mark) + ' m.'}>
        <Svg width="100%" height={146} viewBox="0 0 340 150" aria-hidden>
          <Line x1={railPosition(mark)} x2={railPosition(mark)} y1={26} y2={123}
            stroke={p.muted} strokeWidth={1.5} strokeDasharray="3 4" />
          <SvgText x={railPosition(mark)} y={18} textAnchor="middle" fill={p.ink}
            fontFamily={font.bodySemi} fontSize={16}>{signed(mark) + ' m'}</SvgText>
          {carrierNames.map((carrier, index) => {
            const y = 61 + index * 51;
            return (
              <G key={carrier}>
                <SvgText x={16} y={y + 4} fill={colours[carrier]} fontFamily={font.bodyBold} fontSize={16}>{carrier}</SvgText>
                <Line x1={railStart - 12} x2={railEnd + 14} y1={y + 12} y2={y + 12} stroke={p.lineStrong} strokeWidth={5} strokeLinecap="round" />
                <Line x1={railStart - 12} x2={railEnd + 14} y1={y + 10} y2={y + 10} stroke={p.muted} strokeWidth={1} strokeLinecap="round" />
                <RailCarrier carrier={carrier} y={y} clock={clock} initialTime={reduced ? time : from}
                  colour={colours[carrier]} detail={p.paper} />
              </G>
            );
          })}
          <SvgText x={railStart} y={145} textAnchor="middle" fill={p.muted} fontFamily={font.body} fontSize={14}>−6 m</SvgText>
          <SvgText x={railEnd} y={145} textAnchor="middle" fill={p.muted} fontFamily={font.body} fontSize={14}>+6 m</SvgText>
        </Svg>
      </View>
      <Text style={[styles.reading, {color:p.ink}]} accessibilityLiveRegion="polite">
        {time + ' s    ·    A  ' + signed(reading.A) + ' m    ·    B  ' + signed(reading.B) + ' m'}
      </Text>
    </View>;
}

function RailCarrier({ carrier, y, clock, initialTime, colour, detail }: {
  carrier: Carrier; y: number; clock: SharedValue<number>; initialTime: number; colour: string; detail: string;
}) {
  const model = carriers[carrier];
  const web = Platform.OS === 'web';
  const animatedProps = useAnimatedProps<{ matrix?: number[]; transform?: string }>(() => {
    const x = railPosition(position(clock.get(), model));
    return web ? { transform: 'translate(' + x + ' ' + y + ')' } : { matrix: [1, 0, 0, 1, x, y] };
  });
  return (
    <AnimatedGroup animatedProps={animatedProps} transform={'translate(' + railPosition(position(initialTime, model)) + ' ' + y + ')'}>
      <G transform={carrier === 'B' ? 'scale(-1 1)' : undefined}>
        <Path d="M-15 6v-8l5-4H6l8 5v7z" fill={colour} />
        <Path d="M-8 -3H5l4 4H-8z" fill={detail} opacity={0.86} />
        <Circle cx={-8} cy={7} r={3} fill={colour} />
        <Circle cx={8} cy={7} r={3} fill={colour} />
      </G>
    </AnimatedGroup>
  );
}


const styles = StyleSheet.create({
  inspection: {gap:8}, heading: {gap: 5}, rates: {flexDirection:'row', gap:18, flexWrap:'wrap', justifyContent:'center'},
  choices: {gap:7}, actions: {flexDirection:'row', justifyContent:'center', flexWrap:'wrap', gap:10},
  slice: {gap:5}, rails: {borderRadius:16, overflow:'hidden'},
  reading: {fontFamily:font.bodySemi, fontSize:17, lineHeight:24, textAlign:'center'},
});
