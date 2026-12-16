import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { afterMeeting, carriers, inspectMark, meeting, railReading, type GraphPoint } from '@/physics/position-meeting';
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
  const clue = match === 'height' ? 'Right time, wrong position. Both carts are at ' + signed(meeting.position) + ' m.'
    : match === 'A' || match === 'B' ? 'Only ' + match + ' is at your mark. The carts are still apart.'
    : 'Neither cart is at your mark at this time.';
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
  if (!checked) return <Frame key="predict" footer={<MainButton label="Check prediction" disabled={!prediction} onPress={onCheck} />}>
    <View style={styles.heading}>
      <Title>One second later</Title>
      <Body>{'The carts meet at ' + meeting.time + ' s. Which cart is farther right at ' + afterMeeting + ' s?'}</Body>
    </View>
    <CrossingSliceGraph time={meeting.time} mark={mark} compact />
    <View style={styles.choices}>{(['B', 'level', 'A'] as const).map(id => <ToolButton key={id}
      label={labels[id]} selected={prediction === id} onPress={() => onPick?.(id)} />)}</View>
    <View style={styles.actions}><ToolButton label="Skip challenge" onPress={onNext} /></View>
  </Frame>;

  const right = prediction === leader;
  const reason = right ? 'A moves right as B moves left. They only share a place for an instant.'
    : prediction === 'level' ? 'Their positions matched for an instant. Their velocities didn’t.'
    : 'B moves left. After the crossing, it is to the left of A.';
  return <ExplanationReturn.Provider value="Back to the graph">
    <Frame key="evidence" footer={null} answerFooter={<VerdictFooter stage="settled" previewWhy={false} explanationDialog
      verdict={{ tone: right ? 'ok' : 'bad', title: right ? 'Correct' : 'Not quite', text: reason,
        why: 'At ' + meeting.time + ' s both carts are at ' + signed(meeting.position) + ' m. The traces have different slopes: A is moving at '
          + signed(carriers.A.u) + ' m/s and B at ' + signed(carriers.B.u) + ' m/s. One second later A is at ' + signed(finish.A)
          + ' m and B is at ' + signed(finish.B) + ' m.' }}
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
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' },
  actions: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: 9 },
});
