// The daily summary in Revise: start with today and one action. Open details for the first set and schedule.
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { uiIcon } from '@/art/uiIcons';
import { questions, type ReviewBrief } from '@/practice/reviewBrief';
import { useTheme } from '@/theme/ThemeContext';
import { courseBlue, font } from '@/theme/tokens';
import { Art } from '@/ui/Art';
import { MainButton } from '@/ui/parts';

export function ReviewCard({ brief, onStart }: { brief: ReviewBrief; onStart: () => void }) {
  const { palette: p, level } = useTheme();
  const [expanded, setExpanded] = useState(false);
  const c = level(courseBlue);
  const scheduled = brief.kind === 'scheduled';
  const open = scheduled || brief.kind === 'optional';
  const title = brief.kind === 'empty' ? 'Nothing to review yet'
    : scheduled ? `${questions(brief.due)} due today`
    : 'Nothing due today';
  const extrasInSet = brief.setSize - brief.dueInSet;
  const mixed = scheduled && extrasInSet > 0;
  const hasDetails = open && (mixed || brief.topics.length > 0 || !!brief.next);
  const start = scheduled ? `Start review · ${questions(brief.setSize)}` : `Practise ${questions(brief.setSize)}`;
  const next = brief.next ? `Next scheduled: ${brief.next}.` : null;

  return (
    <View style={[styles.lipWrap, { backgroundColor: open ? c.main : p.lineStrong }]}>
      <View style={[styles.card, { backgroundColor: p.page, borderColor: open ? c.main : p.line }]}>
        <Text accessibilityRole="header" style={[styles.big, { color: p.ink }]}>{title}</Text>
        {open ? <MainButton label={start} onPress={onStart} tone="level" color={courseBlue} />
          : <Text style={[styles.line, { color: p.muted }]}>{next ?? 'Finish a lesson to add its review questions.'}</Text>}
        {hasDetails && <View style={[styles.disclosure, { borderTopColor: p.line }]}>
          <Pressable onPress={() => setExpanded(!expanded)} accessibilityRole="button" aria-expanded={expanded}
            accessibilityState={{ expanded }} style={({ pressed }) => [styles.toggle, { opacity: pressed ? 0.7 : 1 }]}>
            <Text style={[styles.toggleLabel, { color: c.text }]}>Review details</Text>
            <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ transform: [{ rotate: expanded ? '-90deg' : '90deg' }] }}>
              <Art xml={uiIcon('forward')} width={16} color={c.text} />
            </View>
          </Pressable>
          {expanded && <View style={styles.details}>
            {mixed && <Text style={[styles.line, { color: p.ink }]}>First set: {brief.dueInSet} due, {extrasInSet} extra.</Text>}
            {!!brief.topics.length && <Text style={[styles.line, { color: p.ink }]}>In this set: {brief.topics.join(' · ')}.</Text>}
            {next && <Text style={[styles.line, { color: p.muted }]}>{next}</Text>}
          </View>}
        </View>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  lipWrap: { borderRadius: 22, paddingBottom: 5 },
  card: { borderWidth: 2, borderRadius: 22, paddingHorizontal: 18, paddingTop: 16, paddingBottom: 12, gap: 10 },
  big: { fontFamily: font.display, fontSize: 26, lineHeight: 32 },
  line: { fontFamily: font.body, fontSize: 15, lineHeight: 21 },
  disclosure: { borderTopWidth: StyleSheet.hairlineWidth },
  toggle: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: 6 },
  toggleLabel: { fontFamily: font.bodySemi, fontSize: 15, lineHeight: 21, flexShrink: 1 },
  details: { gap: 6, paddingBottom: 4 },
});
