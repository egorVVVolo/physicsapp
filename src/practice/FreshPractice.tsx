// One entry point for new questions, a saved set and read-only receipts. The route never
// opens the legacy lesson bank, even when a requested skill is exhausted or unavailable.
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Keyboard, Platform, Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { uiIcon } from '@/art/uiIcons';
import { Frame, CONTENT_MAX } from '@/lesson/Frame';
import { LeaveSheet } from '@/lesson/LeaveSheet';
import { Body, Prompt, Title } from '@/lesson/text';
import { freshPractice } from '@/session/storage';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { Art } from '@/ui/Art';
import { feedback } from '@/ui/feedback';
import { ScreenEnter } from '@/ui/motion';
import { answerInk, desktopAnswer, isDesktopAnswer, useDesktopAnswer } from '@/ui/desktop-answer';
import { FeedbackAnnouncement } from '@/ui/AnswerFeedbackPanel';
import { MainButton, Mark, OptionCard, OptionList, useVerdictLock } from '@/ui/parts';
import { SavedWorkUnavailable } from '@/ui/SavedWorkUnavailable';
import { isFreshResume } from './resume-fresh';
import { FinishStatus } from '@/ui/ProgressReadError';
import { FreshDiagram, hasFreshDiagram, swimComparison } from './FreshDiagram';
import { usePracticeEscape } from './usePracticeEscape';
import { freshFeedback, freshItem, freshOffer, freshSkillTitle, freshTakeaway, type FreshItem, type FreshOffer } from './fresh-bank';
import { freshEntryError, gradeFresh, parseFreshLink, practiceScore, sameFreshAnswer, showFreshEvidence, submittedNumber, type FreshLink } from './fresh-player';
import { FreshConflict, type FreshAction, type FreshAttempt, type FreshDraft, type FreshResult, type FreshSession } from './fresh-state';

type Back = () => void;
type Page =
  | { kind: 'loading' }
  | { kind: 'active'; session: FreshSession }
  | { kind: 'result'; result: FreshResult; allowNext: boolean }
  | { kind: 'stale' }
  | { kind: 'error'; title: string; retry?: boolean; offer?: FreshOffer | null };

export function FreshPractice() {
  const params = useLocalSearchParams();
  const link = parseFreshLink(params);
  const fromHome = params.from === 'home' || (Array.isArray(params.from) && params.from.includes('home'));
  const { palette: p } = useTheme();
  const safe = useSafeAreaInsets();
  const back = () => router.canGoBack() ? router.back() : router.replace(fromHome ? '/' : link?.from === 'me' ? '/me' : '/revise');
  return (
    <View testID="fresh-player" style={{ flex: 1, backgroundColor: p.page, paddingTop: safe.top + 6, paddingBottom: safe.bottom }}>
      <OpenPractice key={JSON.stringify([fromHome, link])} link={link} back={back} fromHome={fromHome} />
    </View>
  );
}

function OpenPractice({ link, back, fromHome }: {link: FreshLink | null; back: Back; fromHome: boolean}) {
  const { palette: p } = useTheme();
  const [page, setPage] = useState<Page>({ kind: 'loading' });
  const [request, setRequest] = useState(0);
  // One link per keyed route, even across a parent render or a change of day.
  const [target] = useState(link);
  const [revised, setRevised] = useState<number>();
  useEffect(() => {
    let alive = true;
    const show = (next: Page) => { if (alive) setPage(next); };
    async function open() {
      // Static exports have no query during SSR. Both the normal and invalid
      // shortcut must hydrate the same loading shell before rendering recovery.
      if (!target) return show(fromHome ? { kind: 'stale' } : { kind: 'error', title: 'This practice link is not valid.' });
      if (target.kind === 'start') {
        try {
          const { active } = await freshPractice.start({ ...target, expectedCount: revised ?? target.expectedCount });
          if (alive && active) {
            // A reload after finishing must reopen this receipt, never issue the next set.
            router.setParams({ sessionId: active.sessionId });
          }
          return;
        } catch (error) {
          if (!(error instanceof FreshConflict)) throw error;
          const state = await freshPractice.load();
          if (state.active) return show({ kind: 'error', title: 'Finish your current set in Practice first.' });
          const offer = freshOffer({ ...target, registeredFinished: await freshPractice.registeredFinished(), seenFamilyIds: state.seenFamilyIds });
          return show({ kind: 'error', title: offer ? 'Your practice set has changed.' : 'No new questions for this skill.', offer });
        }
      }
      if (target.from === 'home') {
        const [state, registeredFinished] = await Promise.all([freshPractice.peek(), freshPractice.registeredFinished()]);
        const active = state.active;
        return show(active?.sessionId === target.sessionId && isFreshResume(active, registeredFinished)
          ? { kind: 'active', session: active } : { kind: 'stale' });
      }
      const state = await freshPractice.load();
      const id = target.kind === 'result' ? target.resultId : target.sessionId;
      const result = state.history.find(r => r.sessionId === id);
      if (result) return show({ kind: 'result', result, allowNext: target.kind === 'resume' });
      const { active } = state;
      if (target.kind === 'resume' && active?.sessionId === id && (!target.skillId || active.skillId === target.skillId)) {
        return show({ kind: 'active', session: active });
      }
      show({ kind: 'error', title: 'This set is no longer available.', retry: true });
    }
    open().catch(() => show({ kind: 'error', title: 'We couldn’t load your practice history.', retry: true }));
    return () => { alive = false; };
  }, [target, request, revised, fromHome]);

  function reload(offer?: FreshOffer | null) {
    setPage({ kind: 'loading' }); setRevised(offer?.count); setRequest(n => n + 1);
  }
  if (page.kind === 'loading') return <ActivityIndicator accessibilityLabel="Loading practice" color={p.ink} style={styles.fill} />;
  if (page.kind === 'stale' || (page.kind === 'error' && target?.from === 'home')) {
    return <SavedWorkUnavailable onBack={back} onRetry={page.kind === 'error' && page.retry ? () => reload() : undefined} />;
  }
  if (page.kind === 'error') {
    const { offer, retry } = page;
    return <Frame center footer={<MainButton label="Back" onPress={back} />}>
      <Title>{page.title}</Title>
      {offer && <Link label={`Start ${offer.count} new ${offer.count === 1 ? 'question' : 'questions'}`} onPress={() => reload(offer)} />}
      {retry && <Link label="Try again" onPress={() => reload()} />}
    </Frame>;
  }
  if (page.kind === 'result') {
    const from = target?.from;
    return <Receipt result={page.result} back={back} from={from === 'me' ? 'me' : 'practice'} allowNext={page.allowNext && from !== 'home'} />;
  }
  return <Active initial={page.session} back={back}
    onFinish={result => setPage({ kind: 'result', result, allowNext: true })}
    onConflict={() => setPage({ kind: 'error', retry: true, title: 'This set changed on another screen.' })} />;
}

function useScreenBack(back: Back) {
  usePracticeEscape(back);
  useFocusEffect(useCallback(() => {
    if (Platform.OS !== 'android') return;
    const handler = BackHandler.addEventListener('hardwareBackPress', () => { back(); return true; });
    return () => handler.remove();
  }, [back]));
}

const confirmation = {
  title: 'Finish practice now?', description: 'Only checked answers will appear in your result. You can’t reopen this set to change them.',
  leaveLabel: 'End set', stayLabel: 'Keep going',
};

// Capture the keyboard interaction before awaiting the local writer: Check
// and the explanation are removed, so the browser would restart Tab at Back.
function keyboardPlayer() {
  if (Platform.OS !== 'web' || !document.activeElement?.matches(':focus-visible')) return null;
  return document.activeElement.closest<HTMLElement>('[data-testid="fresh-player"]');
}
const answerControls = '[role="radio"], input, [data-testid="phone-page-next"] [role="button"]';
const reasonControl = '[data-testid="answer-feedback-panel"] [role="button"]';
function focusAfter(player: HTMLElement | null, selector: string) {
  if (!player) return;
  // Frame briefly hides a new illustration while it measures the first page.
  // Never steal focus if the learner already moved it somewhere else.
  const source = document.activeElement;
  const deadline = performance.now() + 400;
  function move() {
    if (!player?.isConnected || player.closest('[inert]')) return;
    if (document.activeElement === document.body) {
      const target = Array.from(player.querySelectorAll<HTMLElement>(selector)).find(node =>
        !node.closest('[inert], [aria-hidden=true], [aria-disabled=true], :disabled') && node.getBoundingClientRect().height > 0);
      if (target) return target.focus({ preventScroll: true });
    } else if (document.activeElement !== source) return;
    if (performance.now() < deadline) requestAnimationFrame(move);
  }
  requestAnimationFrame(move);
}

function Active({ initial, back, onFinish, onConflict }: {
  initial: FreshSession; back: Back; onFinish: (result: FreshResult) => void; onConflict: () => void;
}) {
  const { palette: p } = useTheme();
  const [session, setSession] = useState(initial);
  const [showSegments, setShowSegments] = useState(true);
  const [overlay, setOverlay] = useState<'why' | 'finish' | null>(null);
  const [saving, setSaving] = useState(false);
  const latest = useRef(initial);
  const queue = useRef(Promise.resolve());
  const locked = useRef(false);
  const failed = useRef(false);
  const unsaved = useRef<FreshAction[]>([]);
  const [issue, setIssue] = useState<'failed' | 'saving'>();
  // The text field stays responsive. Consecutive keystrokes, Check, help and Back all
  // wait their turn and use the exact revision acknowledged by the previous write.
  function send(action: FreshAction) {
    if (locked.current || failed.current) return;
    const keyboard = action.type !== 'draft' ? keyboardPlayer() : null;
    if (action.type !== 'draft') { locked.current = true; setSaving(true); Keyboard.dismiss(); }
    queue.current = queue.current.then(async () => {
      // Keystrokes and a Check can already be queued behind a failed write.
      if (failed.current) { unsaved.current.push(action); return; }
      const state = await freshPractice.act(latest.current, action);
      const receipt = state.history.find(r => r.sessionId === initial.sessionId);
      if (receipt) {
        onFinish(receipt);
        focusAfter(keyboard, '[data-testid^="fresh-result-"]');
        return;
      }
      if (!state.active || state.active.sessionId !== initial.sessionId) throw new FreshConflict();
      latest.current = state.active;
      if (action.type === 'draft') return;
      if (action.type === 'check') action.correct ? feedback.right() : feedback.wrong();
      if (action.type === 'why' || action.type === 'hint') feedback.reveal();
      if (action.type === 'why') setOverlay('why');
      setSession(state.active);
      locked.current = false;
      setSaving(false);
      // On a miss, another Enter should retry, never reveal the answer.
      if (action.type === 'check') focusAfter(keyboard, action.correct ? reasonControl : '[data-testid="fresh-continue"] [role="button"]');
      else if (action.type === 'why') focusAfter(keyboard, '[role="button"]');
      else focusAfter(keyboard, answerControls);
    }).catch(error => {
      failed.current = true;
      // Never replay over a different screen's newer revision.
      if (error instanceof FreshConflict) return onConflict();
      Keyboard.dismiss();
      unsaved.current.push(action);
      setIssue('failed');
    });
  }
  function retrySave() {
    if (!failed.current) return;
    failed.current = locked.current = false;
    setIssue('saving');
    // Keep unsaved input in memory only. Reuse the original writer, including
    // its revision checks and the idempotent finish/credit recovery.
    for (const action of unsaved.current.splice(0)) send(action);
    void queue.current.then(() => {
      if (failed.current) return;
      setSession(latest.current);
      setIssue(undefined);
    });
  }
  function leave() {
    if (locked.current || issue) return;
    if (overlay === 'why') focusAfter(keyboardPlayer(), reasonControl);
    if (overlay) return setOverlay(null);
    locked.current = true;
    void queue.current.then(() => { if (!failed.current) back(); });
  }
  useScreenBack(leave);
  if (issue) return <FinishStatus phase={issue} onRetry={retrySave} onBack={back} />;
  const attempt = session.attempts[session.index];
  const item = freshItem(attempt.itemId);
  const compatible = (entry: FreshItem | undefined, index: number) => entry && entry.familyId === session.familyIds[index]
    && entry.skillId === session.skillId && entry.starter === session.starter && entry.courseIds.includes(session.courseId);
  const unavailable = session.itemIds.some((id, i) => i >= session.index && !compatible(freshItem(id), i));
  const finish = () => {
    if (locked.current || overlay) return;
    Keyboard.dismiss(); setOverlay('finish');
  };
  if (item && overlay === 'why') return <Explanation item={item} attempt={attempt} back={leave} />;
  return <>
    <View style={styles.fill} accessibilityElementsHidden={overlay === 'finish'} importantForAccessibility={overlay === 'finish' ? 'no-hide-descendants' : 'auto'}>
      <View style={styles.nav}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" disabled={saving} onPress={leave} style={styles.back}>
          <Art xml={uiIcon('back')} width={24} color={p.ink} />
        </Pressable>
        <View style={styles.segments} accessible={false}
          onLayout={e => setShowSegments(e.nativeEvent.layout.width >= session.itemIds.length * 12)}>
          {showSegments && session.itemIds.map((id, i) => <View key={id} style={[styles.segment, {backgroundColor: i <= session.index ? p.select : p.disabled}]} />)}
        </View>
        <Text accessibilityLiveRegion="polite" style={[styles.label, { color: p.muted }]}>{session.index + 1} of {session.itemIds.length}</Text>
        <Link label="Finish now" disabled={saving} onPress={finish} />
      </View>
      {unavailable || !item
        ? <Frame center footer={<MainButton label="Back" onPress={leave} />}>
            <Title>A question has changed.</Title>
            <Body>Finish now to keep your checked answers. No other question will replace it.</Body>
          </Frame>
        : <ScreenEnter key={item.id}>
            <Question item={item} attempt={attempt} last={session.index + 1 === session.itemIds.length} send={send} saving={saving} />
          </ScreenEnter>}
    </View>
    {overlay === 'finish' && <LeaveSheet closing={false} copy={confirmation} onStay={leave} onLeave={() => send({type: 'finish'})} />}
  </>;
}

function Link({ label, onPress, besideRetry, disabled, reveals }: {
  label: string; onPress: Back; besideRetry?: boolean; disabled?: boolean; reveals?: boolean;
}) {
  const { palette: p } = useTheme();
  const desktop = useDesktopAnswer();
  const hint = useId();
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
    accessibilityLabel={label} aria-describedby={reveals ? hint : undefined}
    accessibilityHint={reveals ? 'Shows the answer and records the solution as seen.' : undefined}
    style={({ pressed }) => [styles.link, besideRetry && styles.besideRetry, { opacity: pressed ? 0.6 : 1 }]}>
    <Text style={[styles.label, desktop && desktopAnswer.cue, { textAlign: 'center', color: p.forceText }]}>{label}</Text>
    {reveals && <Text nativeID={hint} style={[styles.resultDetail, { color: p.muted }]}>Shows answer</Text>}
  </Pressable>;
}

function answerText(item: FreshItem, draft: FreshDraft) {
  if (item.screen.kind === 'response') return draft.value?.trim() || 'Not recorded';
  return item.screen.options.find(option => draft.choice === option.id)?.label ?? 'Not recorded';
}

function Question({ item, attempt, last, send, saving }: {
  item: FreshItem; attempt: FreshAttempt; last: boolean; send: (action: FreshAction) => void; saving: boolean;
}) {
  const { palette: p } = useTheme();
  const [draft, setDraft] = useState(attempt.draft);
  const [invalid, setInvalid] = useState(false);
  const { height, width, fontScale } = useWindowDimensions();
  const safe = useSafeAreaInsets();
  const [cueHeight, setCueHeight] = useState(0);
  const { checked, correct } = attempt;
  const { screen } = item;
  const locked = useVerdictLock(checked);
  const rejected = !checked ? attempt.submitted?.choice : undefined;
  const selected = rejected === draft.choice ? undefined : draft.choice;
  const empty = screen.kind === 'response' ? !draft.value?.trim() : !selected;
  const formatError = screen.kind === 'response' ? freshEntryError(draft.value ?? '', screen.answer.unit) : undefined;
  const unchanged = !checked && !formatError && sameFreshAnswer(attempt.submitted, draft);
  function edit(next: FreshDraft) {
    if (saving || checked) return;
    setInvalid(false); setDraft(next); send({ type: 'draft', draft: next });
  }
  const pick = (choice: string) => {
    if (saving || checked || choice === rejected || choice === selected) return;
    feedback.pick(); edit({ choice });
  };
  function check() {
    // The keyboard's Done key bypasses the disabled button.
    if (checked || empty || saving || unchanged) return;
    const result = gradeFresh(item, draft);
    if (result === null) { Keyboard.dismiss(); setInvalid(true); return; }
    send({ type: 'check', draft, correct: result });
  }
  const next = () => send({type: 'next'});
  const nextLabel = last ? 'See result' : 'Next question';
  const desktop = isDesktopAnswer(width, height);
  const tone = correct ? 'ok' : 'bad';
  const result = answerInk(p, tone);
  const verdict = correct ? 'Correct' : 'Not quite';
  const cue = checked ? correct ? item.feedback : freshFeedback(item, draft.choice ?? submittedNumber(draft.value ?? '')) : '';
  // A large-text correction must not leave the graph behind a tall fixed footer.
  // Keep the verdict and both actions pinned; page the cue with the answer if needed.
  const pageCue = checked && cueHeight > (height - safe.top - safe.bottom) * 0.18;
  const showHint = !checked && attempt.usedHint;
  const follow = invalid ? 1 : showHint ? 2 : pageCue ? 3 : !checked && attempt.submitted ? 4 : 0;
  const correction = <Text key="cue" style={[styles.cue, desktop && desktopAnswer.cue, { color: p.ink }]}
    onLayout={e => setCueHeight(e.nativeEvent.layout.height)}>{cue}</Text>;
  const row = screen.kind === 'choice' && ((screen.options.length === 2 && screen.options.every(o => o.label.length <= 13))
    || (item.id === 'pace-whistle' && width / fontScale >= 320));
  // Keep the same lane height before and after the taller verdict arrives.
  // A stale 144 pt drawing can briefly create a second page at 320 × 568.
  const compactSwim = item.id === 'pace-whistle' && width <= 520 && height <= 680;
  return (
    <Frame center={!(compactSwim && checked)} stillContent follow={follow} startAtEnd={!!attempt.submitted}
      figAfterHeading figAfter={swimComparison(item, correct || attempt.solutionSeen, compactSwim ? 104 : 144)}
      footer={<View style={styles.actions}>
        {!attempt.usedHint && !attempt.solutionSeen && <Link label="Hint" disabled={saving} onPress={() => send({type: 'hint'})} />}
        <View style={styles.fill}><MainButton label="Check" onPress={check} disabled={empty || unchanged || saving} /></View>
      </View>}
      answerFooter={checked && <View testID="answer-feedback-panel" style={[styles.verdict, desktop && desktopAnswer.dock,
        desktop && { backgroundColor: result.paper, borderColor: result.paper }]}>
        <FeedbackAnnouncement message={verdict + '. ' + cue} />
        <View style={styles.actions}>
          <Mark kind={correct ? 'ok' : 'bad'} size={desktop ? 26 : 20} color={result.ink} />
          <Text accessibilityRole="header" style={[styles.verdictTitle, desktop && desktopAnswer.title, { color: desktop ? result.ink : p.ink }]}>{verdict}</Text>
          <Link label="Why?" reveals={!correct && !attempt.solutionSeen} disabled={saving} onPress={() => send({type:'why'})} />
        </View>
        {!pageCue && correction}
        <View style={styles.actions}>
          {!correct && <Link besideRetry label={nextLabel} disabled={locked || saving} onPress={next} />}
          <View testID="fresh-continue" style={styles.fill}><MainButton resultTone={tone} label={correct ? nextLabel : 'Try again'} disabled={locked || saving} keepToneWhenDisabled
            onPress={correct ? next : () => send({ type: 'retry' })} /></View>
        </View>
      </View>}>
      <Prompt key="prompt">{screen.prompt}</Prompt>
      {hasFreshDiagram(item) && <FreshDiagram key="figure" item={item} checked={showFreshEvidence(item.visual, attempt)}
        selected={selected} rejected={rejected} onSelect={checked || saving || screen.kind !== 'choice' ? undefined : pick} />}
      {showHint && <Body key="hint" accessibilityLiveRegion="polite">{item.hint}</Body>}
      {pageCue && correction}
      {checked ? <Body key="submitted">{`Your answer: **${answerText(item, draft)}**`}</Body>
        : screen.kind === 'choice'
        ? <OptionList key="options" grid={row}>
            {screen.options.map(option => <OptionCard key={option.id} label={option.label} compact={row}
              checked={selected === option.id} disabled={saving || option.id === rejected}
              state={rejected === option.id ? 'wrong' : selected === option.id ? 'selected' : 'idle'} onPress={() => pick(option.id)} />)}
          </OptionList>
        : <View key="input" style={styles.entry}>
            <TextInput value={draft.value ?? ''} accessibilityLabel="Value and unit" editable={!saving} maxLength={120}
              autoCorrect={false} autoCapitalize="none" returnKeyType="done" onChangeText={value => edit({value})}
              placeholder="Value and unit" placeholderTextColor={p.muted} onSubmitEditing={check}
              style={[styles.field, { color: p.ink, backgroundColor: p.paper, borderColor: invalid ? p.bad : p.lineStrong }]} />
            {invalid && <Text accessibilityRole="alert" style={[styles.cue, desktop && desktopAnswer.cue, { color: p.badText }]}>{formatError}</Text>}
            {unchanged && <Text style={[styles.cue, desktop && desktopAnswer.cue, { color: p.muted }]}>Change the number to try again.</Text>}
          </View>}
    </Frame>
  );
}

function Explanation({ item, attempt, back, review = false }: {
  item: FreshItem; attempt: FreshAttempt; back: Back; review?: boolean;
}) {
  const submitted = answerText(item, attempt.draft);
  const first = attempt.firstAnswer && answerText(item, attempt.firstAnswer);
  return <ScreenEnter>
    <Frame center figAfterHeading figAfter={swimComparison(item, true)}
      footer={<MainButton label={review ? 'Back to results' : 'Back to answer'} onPress={back} />}>
      <Title>{review ? item.title : 'Why?'}</Title>
      {review && <Prompt>{item.screen.prompt}</Prompt>}
      {hasFreshDiagram(item) && <FreshDiagram item={item} checked selected={attempt.draft.choice} />}
      {review && first && first !== submitted && <Body>{`First answer: **${first}**`}</Body>}
      <Body>{`Your answer: **${submitted}**`}</Body>
      <Body>{item.screen.why}</Body>
    </Frame>
  </ScreenEnter>;
}

const label = {
  independent: 'On your own', corrected: 'Corrected on retry', assisted: 'With a hint',
  revealed: 'Solution shown', incorrect: 'Not quite',
};

function Receipt({result, back, allowNext, from}: {
  result: FreshResult; back: Back; allowNext: boolean; from: 'me' | 'practice';
}) {
  const { palette: p } = useTheme();
  const [detail, setDetail] = useState<FreshAttempt>();
  const [offer, setOffer] = useState<FreshOffer | null>(null);
  const [card, setCard] = useState<string>();
  const { skillId, attempts, itemIds } = result;
  const close = () => {
    if (!detail) return back();
    focusAfter(keyboardPlayer(), `[data-testid="fresh-result-${attempts.indexOf(detail)}"]`);
    setDetail(undefined);
  };
  useScreenBack(close);
  useEffect(() => {
    if (!allowNext || result.starter || !attempts.length) return;
    let live = true;
    Promise.all([freshPractice.load(), freshPractice.registeredFinished()]).then(([state, registeredFinished]) => {
      if (!live || state.active) return;
      const next = freshOffer({ courseId: result.courseId, skillId, registeredFinished, seenFamilyIds: state.seenFamilyIds });
      if (next) setOffer(next);
      else {
        const earned = freshItem(itemIds[0])?.lessonId;
        if (earned && registeredFinished.has(earned)) setCard(earned);
      }
    }).catch(() => { /* An optional suggestion must never block the receipt itself. */ });
    return () => { live = false; };
  }, [result, skillId, allowNext, attempts, itemIds]);
  const selected = detail && freshItem(detail.itemId);
  const reminder = result.starter ? 'With equal times, compare distances.' : freshTakeaway(skillId);
  if (detail && selected) return <Explanation item={selected} attempt={detail} back={close} review />;
  return <ScreenEnter>
    <Frame center footer={<MainButton label="Done" onPress={back} />}>
      <View style={styles.entry}>
        <Text style={[styles.subject, {color:p.muted}]}>{freshSkillTitle(skillId) ?? 'Practice'}</Text>
        <Title>{practiceScore(attempts.map(a => a.outcome), itemIds.length)}</Title>
        {!result.complete && <Text style={[styles.cue, { color: p.muted }]}>Unchecked questions don’t count.</Text>}
      </View>
      {attempts.map((a, i) => {
        const item = freshItem(a.itemId);
        const title = item?.title ?? `Question ${i + 1}`;
        const outcome = a.correct && a.outcome === 'revealed' ? 'Correct after seeing the solution' : a.outcome ? label[a.outcome] : 'Checked';
        return <Pressable key={a.itemId} testID={`fresh-result-${i}`} accessibilityRole={item ? 'button' : 'text'} disabled={!item}
          accessibilityLabel={`${title}. ${outcome}`} onPress={() => {
            focusAfter(keyboardPlayer(), '[role="button"]');
            setDetail(a);
          }}
          style={({pressed}) => [styles.receiptRow, { borderTopColor: p.line, opacity: pressed ? 0.62 : 1 }]}>
          <Mark kind={a.correct ? 'ok' : 'bad'} size={18} color={a.correct ? p.okText : p.badText} />
          <View style={styles.fill}>
            <Text style={[styles.resultTitle, { color: p.ink }]}>{title}</Text>
            <Text style={[styles.resultDetail, { color: p.muted }]}>{outcome}</Text>
          </View>
          {item && <Art xml={uiIcon('forward')} width={20} color={p.muted} />}
        </Pressable>;
      })}
      {attempts.length > 0 && !!reminder && <Body>{reminder}</Body>}
      {offer && <Link label={`Try ${offer.count} more ${offer.count === 1 ? 'question' : 'questions'}`}
        onPress={() => router.replace({ pathname: '/practice/[mode]', params: {
          mode: 'fresh', courseId: result.courseId, skillId, from, count: String(offer.count),
        } })} />}
      {card && <Link label="Review the formula card" onPress={() => router.push({ pathname: '/notebook', params: { card } })} />}
    </Frame>
  </ScreenEnter>;
}

const styles = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  nav: { width: '100%', maxWidth: CONTENT_MAX + 32, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 6 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  segments: { flex: 1, gap: 4, flexDirection: 'row' },
  segment: { flex: 1, height: 7, borderRadius: 4 },
  label: { fontSize: 16, lineHeight: 22, fontFamily: font.bodySemi },
  link: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 6 },
  besideRetry: { maxWidth: '45%', paddingHorizontal: 0 },
  actions: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  verdict: { gap: 6 },
  verdictTitle: { flex: 1, minWidth: 0, fontSize: 22, lineHeight: 28, fontFamily: font.display },
  cue: { fontSize: 17, lineHeight: 23, fontFamily: font.bodyMedium },
  field: { fontFamily: font.body, fontSize: 19, minHeight: 54, borderRadius: 12, borderWidth: 1.5, padding: 14 },
  entry: { gap: 8 },
  subject: { fontSize: 19, lineHeight: 25, fontFamily: font.displaySemi },
  receiptRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, paddingTop: 10, minHeight: 58 },
  resultTitle: { fontSize: 18, lineHeight: 24, fontFamily: font.bodySemi },
  resultDetail: { fontSize: 16, lineHeight: 22, fontFamily: font.body },
});
