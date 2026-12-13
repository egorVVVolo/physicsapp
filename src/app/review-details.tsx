import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { bankOf } from '@/practice/bank';
import { practiceLessonIds } from '@/practice/mock-set';
import { questions, reviewLine, reviewSelection, reviewTiming } from '@/practice/reviewBrief';
import { ReviewLead } from '@/practice/ReviewLead';
import { dayKey } from '@/session/streak';
import { useReviewHistory } from '@/practice/useReviewHistory';
import { ProgressReadError } from '@/ui/ProgressReadError';
import { useStudyClock } from '@/ui/useStudyClock';
import { useTheme } from '@/theme/ThemeContext';
import { courseBlue, font } from '@/theme/tokens';
import { Folio, useLeafSize } from '@/ui/Folio';
import { LessonArtwork } from '@/ui/LessonArtwork';
import { MainButton } from '@/ui/parts';

export default function ReviewDetails() {
  const now = useStudyClock();
  const { palette: p } = useTheme(),
    state = useReviewHistory();
  const { short } = useLeafSize();
  const { brief, groups } = reviewSelection(state.memory, bankOf(practiceLessonIds(state.registeredFinished)), dayKey(now));
  const timing = reviewTiming(brief);
  const extra = brief.setSize - brief.dueInSet;
  const first = brief.kind === 'empty';
  const back = () => (router.canGoBack() ? router.back() : router.replace('/revise'));
  if (state.failed) return <ProgressReadError onRetry={state.retry} onBack={back} />;
  if (!state.loaded) return <Folio title="Review details" back={back}>{null}</Folio>;
  if (!brief.setSize) {
    return (
      <Folio title="Review details" back={back}
        footer={<MainButton label={first ? 'Go to Learn' : 'Go to Practice'} tone="level" color={courseBlue}
          onPress={() => router.replace(first ? '/learn?level=motion' : '/revise')} />}>
        <ReviewLead lessonId={first ? 'average-speed' : undefined}
          title={first ? reviewLine(brief) : 'All caught up'}
          detail={first ? 'You can review questions from each lesson you finish.' : timing ?? 'Choose a level for extra practice.'} />
      </Folio>
    );
  }
  const title = `${questions(brief.setSize)} in this set`;
  const mixed = brief.kind === 'scheduled' && extra > 0 ? `${brief.dueInSet} due, ${extra} extra` : null;
  return (
    <Folio title="Review details" back={back}
      footer={<MainButton label={`Start · ${questions(brief.setSize)}`} tone="level" color={courseBlue}
        onPress={() => router.push('/practice/review')} />}>
      {groups.length === 1
        ? <ReviewLead lessonId={groups[0].id} title={title} detail={[groups[0].title, mixed, timing].filter(Boolean).join('\n')} />
        : <View style={{ gap: short ? 8 : 18 }}>
          <Text accessibilityRole="header" style={[styles.head, { color: p.ink }]}>{title}</Text>
          {!!mixed && <Text style={[styles.body, { color: p.muted }]}>{mixed}</Text>}
          {groups.map(group => <View key={group.id} accessible accessibilityLabel={`${group.title}. ${questions(group.count)}`}
            style={[styles.row, { borderTopColor: p.line, paddingTop: short ? 6 : 12 }]}>
            <View style={{ width: short ? 50 : 72, height: short ? 36 : 52 }}><LessonArtwork lessonId={group.id} /></View>
            <Text style={[styles.topic, { color: p.ink }]}>{group.title}</Text>
            <Text style={[styles.body, { color: p.muted }]}>×{group.count}</Text>
          </View>)}
          {!!timing && <Text style={[styles.body, { color: p.muted }]}>{timing}</Text>}
        </View>}
    </Folio>
  );
}
const styles = StyleSheet.create({
  head: { fontFamily: font.display, fontSize: 26, lineHeight: 31 },
  body: { fontFamily: font.body, fontSize: 17, lineHeight: 24 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: StyleSheet.hairlineWidth },
  topic: { flex: 1, fontFamily: font.bodySemi, fontSize: 17, lineHeight: 22 },
});
