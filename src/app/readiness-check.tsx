import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { uiIcon } from '@/art/uiIcons';
import { course } from '@/content/course';
import { unitOneCheck as bank, unitOneCases, type CheckQuestion } from '@/content/diagnostic/unit-one';
import { CONTENT_MAX, Frame } from '@/lesson/Frame';
import { Body, Prompt, Title } from '@/lesson/text';
import { mapLessons } from '@/map/states';
import { ReadinessDiagram } from '@/practice/ReadinessDiagram';
import { checkIndex, checkResult, initialCheck, moveCheck, moveCase, ReadinessChanged, type CheckAction, type Checkpoint } from '@/practice/readiness';
import { usePracticeEscape } from '@/practice/usePracticeEscape';
import { readinessCheck } from '@/session/storage';
import { useCourseState } from '@/session/useCourseState';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { Art } from '@/ui/Art';
import { ExplanationReturn } from '@/ui/AnswerExplanation';
import { feedback } from '@/ui/feedback';
import { ScreenEnter } from '@/ui/motion';
import { MainButton, Mark, OptionCard, OptionList, VerdictButton, VerdictFooter } from '@/ui/parts';
import { FinishStatus } from '@/ui/ProgressReadError';
import { useCheckedSave } from '@/ui/useCheckedSave';

type Result = NonNullable<ReturnType<typeof checkResult>>;
type Row = Result['rows'][number];

const exit = () => router.canGoBack() ? router.back() : router.replace('/revise');
const option = (item: CheckQuestion, id: string) => item.options.find(o => o.id === id)!;

// A saved check has its own lifecycle. It never issues a fresh set, writes a
// lesson result or grants credit for a streak. On failure keep the old key.
export default function ReadinessCheck() {
  const { palette: p } = useTheme();
  const safe = useSafeAreaInsets();
  const [attempt, setAttempt] = useState(0);
  const [page, setPage] = useState<Checkpoint | 'loading' | 'failed' | 'changed'>('loading');
  const [temporary, setTemporary] = useState(false);
  useEffect(() => {
    let live = true;
    readinessCheck.load().then(s => { if (live) setPage(s); }, () => { if (live) setPage('failed'); });
    return () => { live = false; };
  }, [attempt]);
  return (
    <View style={[styles.root, { backgroundColor: p.page, paddingTop: safe.top + 4, paddingBottom: safe.bottom }]}>
      {page === 'loading' ? <ActivityIndicator style={styles.root} color={p.ink} accessibilityLabel="Loading Unit 1 check" />
        : typeof page === 'string'
          ? <Recovery changed={page === 'changed'} retry={() => { setPage('loading'); setAttempt(n => n + 1); }}
              preview={() => { setTemporary(true); setPage(initialCheck); }} />
          : <Player initial={page} temporary={temporary} conflict={() => setPage('changed')} />}
    </View>
  );
}

function Recovery({ changed, retry, preview }: { changed: boolean; retry: () => void; preview: () => void }) {
  usePracticeEscape(exit);
  return <Frame center footer={<MainButton label="Back to Practice" onPress={exit} />}>
    <Title>{changed ? 'This check changed on another screen.' : 'Couldn’t load your check.'}</Title>
    <MainButton label={changed ? 'Load latest answers' : 'Try again'} onPress={retry} />
    {!changed && <MainButton label="Try without saving" onPress={preview} />}
  </Frame>;
}

function Player({ initial, temporary, conflict }: { initial: Checkpoint; temporary: boolean; conflict: () => void }) {
  const { palette: p } = useTheme();
  const [s, set] = useState(initial);
  const [detail, show] = useState<Row>();
  const [practising, practise] = useState(false);
  const save = useCheckedSave();
  const live = useRef(initial);
  const back = useCallback(() => {
    if (practising) practise(false);
    else if (detail) show(undefined);
    else exit();
  }, [detail, practising]);
  usePracticeEscape(back);
  useFocusEffect(useCallback(() => {
    if (Platform.OS !== 'android' || !detail) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { back(); return true; });
    return () => sub.remove();
  }, [back, detail]));

  function send(action: CheckAction) {
    if (save.pending() || s !== live.current) return;
    const next = moveCheck(s, action);
    if (next === s) return;
    save.start(async () => {
      if (!temporary) {
        try { await readinessCheck.save(s, next); }
        catch (error) {
          if (error instanceof ReadinessChanged) return conflict();
          throw error;
        }
      }
      live.current = next;
      set(next);
      signal(action, s, bank[checkIndex(s)]);
    });
  }

  if (save.phase === 'failed') return <FinishStatus phase={save.phase} onRetry={save.retry} onBack={exit} />;
  const result = checkResult(s);
  const at = checkIndex(s);
  const item = bank[at];
  return <>
    <View style={styles.nav}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={back} style={styles.back}>
        <Art xml={uiIcon('back')} width={24} color={p.ink} />
      </Pressable>
      <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>{detail?.item.label ?? item?.label ?? 'Unit 1 check'}</Text>
      {(temporary || practising) && <Text style={[styles.note, { color: p.muted }]}>
        {practising ? 'Unscored' : 'Not saved'}
      </Text>}
      {!!item && <Text accessibilityLiveRegion="polite" style={[styles.note, { color: p.muted }]}>{save.phase === 'saving' ? 'Saving…' : `${at + 1} of ${bank.length}`}</Text>}
    </View>
    {detail && practising
      ? <NewCase item={unitOneCases[detail.item.id]} done={() => { practise(false); show(undefined); }} />
      : detail ? <Review row={detail} onTry={() => practise(true)} /> : result
      ? <Summary result={result} show={show} />
      : <ScreenEnter key={item.id} from={10}><Question s={s} item={item} at={at} send={send} /></ScreenEnter>}
  </>;
}

function signal(action: CheckAction, s: Checkpoint, item: CheckQuestion) {
  if (action.type === 'pick') feedback.pick();
  if (action.type === 'check') {
    if (s.choice === item.correctId) feedback.right();
    else feedback.wrong();
  }
}

// Never send a follow-up to readinessCheck.save. Reopening results must always
// show the first, unassisted answer, even after practising the same idea.
function NewCase({ item, done }: { item: CheckQuestion; done: () => void }) {
  const [s, set] = useState(initialCheck);
  const live = useRef(s);
  function send(action: CheckAction) {
    if (live.current !== s) return;
    const next = moveCase(s, action, item);
    if (next === s) return;
    live.current = next;
    if (next.stage === 'complete') return done();
    set(next);
    signal(action, s, item);
  }
  return <ScreenEnter from={8}>
    <Question s={s} item={item} at={0} send={send} nextLabel="Back to results" />
  </ScreenEnter>;
}

function Question({ s, item, at, send, nextLabel }: {
  s: Checkpoint; item: CheckQuestion; at: number; send: (action: CheckAction) => void; nextLabel?: string;
}) {
  const { palette: p } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const answer = s.answers[at];
  const checked = s.stage === 'hint' || s.stage === 'settled';
  const submitted = checked && option(item, answer.second ?? answer.first);
  const right = submitted && submitted.id === item.correctId;
  const hint = s.stage === 'hint';
  const rejected = s.stage === 'retry' ? answer.first : undefined;
  const row = item.options.every(o => o.label.length <= (width / fontScale >= 375 ? 8 : 5));
  const next = nextLabel ?? (at + 1 === bank.length ? 'See results' : 'Next question');
  const cue = submitted && (right ? item.takeaway : submitted.hint);
  return (
    <ExplanationReturn.Provider value="Back to answer">
      <Frame center stillContent startAtEnd={checked} follow={checked ? at : undefined}
        figAfterHeading figAfter={room => room >= 142
          ? <ReadinessDiagram id={item.id} solved={s.stage === 'settled'} height={Math.min(186, room - 1)} /> : null}
        footer={<MainButton label="Check" disabled={!s.choice} onPress={() => send({ type: 'check' })} />}
        answerFooter={checked && <VerdictFooter
          verdict={{ tone: right ? 'ok' : 'bad', title: right ? answer.second ? 'Correct on retry' : 'Correct' : 'Not quite', text: cue || undefined }}
          stage={hint ? 'retry' : 'settled'}
          explanation={!hint && <Worked item={item} />}
          button={{ label: hint ? 'Try again' : next, onPress: () => send({ type: hint ? 'retry' : 'next' }) }} />}>
        <Prompt key="question">{item.prompt}</Prompt>
        {submitted ? (
          <View key="answer" style={styles.lines}>
            <Body>{`Your answer: **${submitted.label}**`}</Body>
            {!hint && !right && <Body>{`Correct answer: **${option(item, item.correctId).label}**`}</Body>}
          </View>
        ) : <>
          {rejected && <Text key="hint" style={[styles.note, {color: p.muted}]}>{option(item, rejected).hint}</Text>}
          <OptionList key="options" grid={row}>
            {item.options.map(o => <OptionCard key={o.id} compact={row} label={o.label}
              disabled={o.id === rejected} checked={o.id === s.choice}
              state={o.id === rejected ? 'wrong' : o.id === s.choice ? 'selected' : 'idle'}
              onPress={() => send({ type: 'pick', choice: o.id })} />)}
          </OptionList>
        </>}
      </Frame>
    </ExplanationReturn.Provider>
  );
}

function Worked({ item }: { item: CheckQuestion }) {
  return <View style={styles.lines}>
    <ReadinessDiagram id={item.id} solved />
    <Body>{item.why}</Body>
  </View>;
}

const status = { independent: 'First try', helped: 'With hint', review: 'Review' };

function Summary({ result, show }: { result: Result; show: (row: Row) => void }) {
  const { palette: p } = useTheme();
  const { rows, independent } = result;
  return <Frame center footer={<VerdictButton label="Back to Practice" onPress={exit} />}>
    <View style={styles.lines}>
      <Title>{`${independent}/${rows.length} on first try`}</Title>
      <Text style={[styles.note, { color: p.muted }]}>Pick a topic to review and practise.</Text>
    </View>
    {[rows.slice(0, 3), rows.slice(3)].map(group => <View key={group[0].item.id}>
      {group.map(row => <Pressable key={row.item.id} accessibilityRole="button"
        accessibilityLabel={`${row.item.label}. ${status[row.status]}`} onPress={() => show(row)}
        style={({ pressed }) => [styles.row, { borderTopColor: p.line, opacity: pressed ? 0.6 : 1 }]}>
        <Mark kind={row.status === 'review' ? 'bad' : 'ok'} color={row.status === 'review' ? p.badText : p.okText} size={19} />
        <Text style={[styles.subject, { color: p.ink }]}>{row.item.label}</Text>
        <Text style={[styles.note, { color: p.muted }]}>{status[row.status]}</Text>
        <Art xml={uiIcon('forward')} width={18} color={p.muted} />
      </Pressable>)}
    </View>)}
  </Frame>;
}

function Review({ row: { item, answer, status: outcome }, onTry }: { row: Row; onTry: () => void }) {
  const { palette: p } = useTheme();
  const [ready, setReady] = useState(false);
  const { finished, started } = useCourseState(setReady, { browsing: true });
  const { list, unlockBy } = mapLessons(course.levels, { finished, started, gold: () => false });
  const lesson = list.find(r => r.id === item.lessonId);
  const open = ready && lesson && lesson.state !== 'locked';
  return <Frame center footer={<MainButton label="Try a new case" onPress={onTry} />}>
    <Prompt>{item.prompt}</Prompt>
    <View style={styles.lines}>
      <Body>{`First try: **${option(item, answer.first).label}**`}</Body>
      {answer.second && <Body>{`After the hint: **${option(item, answer.second).label}**`}</Body>}
      {outcome === 'review' && <Body>{`Correct answer: **${option(item, item.correctId).label}**`}</Body>}
    </View>
    <Worked item={item} />
    {open
      ? <Pressable accessibilityRole="button" accessibilityLabel="Open lesson" accessibilityHint={lesson.title}
          style={({ pressed }) => [styles.lesson, { opacity: pressed ? 0.6 : 1 }]}
          onPress={() => router.push({ pathname: '/lesson/[id]', params: { id: item.lessonId } })}>
          <Text style={[styles.note, { flex: 1, color: p.forceText }]}>Open lesson: {lesson.title}</Text>
          <Art xml={uiIcon('forward')} width={18} color={p.forceText} />
        </Pressable>
      : lesson && <Text style={[styles.note, { minHeight: 44, color: p.muted }]}>
          {`Lesson: ${lesson.title}${ready && unlockBy ? `. Finish ${unlockBy} first.` : ''}`}
        </Text>}
  </Frame>;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  nav: { width: '100%', maxWidth: CONTENT_MAX + 32, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 7,
    paddingLeft: 6, paddingRight: 16 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontFamily: font.display, fontSize: 22, lineHeight: 28 },
  note: { fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 22 },
  lines: { gap: 6 },
  lesson: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: StyleSheet.hairlineWidth, minHeight: 47, paddingVertical: 6 },
  subject: { flex: 1, fontFamily: font.bodySemi, fontSize: 18, lineHeight: 24 },
});
