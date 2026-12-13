import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { bankOf } from '@/practice/bank';
import { practiceLessonIds } from '@/practice/mock-set';
import { questions, reviewBrief, reviewLine } from '@/practice/reviewBrief';
import { dayKey } from '@/session/streak';
import { useReviewHistory } from '@/practice/useReviewHistory';
import { ProgressReadError } from '@/ui/ProgressReadError';
import { useStudyClock } from '@/ui/useStudyClock';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { Folio } from '@/ui/Folio';
import { MainButton } from '@/ui/parts';

export default function ReviewDetails() {
  const now = useStudyClock();
  const { palette: p } = useTheme(),
    state = useReviewHistory();
  const brief = reviewBrief(state.memory, bankOf(practiceLessonIds(state.registeredFinished)), dayKey(now));
  const extra = brief.setSize - brief.dueInSet;
  const back = () => (router.canGoBack() ? router.back() : router.replace('/revise'));
  if (state.failed) return <ProgressReadError onRetry={state.retry} onBack={back} />;
  return (
    <Folio
      title="Review details"
      back={back}
      footer={
        state.loaded && brief.setSize > 0 ? (
          <MainButton label={`Start · ${questions(brief.setSize)}`} onPress={() => router.push('/practice/review')} />
        ) : undefined
      }
    >
      {state.loaded && (
        <View style={{ gap: 14 }}>
          <Text style={[styles.head, { color: p.ink }]}>{brief.setSize ? `${questions(brief.setSize)} in this set` : brief.kind === 'caught-up' ? 'All caught up' : reviewLine(brief)}</Text>
          {brief.kind === 'scheduled' && extra > 0 && (
            <Text style={[styles.body, { color: p.ink }]}>
              {brief.dueInSet} due, {extra} extra.
            </Text>
          )}
          {brief.topics.map((topic) => (
            <Text key={topic} style={[styles.body, { color: p.ink }]}>
              {topic}
            </Text>
          ))}
          {brief.next && <Text style={[styles.body, { color: p.muted }]}>Next review: {brief.next}.</Text>}
        </View>
      )}
    </Folio>
  );
}
const styles = StyleSheet.create({
  head: { fontFamily: font.display, fontSize: 26, lineHeight: 31 },
  body: { fontFamily: font.body, fontSize: 17, lineHeight: 24 },
});
