// The daily summary in Revise: the schedule and the next short set are not the same count.
import { StyleSheet, Text, View } from 'react-native';
import { Puck } from '@/figures/Puck';
import { questions, type ReviewBrief } from '@/practice/reviewBrief';
import { useTheme } from '@/theme/ThemeContext';
import { courseBlue, font } from '@/theme/tokens';
import { MainButton } from '@/ui/parts';

export function ReviewCard({ brief, onStart }: { brief: ReviewBrief; onStart: () => void }) {
  const { palette: p, level } = useTheme();
  const c = level(courseBlue);
  const scheduled = brief.kind === 'scheduled';
  const open = scheduled || brief.kind === 'optional';
  const title = brief.kind === 'empty' ? 'Nothing to review yet'
    : scheduled ? `${questions(brief.due)} due today`
    : brief.kind === 'optional' ? 'Nothing due today' : 'All caught up';
  const extraQuestions = brief.setSize - brief.dueInSet;
  const note = brief.kind === 'empty' ? 'Finish a lesson and its questions come back here to keep them fresh.'
    : scheduled ? extraQuestions > 0 ? `In this set: ${brief.dueInSet} due, ${extraQuestions} extra.` : `Start with ${questions(brief.setSize)}.`
    : brief.kind === 'optional' ? `${questions(brief.setSize)} ready for extra practice.`
    : brief.next ? null : 'New questions appear as you finish lessons.';
  const extra = brief.topics.length - 2;
  const topics = brief.topics.slice(0, 2).join(' · ') + (extra > 0 ? ` · ${extra} more` : '');

  return (
    <View style={[styles.lipWrap, { backgroundColor: open ? c.main : p.lineStrong }]}>
      <View style={[styles.card, { backgroundColor: p.page, borderColor: open ? c.main : p.line }]}>
        <Text style={[styles.label, { color: open ? c.text : p.label }]}>TODAY’S REVIEW</Text>
        <Text accessibilityRole="header" style={[styles.big, { color: p.ink }]}>{title}</Text>
        {note && <Text style={[styles.line, { color: p.muted }]}>{note}</Text>}
        {open && (
          <>
            {topics && <Text style={[styles.topics, { color: p.ink }]}>{topics}</Text>}
            <View style={styles.pucks} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              {Array.from({ length: brief.setSize }, (_, i) => <Puck key={i} size={22} state="open" color={courseBlue} />)}
            </View>
            <MainButton label={scheduled ? 'Start review' : 'Start extra practice'} onPress={onStart} tone="level" color={courseBlue} />
          </>
        )}
        {brief.next && <Text style={[styles.next, { color: p.muted }]}>Next scheduled: {brief.next}.</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  lipWrap: { borderRadius: 22, paddingBottom: 5 },
  card: { borderWidth: 2, borderRadius: 22, padding: 18, gap: 10 },
  label: { fontFamily: font.mono, fontSize: 11, letterSpacing: 0.8 },
  big: { fontFamily: font.display, fontSize: 26, lineHeight: 32 },
  line: { fontFamily: font.bodyMedium, fontSize: 15, lineHeight: 21 },
  topics: { fontFamily: font.bodyMedium, fontSize: 14, lineHeight: 20 },
  pucks: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  next: { fontFamily: font.body, fontSize: 14, lineHeight: 20 },
});
