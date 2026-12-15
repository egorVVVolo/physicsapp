import { useCallback, useState } from 'react';
import { BackHandler, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect, type Href } from 'expo-router';
import { Folio, PageTurn, useLeafSize } from '@/ui/Folio';
import { uiIcon, type UiIconName } from '@/art/uiIcons';
import { bankOf } from '@/practice/bank';
import { freshSkillTitle } from '@/practice/fresh-bank';
import { LevelSheet } from '@/practice/LevelSheet';
import { liftStatus, type LiftRecord } from '@/practice/lift-transfer';
import { mistakeItems } from '@/practice/memory';
import { mockSetPlan, mockSetRow, practiceLessonIds } from '@/practice/mock-set';
import { MOTION_RETRY_MODE, motionRetry } from '@/practice/motion-retry';
import { questions, reviewBrief, reviewLine } from '@/practice/reviewBrief';
import { resultDate } from '@/practice/resultDate';
import { ReviewLead } from '@/practice/ReviewLead';
import { dayKey } from '@/session/streak';
import { useFreshOverview } from '@/practice/useFreshOverview';
import { liftTransfer } from '@/session/storage';
import { useReviewHistory } from '@/practice/useReviewHistory';
import { ProgressReadError } from '@/ui/ProgressReadError';
import { useStudyClock } from '@/ui/useStudyClock';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { Art } from '@/ui/Art';

export default function RevisionLibrary() {
  const now = useStudyClock();
  const { palette: p } = useTheme();
  const s = useReviewHistory();
  const { rows } = useLeafSize();
  const [levels, setLevels] = useState(false);
  const [view, setView] = useState<'history' | 'results' | 'more'>('history');
  const [page, setPage] = useState(0);
  const [lift, setLift] = useState<LiftRecord | null>(null);
  const { snapshot, refresh } = useFreshOverview();
  const closeLeaf = useCallback(() => setView('history'), []);

  useFocusEffect(useCallback(() => {
    let alive = true;
    liftTransfer.load().then(value => { if (alive) setLift(value); }, () => { if (alive) setLift(null); });
    return () => { alive = false; };
  }, []));
  useFocusEffect(useCallback(() => {
    // The level sheet owns Escape / Android Back until its exit finishes.
    if (view === 'history' || levels) return;
    if (Platform.OS === 'web') {
      const key = (event: KeyboardEvent) => { if (event.key === 'Escape' && !event.defaultPrevented) closeLeaf(); };
      window.addEventListener('keydown', key);
      return () => window.removeEventListener('keydown', key);
    }
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { closeLeaf(); return true; });
    return () => sub.remove();
  }, [closeLeaf, view, levels]));

  // Use exactly the persisted, playable lessons the practice route can open.
  // A retired id or a finished draft is not, on its own, a question bank.
  const done = practiceLessonIds(s.registeredFinished);
  const bank = bankOf(done);
  const review = reviewBrief(s.memory, bank, dayKey(now));
  const wrong = mistakeItems(s.memory, bank).length;
  const mock = mockSetRow(done.length, mockSetPlan(done, bank.length));
  const retry = motionRetry(s.memory, bank);
  const liftStage = liftStatus(lift, Date.now());
  const back = () => {
    if (view !== 'history') closeLeaf();
    else if (router.canGoBack()) router.back();
    else router.replace('/revise');
  };
  if (s.failed && view !== 'results') return <ProgressReadError onRetry={s.retry} onBack={back} />;
  if (view === 'results') {
    const history = snapshot.kind === 'ready' ? snapshot.fresh.history : [];
    const count = Math.max(1, Math.ceil(history.length / rows));
    const at = Math.min(page, count - 1);
    return (
      <Folio title="Practice results" back={back}
        footer={<PageTurn index={at} count={count} onChange={setPage} noun="Page" />}>
        {snapshot.kind === 'loading' && <Text style={[styles.message, { color: p.muted }]}>Loading results…</Text>}
        {snapshot.kind === 'error' && <Row icon="replay" label="Try again" sub="We couldn’t load your practice results." onPress={refresh} />}
        {snapshot.kind === 'ready' && !history.length &&
          <ReviewLead lessonId="average-speed" title="No completed practice sets yet" detail="Check a new question in Practice. You’ll be able to revisit your answer here." />}
        {history.slice(at * rows, (at + 1) * rows).map(result => {
          const independent = result.attempts.filter(x => x.outcome === 'independent').length;
          const checked = result.attempts.length;
          const sub = result.complete ? `${independent} of ${checked} on your own` : `${checked} of ${result.itemIds.length} checked · Ended early`;
          return <Row key={result.sessionId} icon="progress" label={freshSkillTitle(result.skillId) ?? 'Unit 1 practice'} sub={sub}
            date={resultDate(result.finishedAt, now)}
            to={{ pathname: '/practice/[mode]', params: { mode: 'fresh', resultId: result.sessionId } }} />;
        })}
      </Folio>
    );
  }
  return (
    <View style={{ flex: 1 }}>
      <Folio title={view === 'history' ? 'Review past work' : 'More past work'} back={back}>
        {s.loaded && (
          <View>
            {view === 'history' ? <>
              <Row icon="progress" label="Practice results" sub="Your sets of new questions" onPress={() => setView('results')} />
              <Row icon="practice" label="Lesson questions" sub={reviewLine(review)} to={review.setSize ? '/practice/review' : undefined} />
              <Row icon="why" label="Past mistakes" sub={wrong > 0 ? questions(wrong) : 'Nothing to fix'} to={wrong > 0 ? '/practice/mistakes' : undefined} />
              {retry && <Row icon="replay" label="Retry one Motion question" sub={retry.lessonTitle} to={`/practice/${MOTION_RETRY_MODE}`} />}
              {(liftStage === 'due' || liftStage === 'checked') && <Row
                icon="progress" label={liftStage === 'checked' ? 'Lift check results' : 'Lift check'}
                sub={liftStage === 'checked' ? 'Your saved answers' : 'A new problem to try on your own'} to="/pilot/braking-lift" />}
              <Row icon="learn" label="More" onPress={() => setView('more')} />
            </> : <>
              <Row icon="practice" label="Practise a level" sub={bank.length ? 'Repeat familiar questions by topic' : 'After your first lesson'}
                onPress={bank.length ? () => setLevels(true) : undefined} />
              <Row icon="progress" label="Mock set" sub={mock.text} to={mock.open ? '/practice/mock' : undefined} />
            </>}
          </View>
        )}
      </Folio>
      {levels && <LevelSheet finished={s.registeredFinished} onClose={() => setLevels(false)} />}
    </View>
  );
}

function Row({ icon, label, sub, date, to, onPress }: {
  icon: UiIconName; label: string; sub?: string; date?: string; to?: Href; onPress?: () => void;
}) {
  const { palette: p } = useTheme();
  const open = !!to || !!onPress;
  return (
    <Pressable
      accessibilityRole={open ? 'button' : 'text'}
      accessibilityLabel={[label, sub, date].filter(Boolean).join('. ')}
      disabled={!open}
      onPress={() => (onPress ? onPress() : to && router.push(to))}
      style={({ pressed }) => [styles.row, { borderTopColor: p.line, opacity: pressed ? 0.6 : 1 }]}
    >
      <Art xml={uiIcon(icon)} width={22} color={open ? p.ink : p.muted} />
      <View style={styles.copy}>
        <Text style={[styles.rowLabel, { color: open ? p.ink : p.muted }]}>{label}</Text>
        {!!sub && <Text style={[styles.rowSub, { color: p.muted }]}>{sub}</Text>}
        {!!date && <Text style={[styles.rowSub, { color: p.muted }]}>{date}</Text>}
      </View>
      {open && <Art xml={uiIcon('forward')} width={18} color={p.muted} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 50, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth },
  copy: { flex: 1, minWidth: 0 },
  rowLabel: { fontFamily: font.bodySemi, fontSize: 17, lineHeight: 22 },
  rowSub: { fontFamily: font.body, fontSize: 15, lineHeight: 20 },
  message: { fontFamily: font.body, fontSize: 17, lineHeight: 23 },
});
