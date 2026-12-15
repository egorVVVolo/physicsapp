// /practice/fresh is isolated from lesson attempts and the legacy memory bank.
// /practice/<mode>: review (today's due questions), next (the questions Home's next step asks for: a weak spot or the
// shaky questions of the last lesson), level-<id> (6 from that level), mistakes (up to 8 whose last answer was not
// right first time), retry-motion (one saved Motion question), mock (up to 10 from finished lessons, weakest first, with an exam card at the end when available), topic-<lessonId> (the
// questions of that "Worth a look" card on Me). Every set is mixed across lessons. The answers update the memory model (src/practice/memory.ts), and the day counts for the streak.
import { useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { course } from '@/content/course';
import { lessons } from '@/content/lessons';
import { bankOf } from '@/practice/bank';
import { focusTopics } from '@/practice/focus';
import { motionTransfer, transferModeForRetry, transferModes } from '@/practice/motion-transfer';
import { MOTION_RETRY_MODE, motionRetry } from '@/practice/motion-retry';
import { retryCardFor } from '@/practice/motion-retry-card';
import { FreshPractice } from '@/practice/FreshPractice';
import { PracticePlayer } from '@/practice/PracticePlayer';
import { checkedSet, practiceReviewLine, type PracticeItem, type PracticeResult } from '@/practice/checked-set';
import { PracticeSummary, type PracticeReceipt } from '@/practice/PracticeSummary';
import { RestorePractice } from '@/practice/RestorePractice';
import { packPractice, unpackPractice, type RestoredPractice } from '@/practice/tab-checkpoint';
import { practiceTab } from '@/session/practice-tab';
import { checkedSelfMarks } from '@/session/breakdown';
import { mockSetPlan, mockSetRow, practiceLessonIds } from '@/practice/mock-set';
import { mistakeItems, nextStep, pickReview, pickWeighted, type Memory } from '@/practice/memory';
import { nextInputOf } from '@/practice/next';
import { loadFinishedLessons, loadMemory, loadRuns } from '@/session/storage';
import { preparePracticeFinish } from '@/session/finish';
import { FinishStatus, ProgressReadError } from '@/ui/ProgressReadError';
import { useCheckedSave } from '@/ui/useCheckedSave';
import { questions, reviewBrief, reviewLine } from '@/practice/reviewBrief';
import { ReviewLead } from '@/practice/ReviewLead';
import { LEVEL_SET } from '@/practice/reviseRows';
import { dayKey } from '@/session/streak';
import { readyRefs } from '@/session/progress';
import { useTheme } from '@/theme/ThemeContext';
import { courseBlue } from '@/theme/tokens';
import { Folio } from '@/ui/Folio';
import { MainButton } from '@/ui/parts';

const shuffle = <T,>(xs: T[]): T[] => xs.map((x) => [Math.random(), x] as const).sort((a, b) => a[0] - b[0]).map(([, x]) => x);

function titleOf(mode: string): string {
  if (mode.startsWith('transfer-')) return 'Similar problem';
  if (mode === 'review') return "Today's review";
  if (mode === 'mistakes') return 'Your mistakes';
  if (mode === MOTION_RETRY_MODE) return 'Motion retry';
  if (mode === 'next' || mode.startsWith('topic-')) return 'Practice';
  if (mode === 'mock') return 'Mock set';
  const level = course.levels.find((l) => `level-${l.id}` === mode);
  return level ? `Practise ${level.title}` : 'Practice';
}

export function generateStaticParams() {
  const modes=['fresh','review','mistakes','next','mock', MOTION_RETRY_MODE, ...transferModes, ...course.levels.map(l=>'level-'+l.id), ...course.levels.flatMap(l=>l.lessons.map(r=>'topic-'+r.id))];
  return modes.map(mode=>({mode}));
}
export default function PracticeRoute() {
  const { mode = 'review' } = useLocalSearchParams<{ mode: string }>();
  if (mode === 'fresh') return <FreshPractice />;
  const today = dayKey(new Date());
  return <PracticeSession key={mode+'|'+today} mode={mode} today={today} />;
}

function PracticeSession({ mode, today }: { mode: string; today: string }) {
  const { palette: p } = useTheme();
  const oneOff = mode.startsWith('transfer-');
  const retryMode = mode === MOTION_RETRY_MODE;
  const topicMode = mode.startsWith('topic-');
  const owner = useRef({});
  const [start, setStart] = useState<{
    items: PracticeItem[]; memory?: Memory; restored?: RestoredPractice; earned?: ReadonlySet<string>; mockGate?: string;
  } | null>(null);
  const items = start?.items;
  const [continued, setContinued] = useState(false);
  const [summary, setSummary] = useState<(PracticeReceipt & {
    similarMode?: string; concept?: ReturnType<typeof retryCardFor>;
  }) | null>(null);

  const submitting = useRef(false);
  const [attempt, setAttempt] = useState(0);
  const [unavailable, setUnavailable] = useState(false);
  const save = useCheckedSave();

  useEffect(() => {
    let current = true;
    // A one-off example must neither claim the browser tab's Practice
    // checkpoint nor clear a checked set left in that tab.
    if (oneOff) {
      const item = motionTransfer(mode);
      setStart({ items: item ? [item] : [] });
      return;
    }
    const raw = practiceTab.open(owner.current, mode);
    (async () => {
      const [finished, mem] = await Promise.all([loadFinishedLessons(true), loadMemory(true)]);
      if (!current) return;
      const done = practiceLessonIds(finished);
      const bank = bankOf(done);
      const retry = retryMode ? motionRetry(mem, bank) : undefined;
      const available = retry ? [retry.item] : [];
      const mock = mode === 'mock' ? mockSetPlan(done, bank.length) : null;
      if (raw) {
        // A retry can only resume the one question that is still selected, not an older bank item.
        const pool = retryMode ? available : [...bank, ...(mock?.availableCards ?? [])];
        const restored = unpackPractice(raw, pool, { mode, today, now: Date.now(), memory: mem });
        if (restored) return setStart({ items: restored.items, restored, memory: mem, earned: finished });
        practiceTab.write(owner.current, null);
      }
      const choose = (items: PracticeItem[]) => { if (current) setStart({ items, memory: mem, earned: finished }); };
      if (retryMode) return choose(available);
      if (mode === 'review') return choose(pickReview(mem, bank, today));
      if (mode === 'mistakes') return choose(mistakeItems(mem, bank));
      if (mode.startsWith('topic-')) {
        const topic = focusTopics(mem, bank, today).find((f) => `topic-${f.lessonId}` === mode);
        return choose(topic?.items ?? []);
      }
      if (mode === 'next') {
        const lastRuns = Object.fromEntries(await Promise.all(done.map(async (id) => [id, (await loadRuns(id, true)).slice(-1)[0]] as const)));
        const step = nextStep(nextInputOf({ mem, finished, started: new Set(), lastRuns }, today), today);
        return choose(step.kind === 'review' || step.kind === 'practise' ? step.items : pickReview(mem, bank, today));
      }
      if (mock) {
        // Honour the same entry rule as the library, after restoring any checked work.
        const entry = mockSetRow(done.length, mock);
        if (!entry.open) return setStart({ items: [], earned: finished, mockGate: entry.text });
        return choose([...pickWeighted(mem, bank, today, mock.questions), ...shuffle(mock.availableCards).slice(0, mock.cards)]);
      }
      const level = course.levels.find((l) => `level-${l.id}` === mode);
      const ids = new Set(level?.lessons.map((r) => r.id) ?? []);
      choose(pickWeighted(mem, bank.filter((it) => ids.has(it.lessonId)), today, LEVEL_SET));
    })().catch(() => { if (current) setUnavailable(true); });
    return () => { current = false; };
  }, [mode, today, oneOff, retryMode, attempt]);

  const back = () => {
    if (!oneOff) practiceTab.write(owner.current, null);
    if (router.canGoBack()) router.back(); else router.replace('/revise');
  };
  const checkpoint = start?.memory && !oneOff && Platform.OS === 'web' ? (result: PracticeResult, exposed: string | null) => {
    if (!submitting.current) practiceTab.write(owner.current, packPractice(start.items, result, exposed, { mode, today, now: Date.now(), memory: start.memory! }));
  } : undefined;

  const finish = (result: PracticeResult) => {
    // Ref, not state: two clicks can arrive before storage or a rerender finishes.
    if (submitting.current || !items) return;
    const set = checkedSet(items, result);
    if (!set.outcomes.length) return back();
    submitting.current = true;
    const selfMarked = checkedSelfMarks(set.graded.map(item => ({ lesson: lessons[item.lessonId], id: item.screen.id })));
    if (oneOff) {
      // A near-term transfer check does not rewrite a score, the review queue, or the streak.
      setSummary({ outcomes: set.outcomes, marks: null, marked: 0, unchecked: 0, examParts: 0, selfMarked, reviewLine: 'Your lesson score and review schedule are unchanged.' });
      return;
    }
    const commit = preparePracticeFinish(set, result);
    save.start(async () => {
      const { memory: mem, today: finishedDay } = await commit();
      practiceTab.write(owner.current, null);
      // Older memory can include retired or unearned cards. Only count work
      // the learner can actually open in the review library.
      const bank = start?.earned ? bankOf(practiceLessonIds(start.earned)) : [];
      const matched = retryMode && set.complete && set.graded.length === 1 ? set.graded[0] : undefined;
      setSummary({
        concept: matched && start?.earned ? retryCardFor(matched.key, result.outcomes[matched.key], start.earned) : undefined,
        similarMode: matched ? transferModeForRetry(matched.lessonId, matched.screen.id, result.outcomes[matched.key]) : undefined,
        outcomes: set.outcomes, marks: set.marks, unchecked: set.unchecked,
        examParts: set.examParts, marked: set.marked, selfMarked,
        reviewLine: retryMode
          ? set.outcomes[0] === 'independent'
            ? 'The original lesson score is unchanged.'
            : 'This question can come up again. The original lesson score is unchanged.'
          : practiceReviewLine(mem, bank, finishedDay),
      });
    });
  };

  if (unavailable) return <ProgressReadError onBack={back} onRetry={() => {
    setUnavailable(false);
    setAttempt(n => n + 1);
  }} />;
  if (save.phase !== 'idle') return <FinishStatus phase={save.phase} onRetry={save.retry} onBack={back} />;
  if (!items) return <View style={{ flex: 1, backgroundColor: p.page }} />;
  if (summary) {
    const { similarMode, concept, ...receipt } = summary;
    // Replace the finished retry: leaving either optional detour returns to Revise, not a stale attempt.
    const nextAction = similarMode
      ? { label: 'Try a similar problem', onPress: () => router.replace({ pathname: '/practice/[mode]', params: { mode: similarMode } }) }
      : concept ? { label: concept.label, onPress: () => router.replace({ pathname: '/notebook', params: { card: concept.card } }) } : undefined;
    return <PracticeSummary title={titleOf(mode)} {...receipt} onDone={back} nextAction={nextAction} />;
  }
  if (start?.restored && !continued) {
    const saved = start.restored;
    return <RestorePractice saved={saved} onContinue={() => setContinued(true)} onFinish={() => finish(saved.result)} onLeave={back} />;
  }
  if (items.length === 0) {
    const bank = start?.earned ? bankOf(practiceLessonIds(start.earned)) : [];
    const caughtUp = mode === 'review' && start?.memory && bank.length
      ? reviewBrief(start.memory, bank, today) : null;
    const mistakesClear = mode === 'mistakes' && bank.length > 0;
    const level = course.levels.find(l => 'level-' + l.id === mode);
    const gate = start?.mockGate;
    const upcoming = gate ? readyRefs.find(({ r }) => !start?.earned?.has(r.id)) : undefined;
    const learn = !bank.length || !!level || !!gate;
    const title = gate ? 'Finish more lessons' : caughtUp ? 'All caught up' : mistakesClear ? 'Nothing to fix'
      : retryMode ? 'No Motion question to retry' : topicMode ? 'No questions for this topic'
      : level ? 'Finish a lesson in ' + level.title : 'Nothing to practise here yet';
    const hint = gate ?? (caughtUp ? (caughtUp.next ? reviewLine(caughtUp) : 'Try a level for extra practice.')
      : mistakesClear ? 'Questions you need help with will appear here.'
      : retryMode ? 'After a Motion lesson, a question you needed help with can appear in Practice.'
      : topicMode && !learn ? 'Choose another topic in Practice.' : 'You can practise questions from each lesson you finish.');
    return (
      <Folio title={titleOf(mode)} back={back}
        footer={<MainButton label={learn ? 'Go to Learn' : 'Go to Practice'} tone="level" color={courseBlue}
          onPress={() => router.replace(learn ? { pathname: '/learn', params: { level: level?.id ?? upcoming?.levelId ?? 'motion' } } : '/revise')} />}>
        <ReviewLead lessonId={learn ? level?.lessons.find(r => r.ready)?.id ?? upcoming?.r.id ?? 'average-speed' : undefined} title={title} detail={hint} />
      </Folio>
    );
  }
  // A shared old URL has no parent screen explaining that this is a review.
  // Never interrupt a saved answer, an explicit retry or a one-off transfer.
  if (!oneOff && !retryMode && !continued && !router.canGoBack()) {
    const ordinary = items.filter(item => item.screen.kind !== 'examCard').length;
    const selection = [ordinary && questions(ordinary), items.length > ordinary && '1 exam card'].filter(Boolean).join(' + ');
    return <Folio title={titleOf(mode)} back={back}
      footer={<MainButton label="Start review" tone="level" color={courseBlue} onPress={() => setContinued(true)} />}>
      <ReviewLead lessonId={items[0].lessonId} title={selection + ' in this set'}
        detail="These questions come from lessons you’ve finished. Your answers update your review schedule, not your lesson scores." />
    </Folio>;
  }
  return <PracticePlayer items={items} salt={today} protectChecked={!oneOff} restored={start?.restored} onCheckpoint={checkpoint} onClose={back} onFinish={finish} />;
}
