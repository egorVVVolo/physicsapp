// A receipt for checked answers only. A multi-part card counts once on the
// progress rail but each part has its own outcome, so spell that out here.
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { CONTENT_MAX } from '@/lesson/Frame';
import type { Outcome } from '@/session/logic';
import { useTheme } from '@/theme/ThemeContext';
import { courseBlue, font, reward } from '@/theme/tokens';
import { Rise } from '@/ui/motion';
import { MainButton, PillButton } from '@/ui/parts';
import type { checkedSet } from './checked-set';
import { questions } from './reviewBrief';

export type PracticeReceipt = Pick<ReturnType<typeof checkedSet>, 'outcomes' | 'marks' | 'marked' | 'examParts' | 'unchecked'> & {
  reviewLine: string;
  selfMarked: number;
};
type Props = PracticeReceipt & {
  title: string; onDone: () => void;
  nextAction?: { label: string; onPress: () => void };
};

const labels = { independent: 'right first time', assisted: 'partial credit or help', revealed: 'not correct' };

/** A check, half disc or dash is readable without relying on colour. */
function Stamp({ outcome, size }: { outcome: Outcome; size: number }) {
  const { palette: p, level } = useTheme();
  const blue = level(courseBlue);
  const own = outcome === 'independent';
  const half = outcome === 'assisted';
  return (
    <Svg width={size} height={size} viewBox="0 0 42 42" aria-hidden>
      <Circle cx={21} cy={22} r={19} fill={own ? reward.lip : half ? blue.side : p.lineStrong} />
      <Circle cx={21} cy={19.5} r={19} fill={own ? reward.face : half ? p.selectBg : p.disabled} />
      {half && <Path d="M21 0.5a19 19 0 0 0 0 38z" fill={blue.face} />}
      {own && <Path d="M7 14a15 15 0 0 1 11-9" fill="none" stroke={reward.pale} strokeWidth={2} strokeLinecap="round" />}
      {!half && <Path d={own ? 'M12 20l6 6 12-13' : 'M14 20h14'} fill="none"
        stroke={own ? reward.on : p.muted} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />}
    </Svg>
  );
}

const markedLabels = { independent: 'met the mark point', assisted: 'partial credit or help', revealed: 'missed the mark point' };
const selfAssessment = 'Written explanations are self-assessed.';

function AnswerStrip({ outcomes, selfMarked }: { outcomes: Outcome[]; selfMarked: number }) {
  const { width } = useWindowDimensions();
  const available = Math.min(width - 40, CONTENT_MAX);
  const gap = 6;
  const rows = Math.ceil(outcomes.length / Math.max(1, Math.floor((available + gap) / 38)));
  const count = Math.ceil(outcomes.length / Math.max(1, rows));
  const size = outcomes.length === 1 ? 84 : Math.min(46, Math.floor((available + gap) / Math.max(1, count)) - gap);
  const words = selfMarked === outcomes.length ? markedLabels : labels;
  const summary = outcomes.map((o, i) => (i + 1) + ': ' + words[o]).join('. ');
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={summary + (selfMarked > 0 ? '. ' + selfAssessment : '')}
      style={[styles.strip, { gap, maxWidth: count * (size + gap) - gap }]}>
      {outcomes.map((outcome, i) => <Rise key={i} delay={i * 22}>
        <Stamp size={size} outcome={outcome} />
      </Rise>)}
    </View>
  );
}

export function PracticeSummary({ title, outcomes, marks, marked, examParts, reviewLine, unchecked, selfMarked, onDone, nextAction }: Props) {
  const { palette: p, level } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const right = outcomes.filter(o => o === 'independent').length;
  const partial = outcomes.filter(o => o === 'assisted').length;
  const missed = outcomes.length - right - partial;
  const resultLabel = selfMarked > 0 && selfMarked === outcomes.length ? 'met the mark point' : 'right first time';
  const detail = [partial && partial + ' partial', missed && missed + ' to revisit'].filter(Boolean).join(' · ');
  // A one-mark retry already shows the same score in the heading.
  const showMarks = marks && (outcomes.length > 1 || marks[1] > 1 || marks[0] !== right);
  const ordinary = outcomes.length - examParts;
  const parts = [ordinary && questions(ordinary), examParts + (examParts === 1 ? ' exam part' : ' exam parts')].filter(Boolean).join(' + ');
  return (
    <View testID="practice-summary" style={[styles.root, { backgroundColor: p.page, paddingTop: insets.top, paddingBottom: insets.bottom + 16 }]}>
      <ScrollView bounces={false} alwaysBounceVertical={false} contentContainerStyle={styles.center}>
        <View style={[styles.column, { gap: height < 670 ? 12 : 22 }]}>
          <Text style={[styles.label, { color: level(courseBlue).text }]}>{title}</Text>
          <AnswerStrip outcomes={outcomes} selfMarked={selfMarked} />
          <View style={styles.group}>
            <Text accessibilityRole="header" style={[styles.big, { color: p.ink, maxWidth: outcomes.length < 10 ? 208 : 242 }]}>
              {right} of {outcomes.length} {resultLabel}
            </Text>
            {selfMarked > 0 && <Text style={[styles.line, { color: p.muted }]}>{selfAssessment}</Text>}
            {examParts > 0 && <Text style={[styles.line, { color: p.muted }]}>{parts}</Text>}
            {!!detail && <Text style={[styles.line, { color: p.muted }]}>{detail}</Text>}
          </View>
          <View style={styles.group}>
            {showMarks && <Text style={[styles.score, { color: p.ink }]}>
              {marks[0]} of {marks[1]} {marks[1] === 1 ? 'mark' : 'marks'}
              {marked < outcomes.length && <Text style={[styles.line, { color: p.muted }]}> on scored items</Text>}
            </Text>}
            {unchecked > 0 && <Text style={[styles.line, { color: p.muted }]}>{unchecked} unanswered · not scored</Text>}
            <Text style={[styles.line, { color: p.muted }]}>{reviewLine}</Text>
          </View>
        </View>
      </ScrollView>
      <View style={[styles.column, styles.actions]}>
        {nextAction && <PillButton label={nextAction.label} bg={p.pillBg} color={p.ink} onPress={nextAction.onPress} />}
        <MainButton label="Done" onPress={onDone} tone="level" color={courseBlue} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 20 },
  center: { flexGrow: 1, justifyContent: 'center', paddingVertical: 16 },
  column: { width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center' },
  actions: { gap: 12, paddingTop: 6 },
  group: { gap: 6, alignItems: 'center' },
  label: { fontFamily: font.bodySemi, fontSize: 17, lineHeight: 23, textAlign: 'center' },
  big: { fontFamily: font.display, fontSize: 30, lineHeight: 36, textAlign: 'center' },
  strip: { flexDirection: 'row', flexWrap: 'wrap', alignSelf: 'center', justifyContent: 'center' },
  line: { fontFamily: font.body, fontSize: 17, lineHeight: 23, textAlign: 'center' },
  score: { fontFamily: font.displaySemi, fontSize: 20, lineHeight: 26, textAlign: 'center' },
});
