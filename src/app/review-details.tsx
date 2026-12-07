import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { bankOf } from '@/practice/bank';
import { practiceLessonIds } from '@/practice/mock-set';
import { questions, reviewBrief } from '@/practice/reviewBrief';
import { dayKey } from '@/session/streak';
import { useCourseState } from '@/session/useCourseState';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { Folio } from '@/ui/Folio';
import { MainButton } from '@/ui/parts';

export default function ReviewDetails() {
  const { palette: p } = useTheme(),
    state = useCourseState();
  const brief = reviewBrief(state.memory, bankOf(practiceLessonIds(state.finished)), dayKey(new Date()));
  const extra = brief.setSize - brief.dueInSet;
  const back = () => (router.canGoBack() ? router.back() : router.replace('/revise'));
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
          <Text style={[styles.head, { color: p.ink }]}>{questions(brief.setSize)} in this set</Text>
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
          {brief.next && <Text style={[styles.body, { color: p.muted }]}>Next scheduled: {brief.next}.</Text>}
        </View>
      )}
    </Folio>
  );
}
const styles = StyleSheet.create({
  head: { fontFamily: font.display, fontSize: 26, lineHeight: 31 },
  body: { fontFamily: font.body, fontSize: 17, lineHeight: 24 },
});
