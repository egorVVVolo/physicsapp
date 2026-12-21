import { useEffect, useRef, type ComponentRef, type Dispatch } from 'react';
import { Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Line, Path, Text as SvgText } from 'react-native-svg';
import { Frame } from '@/lesson/Frame';
import { Body, Prompt, Title } from '@/lesson/text';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { MainButton } from '@/ui/parts';
import { LessonRadio } from '@/ui/LessonRadio';
import { RadioGroup } from '@/ui/RadioGroup';
import { CLINIC, type ClinicAction, type ClinicState } from './step-clinic';

type Pulse = typeof CLINIC.diagnose.pulses[number];

/** Same vertical and time scales in both transfer plots; the areas compare directly. */
function PulsePlot({ pulse, width, maxForce, end, compare, rectangle, letter }: {
  pulse: Pulse; width: number; maxForce: number; end: number; compare: boolean; rectangle: boolean; letter?: string;
}) {
  const { palette: p } = useTheme();
  const base = 62;
  const left = compare ? 22 : 32;
  const right = width - (compare ? 36 : 48);
  const x = (t: number) => left + (t / end) * (right - left);
  const y = (f: number) => base - (f / maxForce) * 48;
  const peak = Math.max(...pulse.points.map(([, f]) => f));
  const trace = pulse.points.map(([t, f], i) => (i ? 'L' : 'M') + x(t) + ' ' + y(f)).join(' ');
  return <View style={[s.plot, { backgroundColor: p.paper }]} accessibilityRole="image" accessibilityLabel={pulse.label + ' The net force acts to the right.'}>
    <Svg width="100%" height={87} viewBox={`0 0 ${width} 87`} aria-hidden>
      <Path d={`${trace} L${right} ${base} H${left} Z`} fill={p.selectBg}/>
      {rectangle && <Path d={`M${left} ${base} V${y(peak)} H${right} V${base}`} fill="none" stroke={p.muted} strokeWidth={1.5} strokeDasharray="4 4"/>}
      <Path d={`M${left} 8 V${base} H${right + 10}`} fill="none" stroke={p.muted} strokeWidth={1.5}/>
      <Line x1={left} y1={y(peak)} x2={right} y2={y(peak)} stroke={p.lineStrong} strokeWidth={1} strokeDasharray="2 4"/>
      <Path d={trace} stroke={p.force} strokeWidth={3} strokeLinejoin="round" fill="none"/>
      <Line x1={right} y1={base} x2={right} y2={base + 4} stroke={p.muted} strokeWidth={1.5}/>
      <SvgText x={left - 7} y={y(peak) + 5} fill={p.forceText} fontSize={16} textAnchor="end">{peak}</SvgText>
      <SvgText x={left} y={82} fill={p.ink} fontSize={15} textAnchor="middle">0</SvgText>
      <SvgText x={right} y={82} fill={p.ink} fontSize={15} textAnchor="middle">{end.toFixed(2)}</SvgText>
      {letter && <SvgText x={width - 10} y={18} fill={p.ink} fontSize={18} fontWeight="bold" textAnchor="end">{letter}</SvgText>}
    </Svg>
  </View>;
}

function Evidence({ pulses, highlight }: { pulses: readonly Pulse[]; highlight: boolean }) {
  const { palette: p } = useTheme();
  const { width } = useWindowDimensions();
  const compare = pulses.length > 1;
  const groupWidth = Math.max(186, Math.min(484, width - 36));
  const pw = (groupWidth - (compare ? 10 : 0)) / pulses.length;
  return <View style={s.chart} testID="step-clinic-plot">
      <View style={s.axisLabels}>
        <Text style={[s.axis, { color: p.ink }]}>Rightward net force (N)</Text>
        <Text style={[s.axis, { color: p.muted }]}>Time (s)</Text>
      </View>
      <View style={s.plots}>
        {pulses.map((pulse, i) => <PulsePlot key={i} pulse={pulse} width={pw}
          compare={compare} maxForce={compare ? 6 : 8} end={compare ? 0.4 : 0.5}
          rectangle={highlight} letter={compare ? (i ? 'B' : 'A') : undefined}/>)}
      </View>
  </View>;
}

export function StepClinic({ state, dispatch, onDone }: {
  state: ClinicState; dispatch: Dispatch<ClinicAction>; onDone: () => void;
}) {
  const { palette: p } = useTheme();
  const focus = useRef<ComponentRef<typeof View>>(null);
  const checked = state.checked;
  const { page, choice } = state;

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    // Once a check replaces its controls, move keyboard focus to the new
    // question or result. Don't take it from someone already using a control.
    const timer = setTimeout(() => {
      if (document.activeElement === document.body && focus.current instanceof HTMLElement
        && focus.current.getBoundingClientRect().height > 0) focus.current.focus({ preventScroll: true });
    }, 205);
    return () => clearTimeout(timer);
  }, [page, checked]);

  if (page === 'done') return <Frame key="done" center stillContent settleOnOpen
    footer={<MainButton label="Back to Tutor" onPress={onDone}/>}>
    <View ref={focus} tabIndex={Platform.OS === 'web' ? -1 : undefined} style={s.result} testID="step-clinic-done">
      <Title>Look for the first wrong step</Title>
      <Body>You used the area under two different net force pulses to find the change in momentum.</Body>
      <Body style={[s.setup,{color:p.muted}]}>This example is free. A future subscription could add more guided problems and new practice cases.</Body>
    </View>
  </Frame>;

  const question = CLINIC[page];
  const selection = choice === null ? null : question.options[choice];
  const result = checked && selection ? (selection.correct ? 'correct' : 'incorrect') : undefined;
  const button = !result ? 'Check' : result === 'incorrect' ? 'Try again'
    : page === 'diagnose' ? 'Fix line 2' : page === 'repair' ? 'Try another pulse' : 'Finish';
  const action = () => {
    if (result) {
      dispatch({ kind: 'next' });
      return;
    }
    if (!selection) return;
    if (selection.correct) feedback.right();
    else feedback.wrong();
    dispatch({ kind: 'submit' });
  };

  return <Frame key={`${page}/${!!result}`} center stillContent settleOnOpen
    footer={<MainButton label={button} resultStatus={result} disabled={selection === null} onPress={action}/>}>
    <Evidence pulses={question.pulses} highlight={page === 'repair' && result === 'correct'}/>
    <View ref={focus} tabIndex={Platform.OS === 'web' ? -1 : undefined} style={s.question} testID={`step-clinic-${page}`}>
      {result ? <View accessibilityLiveRegion="polite" style={s.result} testID="step-clinic-reason">
        <Prompt compact>{page === 'diagnose' ? `Line ${(choice ?? 0) + 1}: ${selection!.label}` : selection!.label}</Prompt>
        <Body>{selection!.reason}</Body>
      </View> : <>
        <Prompt compact>{question.prompt}</Prompt>
        <RadioGroup accessibilityLabel={question.prompt} style={s.options}>
          {question.options.map((option, i) => <LessonRadio key={option.label}
            accessibilityLabel={option.spoken ?? option.label} accessibilityState={{checked: choice === i}}
            onPress={() => { dispatch({ kind: 'choose', index: i }); feedback.pick(); }}
            style={({pressed})=>[s.option, { borderColor: choice === i ? p.select : p.line,
              backgroundColor: choice === i || pressed ? p.selectBg : p.page } ]}>
            {page === 'diagnose' && <Text aria-hidden style={[s.ordinal, { color: p.forceText }]}>{i + 1}</Text>}
            <Text style={[s.optionLabel, { color: p.ink }]}>{option.label}</Text>
          </LessonRadio>)}
        </RadioGroup>
      </>}
    </View>
  </Frame>;
}

const s = StyleSheet.create({
  setup: { fontSize: 17, lineHeight: 23 },
  chart: { width: '100%', maxWidth: 484, alignSelf: 'center', gap: 4 },
  axisLabels: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 10 },
  axis: { fontFamily: font.bodySemi, fontSize: 16, lineHeight: 20 },
  plots: { flexDirection: 'row', gap: 10 },
  plot: { flex: 1, minWidth: 0, borderRadius: 12, overflow: 'hidden' },
  question: { gap: 8 },
  options: { gap: 6 },
  option: { minHeight: 48, paddingVertical: 6, paddingHorizontal: 10, borderWidth: 1, borderRadius: 12, flexDirection: 'row', gap: 8, alignItems: 'center' },
  ordinal: { fontFamily: font.bodySemi, fontSize: 16, lineHeight: 21, minWidth: 14, textAlign: 'center' },
  optionLabel: { fontFamily: font.bodySemi, fontSize: 17, lineHeight: 22, flex: 1 },
  result: { gap: 8 },
});
