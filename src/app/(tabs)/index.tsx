// Home: what to do today, and nothing else. A greeting with the momentum chip, the next lesson standing open on the
// page (its 3D drawing takes all the height that is left) and a quiet row with today's review. The week, the levels
// and the exam countdown are in Me; the notebook is in Revise. The blocks rise in once per app start.
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NextLesson } from '@/home/NextLesson';
import { Greeting } from '@/home/parts';
import { ReviewRow } from '@/home/ReviewRow';
import { bankOf } from '@/practice/bank';
import { nextReviewDay, nextStep, pickReview } from '@/practice/memory';
import { nextInputOf } from '@/practice/next';
import { whenText } from '@/practice/review';
import { CONTENT_MAX } from '@/lesson/Frame';
import { MomentumSheet } from '@/map/Momentum';
import { nextLessonId } from '@/session/progress';
import { dayKey } from '@/session/streak';
import { useCourseState } from '@/session/useCourseState';
import { useTheme } from '@/theme/ThemeContext';
import { Rise } from '@/ui/motion';

let risen = false; // the blocks rise in only the first time Home is shown after the app starts

export default function Home() {
  const { palette: p } = useTheme();
  const insets = useSafeAreaInsets();
  const s = useCourseState();
  const [momentum, setMomentum] = useState(false);
  const [rise] = useState(() => !risen);
  if (s.loaded) risen = true;
  const now = new Date();
  const next = nextLessonId(s.finished);
  const today = dayKey(now);
  const bank = bankOf(s.finished);
  // what today's review would play: the due questions, or questions not practised since their lesson
  const due = pickReview(s.memory, bank, today).length;
  const nd = nextReviewDay(s.memory, bank, today);
  // the memory model's one thing to do now: when it is practice, that row comes first, with its reason
  const step = nextStep(nextInputOf({ mem: s.memory, finished: s.finished, started: s.started, lastRuns: s.lastRuns }, today), today);
  const first =
    step.kind === 'review' ? { title: `Review first · ${step.items.length} ${step.items.length === 1 ? 'question' : 'questions'}`, reason: step.reason }
    : step.kind === 'practise' ? { title: `Practise first · ${step.items.length} ${step.items.length === 1 ? 'question' : 'questions'}`, reason: step.reason }
    : undefined;
  const review = (
    <ReviewRow
      key="review"
      due={due}
      minutes={Math.max(1, Math.ceil(Math.min(due, 5) * 0.6))}
      next={nd ? whenText(nd.day, today) : null}
      empty={s.finished.size === 0}
      first={first}
      onStart={() => router.push(step.kind === 'practise' ? '/practice/next' : '/practice/review')}
    />
  );
  const hero = <NextLesson key="next" lessonId={next} saved={next ? s.saved[next] : undefined} onStart={() => next && router.push(`/lesson/${next}`)} />;
  const blocks = [<Greeting key="greet" now={now} streak={s.streak} onMomentum={() => setMomentum(true)} />, ...(first ? [review, hero] : [hero, review])];
  // the open lesson stretches over the height the other blocks leave
  const grows = (b: (typeof blocks)[number]) => (b === hero && next ? styles.grow : undefined);

  return (
    <View style={{ flex: 1, backgroundColor: p.page }}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 16 }]}>
        <View style={styles.column}>
          {s.loaded &&
            blocks.map((b, i) =>
              rise ? (
                <Rise key={b.key} delay={i * 90} style={grows(b)}>
                  {b}
                </Rise>
              ) : (
                <View key={b.key} style={grows(b)}>
                  {b}
                </View>
              ),
            )}
        </View>
      </ScrollView>
      {momentum && <MomentumSheet streak={s.streak} onClose={() => setMomentum(false)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: 20, paddingBottom: 16 },
  column: { flexGrow: 1, width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center', gap: 16 },
  grow: { flexGrow: 1 },
});
