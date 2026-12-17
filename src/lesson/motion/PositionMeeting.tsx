import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, useWindowDimensions, type GestureResponderEvent } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import type { ChallengeScreen } from '@/content/types';
import { carriers, endTime, isEndpoint, isMeeting, type Carrier, type GraphPoint } from '@/physics/position-meeting';
import { meetingPositions, meetingTimes, type MeetingAction, type MeetingDraft } from '@/physics/position-meeting-draft';
import { useTheme } from '@/theme/ThemeContext';
import { font, LIP, radius, touch } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { MainButton } from '@/ui/parts';
import { immediatePress } from '@/ui/motion';
import { CrossingMark, CrossingPass, carrierColours, signed } from './PositionCrossing';

const names = ['A', 'B'] as const;
const firstPosition = meetingPositions[0];
const lastPosition = meetingPositions[meetingPositions.length - 1];
const axes = {
  time: { label: 'Time', unit: 's', back: 'Earlier', next: 'Later', values: meetingTimes },
  position: { label: 'Position', unit: 'm', back: 'Lower', next: 'Higher', values: meetingPositions },
} as const;
type Axis = keyof typeof axes;
type Props = { screen: ChallengeScreen; draft: MeetingDraft; onAction: (action: MeetingAction) => void; onNext: () => void };
type PlotStep = Carrier | 'meeting';

export function PositionMeeting({ screen, draft, onAction, onNext }: Props) {
  const { palette: p, dark } = useTheme();
  const colors = carrierColours(dark);
  const { width, height } = useWindowDimensions();
  const wide = width >= 835 && height >= 450;
  const narrow = width < 375;
  const [hintFor, setHintFor] = useState<PlotStep>();
  const { step, endpoints, point } = draft;
  const placing = step === 'A' || step === 'B';

  if (step === 'result') {
    return <CrossingPass prediction={draft.prediction} checked={!!draft.predictionChecked}
      onPick={choice => onAction({ type: 'predict', choice })} onCheck={() => onAction({ type: 'check-prediction' })}
      onNext={onNext} mark={point} />;
  }
  if (draft.inspecting && point) return <CrossingMark point={point} onRetry={() => onAction({ type: 'move' })} />;

  const selected: GraphPoint | undefined = placing
    ? endpoints[step] === undefined ? undefined : { time: endTime, position: endpoints[step]! }
    : point;
  const aids = hintFor === step;
  const instruction = draft.endpointChecked && placing ? (narrow ? 'Start + velocity × 6 s.' : 'Use start + velocity × 6 s.')
    : aids && placing ? 'Add the six-second change to the starting dot.'
    : aids ? 'Follow one vertical line to both traces.'
    : placing ? 'Where is ' + step + ' at 6 s?' : narrow ? 'Mark where they meet.' : 'Mark the time and place they share.';
  const title = placing ? 'Plot carrier ' + step : narrow ? 'The crossing' : 'Find the crossing';
  const checkLabel = step === 'A' ? 'Place A' : step === 'B' ? 'Plot both lines' : 'Check answer';

  const choose = (candidate: GraphPoint) => {
    if (candidate.time === selected?.time && candidate.position === selected.position) return;
    feedback.pick();
    onAction({ type: 'choose', point: candidate });
  };
  const nudge = (axis: Axis, direction: -1 | 1) => {
    const values: readonly number[] = axes[axis].values;
    const value = selected?.[axis] ?? 0;
    const next = values[Math.min(values.length - 1, Math.max(0, values.indexOf(value) + direction))];
    choose({
      time: placing ? endTime : axis === 'time' ? next : selected?.time ?? 0,
      position: axis === 'position' ? next : selected?.position ?? 0,
    });
  };
  const check = () => {
    if (!selected) return;
    const correct = placing ? isEndpoint(step, selected.position) : isMeeting(selected);
    if (!correct) feedback.wrong();
    else if (!placing) feedback.right();
    setHintFor(undefined);
    onAction({ type: 'check' });
  };
  // On the small display keep just the working cart’s rate while placing a dot.
  // Once both lines are drawn, the crossing is read from the lines themselves.
  const legendNames = narrow ? (placing ? [step] : []) : names;
  const legend = legendNames.length > 0 && <View style={s.legend}>
    {legendNames.map(id => <View key={id} style={s.legendItem}>
      <Svg width={16} height={16} viewBox="0 0 16 16" aria-hidden>
        <CarrierDot carrier={id} x={8} y={8} color={colors[id]} />
      </Svg>
      <Text style={[s.rate, wide && s.wideRate, { color: p.ink }]}>{id} {signed(carriers[id].u)} m/s</Text>
    </View>)}
  </View>;
  const directions = <View style={s.directions}>
    <Text accessibilityRole="header" testID={'meeting-step-' + step} accessibilityHint={placing ? undefined : screen.prompt}
      style={[s.title, wide && s.wideTitle, { color: p.ink }]}>{title}</Text>
    <Text testID="meeting-instruction" accessibilityLiveRegion="polite"
      style={[s.instruction, wide && s.wideInstruction, { color: draft.endpointChecked ? p.badText : p.ink }]}>
      {instruction}
    </Text>
    {legend}
  </View>;
  const plot = <MeetingGraph step={step} endpoints={endpoints} selected={selected}
    wrong={!!draft.endpointChecked} onChoose={choose} />;
  const answer = <View style={[s.answer, wide && s.answerWide]}>
    <View testID="meeting-selection" style={s.readings}>
      {!placing && <AxisControl axis="time" value={selected?.time} onNudge={n => nudge('time', n)} />}
      <AxisControl axis="position" value={selected?.position} onNudge={n => nudge('position', n)} />
    </View>
    <View style={s.actions}>
      <Pressable {...immediatePress} accessibilityRole="button"
        accessibilityLabel={aids ? 'Hide hint' : 'One hint'} accessibilityState={{ expanded: aids }}
        onPress={() => setHintFor(aids ? undefined : step)} style={({ pressed }) => [s.link, pressed && { opacity: .7 }]}>
        <Text style={[s.linkText, { color: p.forceText }]}>{aids ? 'Hide hint' : 'Hint'}</Text>
      </Pressable>
      <Pressable {...immediatePress} accessibilityRole="button" accessibilityLabel="Skip challenge"
        onPress={onNext} style={({ pressed }) => [s.link, pressed && { opacity: .7 }]}>
        <Text style={[s.linkText, { color: p.muted }]}>Skip</Text>
      </Pressable>
      {draft.endpointChecked ? <View style={s.checked}>
        <MainButton label={checkLabel} testID="meeting-check" resultStatus="incorrect" onPress={check} disabled={!selected} />
      </View> : <Pressable {...immediatePress} accessibilityRole="button" accessibilityLabel={checkLabel}
        testID="meeting-check" disabled={!selected} accessibilityState={{ disabled: !selected }}
        onPress={check} style={({ pressed }) => [s.check, { backgroundColor: selected ? p.primaryLip : p.disabledLip,
          opacity: pressed ? .83 : 1 }]}>
        <View style={[s.checkFace, { backgroundColor: selected ? p.primary : p.disabled }]}>
          <Text style={[s.checkText, { color: selected ? p.onPrimary : p.onDisabled }]}>{step === 'A' ? 'Place A' : step === 'B' ? 'Plot lines' : 'Check'}</Text>
        </View>
      </Pressable>}
    </View>
  </View>;
  return <View style={[s.root, wide && s.wideRoot]}>
    {wide ? <><View style={s.console}>{directions}{answer}</View><View style={s.wideGraph}>{plot}</View></>
      : <>{directions}{plot}{answer}</>}
  </View>;
}

function AxisControl({ axis, value, onNudge }: { axis: Axis; value?: number; onNudge: (n: -1 | 1) => void }) {
  const { palette: p } = useTheme();
  const a = axes[axis];
  return <View style={[s.control, { backgroundColor: p.paper }]}>
    {[-1, 1].map(n => {
      const first = n === -1;
      const disabled = value === a.values[first ? 0 : a.values.length - 1];
      const arrow = axis === 'time' ? first ? 'm14 5-6 7 6 7' : 'm10 5 6 7-6 7'
        : first ? 'm5 10 7 6 7-6' : 'm5 14 7-6 7 6';
      return <Pressable key={n} {...immediatePress} accessibilityRole="button"
        accessibilityLabel={first ? a.back : a.next} accessibilityState={{ disabled }}
        testID={'meeting-' + (first ? a.back : a.next).toLowerCase()} disabled={disabled}
        onPress={() => onNudge(first ? -1 : 1)}
        style={({ pressed }) => [s.arrow, first ? s.first : s.last, { backgroundColor: pressed ? p.selectBg : p.page,
          opacity: disabled ? .48 : 1 }]}>
        <Svg width={22} height={22} viewBox="0 0 24 24" aria-hidden>
          <Path d={arrow} fill="none" stroke={p.ink} strokeWidth={2.25} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </Pressable>;
    })}
    <Text accessibilityLiveRegion="polite" style={[s.axisReading, { color: p.ink }]}>
      {value === undefined ? a.label : a.label + '  ' + (axis === 'position' ? signed(value) : value) + '\u00a0' + a.unit}
    </Text>
  </View>;
}

function MeetingGraph({ step, endpoints, selected, wrong, onChoose }: {
  step: PlotStep; endpoints: MeetingDraft['endpoints']; selected?: GraphPoint;
  wrong: boolean; onChoose: (point: GraphPoint) => void;
}) {
  const { palette: p, dark } = useTheme();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const { width, height } = size;
  const colours = carrierColours(dark);
  const placing = step === 'A' || step === 'B';
  const left = 43, right = width - 27;
  const top = 33, bottom = height - 43;
  const px = (t: number) => left + t / endTime * (right - left);
  const py = (value: number) => bottom - (value - firstPosition) * (bottom - top) / (lastPosition - firstPosition);
  const tick = height >= 254 ? 16 : 14;
  const description = placing
    ? 'Position in metres against time in seconds. A starts at minus 6 metres. B starts at plus 6 metres. Plot ' + step + ' at 6 seconds.'
    : 'Position in metres against time in seconds. A’s solid line goes from minus 6 to plus 6 metres. B’s dashed line goes from plus 6 to zero metres. Both traces run from zero to 6 seconds.';

  function pick(event: GestureResponderEvent) {
    let { locationX: x, locationY: y } = event.nativeEvent;
    if (Platform.OS === 'web') {
      // RN Web sends a DOM click (also for touch) instead of an RN
      // locationX/Y. Use the actual hit plane, not an SVG child offset.
      const target = event.currentTarget;
      if (!(target instanceof HTMLElement)) return;
      const rect = target.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      type BrowserPoint = { clientX?: number; clientY?: number; pageX?: number; pageY?: number };
      const native = event.nativeEvent as BrowserPoint & { changedTouches?: ArrayLike<BrowserPoint> };
      const hit = native.changedTouches?.[0] ?? native;
      const clientX = hit.clientX ?? (hit.pageX ?? NaN) - window.scrollX;
      const clientY = hit.clientY ?? (hit.pageY ?? NaN) - window.scrollY;
      x = (clientX - rect.left) * width / rect.width;
      y = (clientY - rect.top) * height / rect.height;
    }
    if (!Number.isFinite(x) || !Number.isFinite(y) || y < top - 12 || y > bottom + 12 || x < left - 12 || x > right + 14) return;
    if (placing && x < right - (right - left) / 6) return;
    const closest = (values: readonly number[], to: number, fn: (x: number) => number) => values.reduce(
      (best, v) => Math.abs(fn(v) - to) < Math.abs(fn(best) - to) ? v : best);
    onChoose({
      time: placing ? endTime : closest(meetingTimes, x, px),
      position: closest(meetingPositions, y, py),
    });
  }
  const pointColor = wrong ? p.badText : p.ink;
  return <View accessible={false} onLayout={({ nativeEvent: { layout } }) => {
    const next = { width: Math.round(layout.width), height: Math.round(layout.height) };
    setSize(old => old.width === next.width && old.height === next.height ? old : next);
  }} style={[s.graph, { backgroundColor: p.paper }]}>
    {width > 0 && height >= 150 && <>
      <View accessibilityRole="image" accessible accessibilityLabel={description} pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width={width} height={height} viewBox={'0 0 ' + width + ' ' + height} aria-hidden>
          {placing && <Rect x={right - 14} y={top - 11} width={28} height={bottom - top + 22}
            fill={colours[step]} opacity={0.12} rx={10} />}
          {meetingPositions.map(value => <G key={value}>
            <Line x1={left} x2={right} y1={py(value)} y2={py(value)}
              stroke={value === 0 ? p.muted : p.lineStrong} strokeWidth={value === 0 ? 1.4 : 1} />
            <SvgText x={left - 8} y={py(value) + 4.5} textAnchor="end" fill={p.label}
              fontFamily={font.body} fontSize={tick}>{signed(value)}</SvgText>
          </G>)}
          {meetingTimes.map(time => <G key={time}>
            <Line x1={px(time)} x2={px(time)} y1={top} y2={bottom} stroke={p.lineStrong} />
            <SvgText x={px(time)} y={bottom + 20} textAnchor="middle" fill={p.label}
              fontFamily={font.body} fontSize={tick}>{time}</SvgText>
          </G>)}
          <SvgText x={left} y={18} fill={p.ink} fontFamily={font.bodySemi} fontSize={16}>Position (m)</SvgText>
          <SvgText x={right} y={height - 8} textAnchor="end" fill={p.ink}
            fontFamily={font.bodySemi} fontSize={16}>Time (s)</SvgText>
          {names.map(id => {
            const end = endpoints[id];
            const candidate = placing && step === id;
            return <G key={id}>
              {end !== undefined && <Line x1={left} x2={right} y1={py(carriers[id].s0)} y2={py(end)}
                stroke={colours[id]} strokeWidth={candidate ? 2 : 3} strokeLinecap="round"
                opacity={candidate ? .62 : 1} strokeDasharray={candidate ? '3 5' : id === 'B' ? '8 6' : undefined} />}
              <CarrierDot carrier={id} x={left} y={py(carriers[id].s0)} color={colours[id]} />
              <SvgText x={left + 11} y={py(carriers[id].s0) + (id === 'A' ? -8 : 17)} fill={colours[id]}
                fontFamily={font.bodyBold} fontSize={tick}>{id}</SvgText>
              {end !== undefined && <CarrierDot carrier={id} x={right} y={py(end)} color={colours[id]} />}
            </G>;
          })}
          {placing && meetingPositions.map(value => <Circle key={value} cx={right} cy={py(value)}
            r={3.5} fill={p.paper} stroke={colours[step]} strokeWidth={1.3} />)}
          {selected && <G>
            {!placing && <Path d={`M${left} ${py(selected.position)}H${px(selected.time)}V${bottom}`}
              fill="none" stroke={p.ink} strokeWidth={1.3} strokeDasharray="3 4" opacity={0.65} />}
            <Circle cx={px(selected.time)} cy={py(selected.position)} r={8} fill={p.paper} stroke={pointColor} strokeWidth={2.1} />
            <Circle cx={px(selected.time)} cy={py(selected.position)} r={3.2} fill={pointColor} />
          </G>}
        </Svg>
      </View>
      <Pressable accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
        aria-hidden tabIndex={-1} onPress={pick} testID="meeting-plot" style={StyleSheet.absoluteFill} />
      <View pointerEvents="none" aria-hidden accessibilityElementsHidden style={StyleSheet.absoluteFill}>
        {(placing ? [endTime] : meetingTimes).flatMap(time => meetingPositions.map(value => <View key={time + ':' + value}
          collapsable={false} testID={'meeting-point-' + time + '-' + value}
          style={{ position: 'absolute', left: px(time) - 1, top: py(value) - 1, width: 2, height: 2 }} />))}
      </View>
    </>}
  </View>;
}

function CarrierDot({ carrier, x, y, color }: { carrier: Carrier; x: number; y: number; color: string }) {
  return carrier === 'A' ? <Circle cx={x} cy={y} r={5} fill={color} />
    : <Path d={`M${x} ${y - 6}l6 6-6 6-6-6Z`} fill={color} />;
}

const s = StyleSheet.create({
  root: { flex: 1, minHeight: 0, width: '100%', maxWidth: 588, alignSelf: 'center', paddingHorizontal: 16,
    paddingTop: 1, paddingBottom: 8, gap: 7 },
  wideRoot: { maxWidth: 1050, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 16, flexDirection: 'row', gap: 26 },
  console: { flexBasis: 320, maxWidth: 360, minWidth: 0, justifyContent: 'center', gap: 24 },
  wideGraph: { flex: 1, minWidth: 0, paddingVertical: 6 },
  directions: { gap: 3 },
  title: { fontFamily: font.display, fontSize: 28, lineHeight: 33 },
  wideTitle: { fontSize: 38, lineHeight: 43 },
  instruction: { fontFamily: font.body, fontSize: 17, lineHeight: 21 },
  wideInstruction: { fontSize: 20, lineHeight: 25 },
  legend: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 12, rowGap: 0 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 3, minHeight: 20 },
  rate: { fontFamily: font.bodySemi, fontSize: 16, lineHeight: 22 },
  wideRate: { fontSize: 18, lineHeight: 24 },
  graph: { flex: 1, minHeight: 156, borderRadius: radius.m, overflow: 'hidden' },
  answer: { gap: 6, flexShrink: 0 },
  answerWide: { gap: 12 },
  readings: { gap: 4 },
  control: { minHeight: touch + 4, paddingVertical: 2, paddingHorizontal: 2, borderRadius: radius.m,
    justifyContent: 'center', alignItems: 'center', paddingLeft: touch + 5, paddingRight: touch + 5 },
  axisReading: { textAlign: 'center', fontFamily: font.bodySemi, fontSize: 17, lineHeight: 22 },
  arrow: { position: 'absolute', top: 2, bottom: 2, width: touch, minHeight: touch,
    alignItems: 'center', justifyContent: 'center', borderRadius: radius.s },
  first: { left: 2 },
  last: { right: 2 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  link: { minWidth: touch, minHeight: touch, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 2, flexShrink: 1 },
  linkText: { fontFamily: font.bodySemi, fontSize: 16, lineHeight: 20, textAlign: 'center' },
  checked: { flex: 1, minWidth: 96 },
  check: { flex: 1, minWidth: 96, paddingBottom: LIP, borderRadius: radius.pill },
  checkFace: { minHeight: 46, justifyContent: 'center', alignItems: 'center', paddingVertical: 3, paddingHorizontal: 8, borderRadius: radius.pill },
  checkText: { fontFamily: font.displaySemi, fontSize: 18, lineHeight: 23, textAlign: 'center' },
});
