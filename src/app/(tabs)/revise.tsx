import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useCallback, useState } from 'react';
import { router, useFocusEffect, type Href } from 'expo-router';
import { LeafLink } from '@/ui/Folio';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ReviewCard } from '@/home/ReviewCard';
import { CONTENT_MAX } from '@/lesson/Frame';
import { bankOf } from '@/practice/bank';
import { reviewBrief } from '@/practice/reviewBrief';
import { practiceLessonIds } from '@/practice/mock-set';
import { liftStatus, type LiftRecord } from '@/practice/lift-transfer';
import { liftTransfer } from '@/session/storage';
import { dayKey } from '@/session/streak';
import { useCourseState } from '@/session/useCourseState';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { Rise } from '@/ui/motion';

export default function Revise() {
  const { palette: p } = useTheme();
  const insets = useSafeAreaInsets();
  const s = useCourseState();
  const today = dayKey(new Date());
  const [lift, setLift] = useState<LiftRecord | null>(null);
  useFocusEffect(useCallback(() => {
    let current = true;
    liftTransfer.load().then(value => { if (current) setLift(value); }).catch(() => { if (current) setLift(null); });
    return () => { current = false; };
  }, []));
  const liftStage = liftStatus(lift, Date.now());
  // Use the canonical lesson order of /practice/review, not the order they were completed.
  const bank = bankOf(practiceLessonIds(s.finished));
  const brief = reviewBrief(s.memory, bank, today);

  return (
    <View style={{ flex: 1, backgroundColor: p.page }}>
      <ScrollView
        bounces={false}
        alwaysBounceVertical={false}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 16 }]}
      >
        <View style={styles.column}>
          <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>
            Revise
          </Text>
          {s.loaded && (
            <>
              {(liftStage === 'due' || liftStage === 'checked') && <LeafLink
                label={liftStage === 'checked' ? 'Lift check results' : 'Motion transfer check'}
                detail={liftStage === 'due' ? 'A new problem to try on your own' : undefined}
                onPress={() => router.push('/pilot/braking-lift' as Href)}
              />}
              <Rise>
                <ReviewCard brief={brief} onStart={() => router.push('/practice/review')} />
              </Rise>
              <Rise delay={80}>
                <LeafLink
                  label="Practice library"
                  detail="Levels, mistakes and mock sets"
                  onPress={() => router.push('/revision-library')}
                />
              </Rise>
              <LeafLink
                label="Notebook"
                detail={s.finished.size ? `${s.finished.size} formula cards` : 'Your lesson cards'}
                onPress={() => router.push('/notebook')}
              />
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 16 },
  column: { width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center', gap: 20 },
  title: { fontFamily: font.display, fontSize: 30, lineHeight: 36 },
});
