import { useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { afterMeeting, carriers, inspectMark, meeting, railReading, type GraphPoint } from '@/physics/position-meeting';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius, touch } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { ExplanationReturn } from '@/ui/AnswerExplanation';
import { MainButton, VerdictFooter } from '@/ui/parts';
import { Frame } from '../Frame';
import { Body, Title } from '../text';
import { ToolButton } from './Controls';
import { CrossingSliceGraph, signed } from './CrossingSliceGraph';

export { carrierColours, signed } from './CrossingSliceGraph';

export function CrossingMark({ point, onRetry }: { point: GraphPoint; onRetry: () => void }) {
  const match = inspectMark(point);
  const clue = match === 'height' ? 'Right time, wrong position.'
    : match === 'A' || match === 'B' ? 'Only cart ' + match + ' is at your mark.'
    : 'Neither cart is at your mark.';
  return <ExplanationReturn.Provider value="Back to the graph">
    <Frame footer={null} answerFooter={<VerdictFooter stage="settled" previewWhy={false} explanationDialog
      verdict={{ tone: 'bad', title: 'Not quite', text: clue,
        why: match === 'height' ? 'Keep your clock reading. Both traces have the same height here. Read that shared height on the position axis and move your mark to it.'
          : 'Follow one vertical line at your chosen time. If it cuts the traces at different heights, the carts are apart. Move the mark to the point where both traces meet.' }}
      button={{ label: 'Move my mark', onPress: onRetry }} />}>
      <CrossingSliceGraph time={point.time} mark={point} />
    </Frame>
  </ExplanationReturn.Provider>;
}

type Prediction = 'A' | 'level' | 'B';
const labels: Record<Prediction, string> = { A: 'A is farther right', level: 'Still side by side', B: 'B is farther right' };
const shortLabels: Record<Prediction, string> = { A: 'A', level: 'Side by side', B: 'B' };
const choices: Prediction[] = ['B', 'level', 'A'];
const finish = railReading(afterMeeting);
const leader: Prediction = finish.A > finish.B ? 'A' : finish.B > finish.A ? 'B' : 'level';

type Props = {
  prediction?: Prediction;
  checked?: boolean;
  onPick?: (choice: Prediction) => void;
  onCheck?: () => void;
  onNext: () => void;
  mark?: GraphPoint;
};

export function CrossingPass({ prediction, checked, onPick, onCheck, onNext, mark = meeting }: Props) {
  // For a restored verdict, begin at the same observed endpoint as a fresh
  // check. Moving back to 4 s is just inspection, not another saved action.
  const [inspectTime, setInspectTime] = useState<number>();
  const time = checked ? inspectTime ?? afterMeeting : meeting.time;
  const { width, height } = useWindowDimensions();
  const compact = width <= 370 && height < 690;
  const { palette: p } = useTheme();
  if (!checked && compact) return <Frame key="predict-compact" settleOnOpen footer={
    <View style={styles.forecastFooter}>
      <Pressable accessibilityRole="button" accessibilityLabel="Skip challenge" onPress={onNext} style={styles.skip}>
        <Text style={[styles.choiceText, { color: p.muted }]}>Skip</Text>
      </Pressable>
      <View style={styles.fill}><MainButton label="Check prediction" disabled={!prediction} onPress={onCheck} /></View>
    </View>}>
    <Text accessibilityRole="header" style={[styles.forecast, { color: p.ink }]}>{'At ' + afterMeeting + ' s, who is farther right?'}</Text>
    <CrossingSliceGraph time={meeting.time} mark={mark} compact graphOnly />
    <View style={styles.forecastOptions}>{choices.map(id => <Pressable key={id} accessibilityRole="button"
      accessibilityLabel={labels[id]} accessibilityState={{ selected: prediction === id }} aria-pressed={prediction === id}
      onPress={() => onPick?.(id)}
      style={({ pressed }) => [styles.choice, { borderColor: prediction === id ? p.forceText : p.lineStrong,
        backgroundColor: prediction === id || pressed ? p.selectBg : p.page }]}>
      <Text style={[styles.choiceText, { color: prediction === id ? p.forceText : p.ink }]}>{shortLabels[id]}</Text>
    </Pressable>)}</View>
  </Frame>;
  if (!checked) return <Frame key="predict" footer={<MainButton label="Check prediction" disabled={!prediction} onPress={onCheck} />}>
    <View style={styles.heading}>
      <Title>One second later</Title>
      <Body>{'The carts meet at ' + meeting.time + ' s. Which cart is farther right at ' + afterMeeting + ' s?'}</Body>
    </View>
    <CrossingSliceGraph time={meeting.time} mark={mark} compact />
    <View style={styles.choices}>{choices.map(id => <ToolButton key={id}
      label={labels[id]} toggle selected={prediction === id} onPress={() => onPick?.(id)} />)}</View>
    <View style={styles.actions}><ToolButton label="Skip challenge" onPress={onNext} /></View>
  </Frame>;

  const right = prediction === leader;
  const reason = right ? (compact ? 'A right, B left.' : 'A moves right. B moves left.')
    : prediction === 'level' ? (compact ? 'They move apart.' : 'They only meet at 4 s.')
    : (compact ? 'A is ahead.' : 'After the crossing, B moves left of A.');
  return <ExplanationReturn.Provider value="Back to the graph">
    <Frame key="evidence" settleOnOpen footer={null} answerFooter={<VerdictFooter condense={compact} stage="settled" previewWhy={false} explanationDialog
      verdict={{ tone: right ? 'ok' : 'bad', title: right ? 'Correct' : 'Not quite', text: reason,
        why: 'Slope is velocity: A ' + signed(carriers.A.u) + ' m/s, B ' + signed(carriers.B.u) + ' m/s. At ' + meeting.time
          + ' s both are at ' + signed(meeting.position) + ' m. At ' + afterMeeting + ' s, A is at ' + signed(finish.A)
          + ' m and B at ' + signed(finish.B) + ' m.' }}
      button={{ label: 'Continue', onPress: onNext }} />}>
      <View style={styles.inspection}>
        <CrossingSliceGraph time={time} mark={mark} />
        <View style={styles.actions}>{[meeting.time, afterMeeting].map(t => <ToolButton key={t} selected={t === time} toggle
          label={t + ' s'} onPress={() => { feedback.pick(); setInspectTime(t); }} />)}</View>
      </View>
    </Frame>
  </ExplanationReturn.Provider>;
}

const styles = StyleSheet.create({
  inspection: { gap: 7 }, heading: { gap: 5 },
  forecast: { fontFamily: font.display, fontSize: 24, lineHeight: 29, textAlign: 'center' },
  forecastFooter: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  forecastOptions: { flexDirection: 'row', gap: 7 },
  fill: { flex: 1, minWidth: 0 },
  skip: { minHeight: touch, minWidth: 44, alignItems: 'center', justifyContent: 'center' },
  choice: { flexGrow: 1, minWidth: 44, minHeight: touch, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderRadius: radius.m, paddingHorizontal: 8, paddingVertical: 6 },
  choiceText: { fontFamily: font.bodySemi, fontSize: 16, lineHeight: 21, textAlign: 'center' },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' },
  actions: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: 9 },
});
