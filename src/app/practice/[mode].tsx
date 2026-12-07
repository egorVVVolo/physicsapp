// /practice/<mode>: review (today's due questions), next (the questions Home's next step asks for: a weak spot or the
// shaky questions of the last lesson), level-<id> (6 from that level), mistakes (up to 8 whose last answer was not
// right first time), mock (10 from finished lessons, weakest first, and an exam card at the end), topic-<lessonId> (the
// questions of that "Worth a look" card on Me). Every set is mixed across lessons. The answers update the memory model (src/practice/memory.ts), and the day counts for the streak.
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { course } from '@/content/course';
import { bankOf, examCardsOf } from '@/practice/bank';
import { focusTopics } from '@/practice/focus';
import { motionTransfer, transferModes } from '@/practice/motion-transfer';
import { PracticePlayer } from '@/practice/PracticePlayer';
import { checkedSet, practiceReviewLine, type PracticeItem, type PracticeResult } from '@/practice/checked-set';
import { PracticeSummary } from '@/practice/PracticeSummary';
import { mistakeItems, nextStep, pickReview, pickWeighted, recordAnswers, slipsOfPractice } from '@/practice/memory';
import type { Outcome } from '@/session/logic';
import { nextInputOf } from '@/practice/next';
import { readyRefs } from '@/session/progress';
import { loadFinishedLessons, loadMemory, loadRuns, recordFinishedDay, saveMemory } from '@/session/storage';
import { dayKey } from '@/session/streak';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { MainButton } from '@/ui/parts';

const shuffle = <T,>(xs: T[]): T[] => xs.map((x) => [Math.random(), x] as const).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
const MOCK_SET = 10;
const LEVEL_SET = 6;

function titleOf(mode: string): string {
  if (mode.startsWith('transfer-')) return 'Similar problem';
  if (mode === 'review') return "Today's review";
  if (mode === 'mistakes') return 'Your mistakes';
  if (mode === 'next' || mode.startsWith('topic-')) return 'Practice';
  if (mode === 'mock') return 'Mock set';
  const level = course.levels.find((l) => `level-${l.id}` === mode);
  return level ? `Practise ${level.title}` : 'Practice';
}

export function generateStaticParams() {
  const modes=['review','mistakes','next','mock', ...transferModes, ...course.levels.map(l=>'level-'+l.id), ...course.levels.flatMap(l=>l.lessons.map(r=>'topic-'+r.id))];
  return modes.map(mode=>({mode}));
}
export default function PracticeRoute() {
  const { mode = 'review' } = useLocalSearchParams<{ mode: string }>();
  const { palette: p } = useTheme();
  const today = dayKey(new Date());
  const oneOff = mode.startsWith('transfer-');
  const [items, setItems] = useState<PracticeItem[] | null>(null);
  const [summary, setSummary] = useState<{ outcomes: Outcome[]; marks: [number, number] | null; examCardOnly: boolean; reviewLine: string; unchecked: number } | null>(null);

  const submitting = useRef(false);

  useEffect(() => {
    if (oneOff) {
      const item = motionTransfer(mode);
      setItems(item ? [item] : []);
      return;
    }
    (async () => {
      const [finished, mem] = await Promise.all([loadFinishedLessons(), loadMemory()]);
      const done = readyRefs.filter((x) => finished.has(x.r.id)).map((x) => x.r.id);
      const bank = bankOf(done);
      if (mode === 'review') return setItems(pickReview(mem, bank, today, 5));
      if (mode === 'mistakes') return setItems(mistakeItems(mem, bank, 8));
      if (mode.startsWith('topic-')) {
        const topic = focusTopics(mem, bank, today).find((f) => `topic-${f.lessonId}` === mode);
        return setItems(topic ? topic.items : pickReview(mem, bank, today, 5));
      }
      if (mode === 'next') {
        const lastRuns = Object.fromEntries(await Promise.all(done.map(async (id) => [id, (await loadRuns(id)).slice(-1)[0]] as const)));
        const step = nextStep(nextInputOf({ mem, finished, started: new Set(), lastRuns }, today), today);
        return setItems(step.kind === 'review' || step.kind === 'practise' ? step.items : pickReview(mem, bank, today, 5));
      }
      if (mode === 'mock') {
        const cards = shuffle(examCardsOf(done));
        return setItems([...pickWeighted(mem, bank, today, MOCK_SET), ...cards.slice(0, 1)]);
      }
      const level = course.levels.find((l) => `level-${l.id}` === mode);
      const ids = new Set(level?.lessons.map((r) => r.id) ?? []);
      setItems(pickWeighted(mem, bank.filter((it) => ids.has(it.lessonId)), today, LEVEL_SET));
    })();
  }, [mode, today, oneOff]);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/revise'));

  const finish = async (result: PracticeResult) => {
    // Ref, not state: two clicks can arrive before storage or a rerender finishes.
    if (submitting.current || !items) return;
    const set = checkedSet(items, result);
    if (!set.outcomes.length) return back();
    submitting.current = true;
    if (oneOff) {
      // A near-term transfer check does not rewrite a score, the review queue, or the streak.
      setSummary({ outcomes: set.outcomes, marks: null, unchecked: 0, examCardOnly: false, reviewLine: 'Your lesson score and review schedule are unchanged.' });
      return;
    }
    const before = await loadMemory();
    const mem = recordAnswers(before, set.graded.map(it => ({ key: it.key, outcome: result.outcomes[it.key] })), slipsOfPractice(set.graded, result.wrong, today), today);
    // Stopping early keeps checked work but does not award set-completion credit.
    await Promise.all([set.graded.length ? saveMemory(mem) : undefined, set.complete ? recordFinishedDay() : undefined]);
    const bank = bankOf(new Set(Object.keys(mem.cards).map(k => k.split('/')[0])));
    setSummary({
      outcomes: set.outcomes, marks: set.marks, unchecked: set.unchecked,
      examCardOnly: items.length === 1 && items[0].screen.kind === 'examCard',
      reviewLine: practiceReviewLine(mem, bank, today),
    });
  };

  if (!items) return <View style={{ flex: 1, backgroundColor: p.page }} />;
  if (summary) return <PracticeSummary title={titleOf(mode)} {...summary} onDone={back} />;
  if (items.length === 0) {
    return (
      <View style={[styles.empty, { backgroundColor: p.page }]}>
        <Text style={[styles.emptyTitle, { color: p.ink }]}>Nothing to practise here yet</Text>
        <Text style={[styles.emptyText, { color: p.muted }]}>Finish a lesson and its questions come here.</Text>
        <MainButton label="Back" onPress={back} />
      </View>
    );
  }
  return <PracticePlayer items={items} salt={today} protectChecked={!oneOff} onClose={back} onFinish={finish} />;
}

const styles = StyleSheet.create({
  empty: { flex: 1, padding: 24, justifyContent: 'center', gap: 14 },
  emptyTitle: { fontFamily: font.display, fontSize: 24, lineHeight: 30 },
  emptyText: { fontFamily: font.body, fontSize: 16, lineHeight: 23 },
});
