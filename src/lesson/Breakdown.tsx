import { ReboundPractice } from '@/me/ReboundPractice';
// Start with the actual final-check result and one follow-up when the receipt
// supports it. The original drawing-sheet details remain available on request.
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useIsFocused } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { questionIds, type Lesson } from '@/content/types';
import { Sheet } from '@/figures/Sheet';
import { LessonFigureColumn } from '@/figures/lesson-column';
import { entriesOf, hasCompleteRibbon, minutesOf, onYourOwn, predictionMarks, predictionOf, reviewLine, ribbonLabel, ribbonOf, lessonVerdict, trippedUp } from '@/session/breakdown';
import { figNumbers, type LessonState, type Outcome, type Run } from '@/session/logic';
import { runReviewAnswers } from '@/practice/bank';
import { transferForRun } from '@/practice/motion-transfer';
import { useTheme } from '@/theme/ThemeContext';
import { readingType } from '@/theme/reading';
import { useDesktopAnswer } from '@/ui/desktop-answer';
import { colorOfLesson } from '@/theme/levelColor';
import { font, reward } from '@/theme/tokens';
import { MainButton, Mark, CloseIcon, useVerdictLock } from '@/ui/parts';
import { LessonRadio } from '@/ui/LessonRadio';
import { RadioGroup } from '@/ui/RadioGroup';
import { CONTENT_GUTTER, CONTENT_MAX, Frame } from './Frame';
import { LessonCheckAction } from './LessonCheckAction';

export type FocusReview = { id: string; title: string; cue: string; action: string; onPress: () => void };

type Props = {
  lesson: Lesson;
  state: LessonState;
  feel?: Run['feel'];
  feelFailed?: boolean;
  onRate: (choice: NonNullable<Run['feel']>) => void;
  onClose: () => void;
  onNext?: () => void;
  nextLabel: string;
  onDone: () => void;
  onReplay: () => void;
  focusReview?: FocusReview;
  missedActions?: readonly FocusReview[];
  onTransfer?: (id: string) => void;
  onAccelerationPilot?: () => void;
  onMicrometerLab?: () => void;
};

const CELL = 18; // a square of the ribbon

const FEELS: { id: NonNullable<Run['feel']>; label: string }[] = [
  { id: 'easy', label: 'Too easy' },
  { id: 'right', label: 'Just right' },
  { id: 'hard', label: 'Too hard' },
];

export function Breakdown({ lesson, state, feel, feelFailed, onRate, onClose, onNext, nextLabel,
  onDone, onReplay, focusReview, missedActions, onTransfer, onAccelerationPilot, onMicrometerLab }: Props) {
  const { palette: p } = useTheme();
  const c = colorOfLesson(lesson.id);
  const insets = useSafeAreaInsets();
  const ribbon = ribbonOf(lesson, state);
  const tripped = trippedUp(lesson, state).filter(({ id }) =>
    state.outcomes[id] === 'assisted' || state.outcomes[id] === 'revealed');
  const prediction = predictionOf(lesson, state);
  const marks = predictionMarks(lesson, state);
  const { score, selfMarked, stamp } = lessonVerdict(lesson, state);
  const scoreAvailable = stamp !== 'Incomplete record' && score.available > 0;
  const finalParts = new Set(lesson.skillCheck.flatMap(questionIds));
  // An absent outcome is not a recorded miss. Opening the summary never
  // assigns a result, and a wholly unreadable receipt provides no shortcut.
  const finalMisses = tripped.filter(({ id }) => finalParts.has(id));
  const hasSummary = scoreAvailable && finalMisses.length > 0;
  const review = hasSummary && finalMisses.some(({ id }) => id === focusReview?.id) ? focusReview : undefined;
  const [detail, setDetail] = useState<'review' | 'full'>();
  const [reviewFirst, setReviewFirst] = useState<string>();
  const view = hasSummary ? detail ?? 'summary' : 'full';
  // A solved follow-up can change the next offer when this route regains
  // focus. Keep the currently open step order fixed until explicitly closed.
  const reviewOrder = view === 'review' && reviewFirst
    ? [...finalMisses.filter(item => item.id === reviewFirst), ...finalMisses.filter(item => item.id !== reviewFirst)]
    : finalMisses;
  const fullPrompts = view === 'review' ? new Map(entriesOf(lesson).map(item => [item.id, item.prompt])) : undefined;
  const backRef = useRef<ComponentRef<typeof Pressable>>(null);
  const surface = useRef<ComponentRef<typeof View>>(null);
  const returnPart = useRef<string | undefined>(undefined);
  const moving = useRef(false);
  useEffect(() => {
    if (!moving.current || Platform.OS !== 'web') return;
    moving.current = false;
    const frame = requestAnimationFrame(() => {
      if (backRef.current instanceof HTMLElement) backRef.current.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [view]);
  const open = (next: typeof detail) => {
    moving.current = true;
    if (next === 'review') setReviewFirst(review?.id);
    setDetail(next);
  };
  const assistedLabel = score.partial === 0 ? 'after a hint' : score.partial === ribbon.counts.assisted ? 'partial credit' : 'hint or partial credit';
  const reviewCount = runReviewAnswers(lesson, state).filter(it => it.outcome !== 'independent').length;
  // Back to results and Next part can sit under the very same fingertip.
  // Reuse the brief pointer-only guard when the existing result regains focus.
  const focused = useIsFocused();
  const returning = useVerdictLock(focused);
  const tryReview = (item: FocusReview) => {
    if (Platform.OS === 'web' && document.activeElement?.matches(':focus-visible')) returnPart.current = item.id;
    item.onPress();
  };
  useEffect(() => {
    if (!focused || Platform.OS !== 'web' || !returnPart.current) return;
    const frame = requestAnimationFrame(() => {
      const part = returnPart.current;
      returnPart.current = undefined;
      if (!(surface.current instanceof HTMLElement) || !part) return;
      const active = document.activeElement;
      if (active instanceof HTMLElement && surface.current.contains(active) && !active.closest('[inert],[aria-hidden=true]')
        && active.getBoundingClientRect().height > 0) return;
      const id = view === 'review' ? 'lesson-review-step-' + part : 'lesson-revisit-steps';
      const target = surface.current.querySelector<HTMLElement>('[data-testid="' + id + '"]');
      if (target && !target.closest('[inert],[aria-hidden=true]') && target.getBoundingClientRect().height > 0) {
        if (view === 'review') target.tabIndex = -1;
        target.focus({ preventScroll: true });
      } else if (backRef.current instanceof HTMLElement) backRef.current.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [focused, view]);
  const desktop = useDesktopAnswer();
  const type = desktop ? readingType.wide : readingType.compact;
  const transfer = onTransfer ? transferForRun(lesson.id, state.outcomes) : undefined;
  const { width, height, fontScale } = useWindowDimensions();
  const tightSummary = view === 'summary' && !desktop && (width < 360 || height - insets.top - insets.bottom < 645);
  // A local experiment is not a recorded prediction. Only lessons with a
  // prediction step can have a meaningful third result, even on a replay.
  const includesPrediction = lesson.story.some(screen => screen.kind === 'predict');
  const columns = includesPrediction ? 3 : 2;
  const statsWidth = Math.max(0, Math.min(width - 2 * CONTENT_GUTTER, CONTENT_MAX));
  const compact = statsWidth < 328;
  const weighted = compact && includesPrediction;
  const labelWidth = (statsWidth - columns - 1) / columns * (weighted ? 1.08 : 1) - (compact ? 16 : 24);
  // Don't clip the longest label or scale type down to squeeze it onto a narrow screen.
  const stacked = labelWidth < 90 * fontScale;
  const rule = [styles.rule, stacked && styles.stackedRule, { backgroundColor: p.paperLine }] as const;
  const cell = { compact, stacked, weighted, caption: type.context };
  const reviewCard = review && <View style={[styles.focusCard, { backgroundColor: p.paper }]}>
    <LessonCheckAction testID="lesson-miss-action" check={review} onPress={() => tryReview(review)} note="Ungraded" embedded />
    {!!review.cue && <Text style={[styles.body, type.answer, styles.focusCue, { color: p.ink, borderTopColor: p.line }]}>{review.cue}</Text>}
  </View>;
  const footer = <MainButton label={nextLabel} onPress={onNext ?? onDone} tone="level" color={c} />;
  const displayedScore = scoreAvailable ? `${score.earned}/${score.available} marks in the final check` : 'No complete score saved';
  const scoreBlock = (
    <View style={styles.scoreBlock}>
      <Text style={[styles.lessonName, type.context, { color: p.muted }]}>{lesson.title}</Text>
      <Text testID="lesson-breakdown-score" accessibilityLabel={displayedScore} style={[styles.score, type.subsection, { color: p.ink }]}>
        {tightSummary ? `${score.earned}/${score.available} final marks` : displayedScore}
      </Text>
      {selfMarked && <Text accessibilityLabel="Written explanations are self-assessed." style={[styles.note, type.context, { color: p.muted }]}>
        {tightSummary ? 'Includes self-assessment' : 'Written explanations are self-assessed.'}
      </Text>}
    </View>
  );

  return (
    <View ref={surface} pointerEvents={returning ? 'box-only' : 'auto'}
      style={{ flex: 1, paddingTop: insets.top + 8, paddingBottom: insets.bottom, backgroundColor: p.page }}>
      <View style={styles.bar}>
        <Pressable ref={backRef} accessibilityRole="button" accessibilityLabel={hasSummary && view !== 'summary' ? 'Back to results overview' : 'Close breakdown'}
          onPress={hasSummary && view !== 'summary' ? () => open(undefined) : onClose}
          style={({ pressed }) => [styles.close, { backgroundColor: pressed ? p.selectBg : p.page }]}>
          <CloseIcon color={p.muted} size={20} />
        </Pressable>
        <Text accessibilityRole="header" style={[styles.title, type.subsection, { color: p.ink }]}>Your breakdown</Text>
      </View>
      {view === 'summary' ? (
        <View style={styles.summary} testID="lesson-breakdown-overview">
          <ScrollView bounces={false} alwaysBounceVertical={false} contentContainerStyle={styles.summaryReading}>
            <View style={[styles.summaryColumn, tightSummary && styles.summaryColumnTight]}>
              {scoreBlock}
              {lesson.id === 'momentum' ? <ReboundPractice replace={review?.id === 'rebound.a'} fallback={reviewCard} /> : reviewCard}
              <View style={[styles.summaryActions, tightSummary && styles.summaryActionsTight]}>
                <Pressable testID="lesson-revisit-steps" accessibilityRole="button"
                  accessibilityLabel={finalMisses.length === 1 ? 'Review this step' : `Review ${finalMisses.length} steps`}
                  onPress={() => open('review')}
                  style={({ pressed }) => [styles.summaryLink, tightSummary && styles.summaryLinkTight, { opacity: pressed ? .65 : 1 }]}>
                  <Text style={[styles.link, type.action, { color: p.forceText }]}>
                    {tightSummary ? (finalMisses.length === 1 ? 'Review step' : 'Review steps')
                      : finalMisses.length === 1 ? 'Review this step' : `Review ${finalMisses.length} steps`}
                  </Text>
                </Pressable>
                <Pressable testID="lesson-full-breakdown" accessibilityRole="button" accessibilityLabel="Full breakdown"
                  onPress={() => open('full')}
                  style={({ pressed }) => [styles.summaryLink, tightSummary && styles.summaryLinkTight, { opacity: pressed ? .65 : 1 }]}>
                  <Text style={[styles.link, type.action, { color: p.muted }]}>{tightSummary ? 'Full results' : 'Full breakdown'}</Text>
                </Pressable>
              </View>
            </View>
          </ScrollView>
          <View style={styles.summaryFooter}><View style={styles.summaryFooterColumn}>{footer}</View></View>
        </View>
      ) : view === 'review' ? (
        <Frame key="review" settleOnOpen footer={footer}>
          {reviewOrder.map((t, i) => <MissedStep key={t.id} item={{ ...t, prompt: fullPrompts?.get(t.id) ?? t.prompt }}
            review action={missedActions?.find(item => item.id === t.id)} onTry={tryReview}
            heading={reviewOrder.length === 1 ? 'Review this step' : `Step ${i + 1} of ${reviewOrder.length}`} />)}
        </Frame>
      ) : <Frame key="full" settleOnOpen footer={footer}>
        {scoreBlock}
        {lesson.id === 'momentum' && <ReboundPractice />}

        {/* Legacy missing outcomes are not evidence that an answer was shown. */}
        {scoreAvailable && hasCompleteRibbon(ribbon, state) && <>
        <View style={styles.statsSection}>
          <Text style={[styles.statsScope, type.action, { color: p.ink }]}>Across the whole lesson</Text>
          <View style={[styles.table, stacked && styles.stackedTable, { backgroundColor: p.paper, borderColor: p.paperLine }]}>
            <Cell {...cell} label="On your own" a11y={`On your own across the lesson: ${onYourOwn(ribbon.counts).replace('/', ' of ')} checks`}>
              <Text style={[styles.value, { color: p.ink }]}>{onYourOwn(ribbon.counts)}</Text>
            </Cell>
            <View style={rule} />
            <Cell {...cell} short label="Time" a11y={`Time: ${minutesOf(state.activeMs)} min`}>
              <Text style={[styles.value, { color: p.ink }]}>{minutesOf(state.activeMs)} <Text style={styles.unit}>min</Text></Text>
            </Cell>
            {includesPrediction && (
              <>
                <View style={rule} />
                <Cell {...cell} label="Prediction" a11y={marks ? `Prediction: ${marks.map((m) => (m ? 'right' : 'wrong')).join(', then ')}` : 'No prediction'}>
                  {marks ? (
                    <View style={styles.marks}>
                      {marks.map((ok, i) => (
                        <View key={i} style={styles.marks}>
                          {i > 0 && <Text style={[styles.arrow, { color: p.muted }]}>→</Text>}
                          <Mark kind={ok ? 'ok' : 'bad'} color={ok ? p.ok : p.bad} size={24} />
                        </View>
                      ))}
                    </View>
                  ) : <Text style={[styles.value, { color: p.muted }]}>—</Text>}
                </Cell>
              </>
            )}
          </View>
        </View>

        {/* a square for every graded question */}
        <View style={{ gap: 12 }}>
          <View accessible accessibilityLabel={ribbonLabel(ribbon.counts, assistedLabel)} style={{ gap: 12 }}>
            {ribbon.groups.map((g) => (
              <View key={g.label} style={{ gap: 6 }}>
                <Text style={[styles.caption, type.context, { color: p.muted }]}>{g.label}</Text>
                <View style={styles.cells}>
                  {g.cells.map((cell) => (
                    <View key={cell.id} style={[styles.cell, cellStyle(cell.outcome, c.main, p)]} />
                  ))}
                </View>
              </View>
            ))}
          </View>
          <View style={styles.legend}>
            <Key outcome="independent" color={c.main} text="On your own" />
            <Key outcome="assisted" color={c.main} text={assistedLabel[0].toUpperCase() + assistedLabel.slice(1)} />
            <Key outcome="revealed" color={c.main} text="Answer shown" />
          </View>
        </View>
        </>}

        {tripped.map((t, i) => <MissedStep key={t.id} item={t}
          heading={tripped.length === 1 ? 'What to revisit' : `What to revisit · ${i + 1} of ${tripped.length}`} />)}

        {prediction && (
          <View style={{ gap: 6 }}>
            <Text style={[styles.h, type.subsection, { color: p.ink }]}>Your prediction</Text>
            <Text style={[styles.body, type.answer, { color: p.muted }]}>You said: {prediction.you}</Text>
            <Text style={[styles.body, type.answer, { color: p.ink }]}>It was: {prediction.was}</Text>
          </View>
        )}

        {/* Keep the full solved diagram and principle available on request.
            Motion uses its own live scene; its archived figures can refer to
            different trials, so never pair them with a new observation.
            Reserve the solved figure's real width even before onLayout and
            while another route covers it. Its height affects the page count. */}
        {lesson.edition !== 'motion' && <LessonFigureColumn.Provider value={statsWidth}>
          <Sheet fig={lesson.recap.fig} n={figNumbers(lesson).count + 1} caption="the puzzle, solved" />
        </LessonFigureColumn.Provider>}
        <View style={{ gap: 6 }}>
          <Text style={[styles.body, type.answer, { color: p.ink }]}>{lesson.recap.text}</Text>
          <Text style={[styles.note, type.context, { color: p.muted }]}>Notebook · {lesson.card.formula}</Text>
        </View>

        {scoreAvailable && (reviewCount > 0 || tripped.length > 0) && (
          <View style={{ gap: 6 }}>
            <Text style={[styles.h, type.subsection, { color: p.ink }]}>Review later</Text>
            <Text style={[styles.body, type.answer, { color: p.ink }]}>{reviewCount === 0 ? 'No questions are queued from this run.' : reviewLine(reviewCount)}</Text>
          </View>
        )}

        {transfer && onTransfer && (
          <View style={[styles.transfer, { borderColor: p.paperLine, backgroundColor: p.paper }]}>
            <Text style={[styles.h, type.subsection, { color: p.ink }]}>{review ? 'Solve a numerical problem' : 'Try a similar problem'}</Text>
            <Text style={[styles.body, type.answer, { color: p.muted }]}>Type a value and unit. Your lesson score stays the same.</Text>
            <MainButton label="Start one question" onPress={() => onTransfer(transfer.id)} shape="soft" />
          </View>
        )}

        {onMicrometerLab && (
          <View>
            <Text style={[styles.body, type.answer, { color: p.ink }]}>Can three matching readings all be wrong?</Text>
            <Pressable accessibilityRole="button" onPress={onMicrometerLab}
              style={({ pressed }) => [styles.labLink, { opacity: pressed ? 0.7 : 1 }]}>
              <Text style={[styles.body, type.answer, { color: p.forceText, textDecorationLine: 'underline' }]}>Try the micrometer lab</Text>
            </Pressable>
          </View>
        )}

        {onAccelerationPilot && (
          <View style={[styles.transfer, { borderColor: p.paperLine, backgroundColor: p.paper }]}>
            <Text style={[styles.h, type.subsection, { color: p.ink }]}>Optional Motion pilot</Text>
            <Text style={[styles.body, type.answer, { color: p.muted }]}>Use an acceleration graph to work out when a trolley turns.</Text>
            <MainButton label="Preview acceleration graphs" onPress={onAccelerationPilot} shape="soft" />
          </View>
        )}

        <View style={{ gap: 10 }}>
          <Text style={[styles.h, type.subsection, { color: p.ink }]}>How was it?</Text>
          <RadioGroup style={styles.feels} accessibilityLabel="How was it?">
            {FEELS.map((f) => {
              const on = feel === f.id;
              return (
                <LessonRadio
                  key={f.id}
                  accessibilityState={{ checked: on }}
                  onPress={() => onRate(f.id)}
                  style={[styles.pill, { borderColor: on ? p.select : p.line, backgroundColor: on ? p.selectBg : p.page }]}
                >
                  <Text style={[styles.pillText, type.context, { color: on ? p.forceText : p.ink }]}>{f.label}</Text>
                </LessonRadio>
              );
            })}
          </RadioGroup>
          {feelFailed && <Text accessibilityLiveRegion="polite" style={[styles.body, type.answer, { color: p.muted }]}>
            Couldn’t save your rating. Tap it to retry.
          </Text>}

          {/* One last block: never turn to an otherwise empty page for two links. */}
          <View style={styles.links}>
            {onNext && (
              <Pressable accessibilityRole="button" accessibilityLabel="Back to the map" onPress={onDone} style={styles.linkButton}>
                <Text style={[styles.link, type.context, { color: p.muted }]}>Back to the map</Text>
              </Pressable>
            )}
            <Pressable accessibilityRole="button" accessibilityLabel="Play the lesson again" onPress={onReplay} style={styles.linkButton}>
              <Text style={[styles.link, type.context, { color: p.muted }]}>Play again</Text>
            </Pressable>
          </View>
        </View>
      </Frame>}
    </View>
  );
}

function MissedStep({ item, heading, action, review, onTry }: {
  item: ReturnType<typeof trippedUp>[number]; heading: string; action?: FocusReview; review?: boolean; onTry?: (action: FocusReview) => void;
}) {
  const { palette: p } = useTheme();
  const type = useDesktopAnswer() ? readingType.wide : readingType.compact;
  const reason = <Text style={[styles.body, type.answer, { color: p.ink }]}>{item.note}</Text>;
  return <View testID={review ? 'lesson-review-step-' + item.id : undefined} style={styles.reviewStep}>
    <Text accessibilityRole="header" style={[styles.h, type.subsection, { color: p.ink }]}>{heading}</Text>
    {action && onTry && <LessonCheckAction testID={'lesson-step-action-' + item.id} check={action}
      onPress={() => onTry(action)} note="Ungraded" />}
    {review && reason}
    <View style={[styles.trip, { borderColor: p.line }]}>
      <Text style={[styles.tripQ, type.answer, { color: p.ink }]}>{item.prompt}</Text>
      {!!item.picked && <Text style={[styles.body, type.answer, { color: p.muted }]}>First answer: {item.picked}</Text>}
      {!review && reason}
    </View>
  </View>;
}

/** The look of a square: yellow when earned alone, a level-coloured outline with a hint, grey when the answer was shown. */
function cellStyle(o: Outcome, level: string, p: { disabled: string; lineStrong: string }) {
  if (o === 'independent') return { backgroundColor: reward.face };
  if (o === 'assisted') return { borderWidth: 2, borderColor: level };
  return { backgroundColor: p.disabled, borderWidth: 1.5, borderColor: p.lineStrong };
}

function Cell({ label, a11y, children, compact, stacked, weighted, short, caption }: {
  label: string; a11y: string; children: React.ReactNode; compact: boolean; stacked: boolean; weighted: boolean; short?: boolean; caption: { fontSize: number; lineHeight: number };
}) {
  const { palette: p } = useTheme();
  return (
    <View style={[styles.cellBox, compact && styles.compactCell,
      stacked ? styles.stackedCell : !weighted ? styles.equalCell : short ? styles.shortCell : styles.labelCell]}
      accessible accessibilityLabel={a11y}>
      <Text style={[styles.caption, caption, { color: p.muted }]}>{label}</Text>
      <View style={styles.statValue}>{children}</View>
    </View>
  );
}

function Key({ outcome, color, text }: { outcome: Outcome; color: string; text: string }) {
  const { palette: p } = useTheme();
  const type = useDesktopAnswer() ? readingType.wide : readingType.compact;
  return (
    <View style={styles.key}>
      <View style={[styles.keyCell, cellStyle(outcome, color, p)]} />
      <Text style={[styles.keyText, type.context, { color: p.muted }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 8 },
  close: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontFamily: font.display, fontSize: 25, lineHeight: 31, letterSpacing: -0.4 },
  score: { fontFamily: font.display, fontSize: 19, lineHeight: 25 },
  scoreBlock: { gap: 4 },
  summary: { flex: 1, minHeight: 0 },
  summaryReading: { paddingHorizontal: CONTENT_GUTTER, paddingVertical: 12, alignItems: 'center' },
  summaryColumn: { width: '100%', maxWidth: CONTENT_MAX, gap: 14 },
  summaryColumnTight: { gap: 8 },
  focusCard: { borderRadius: 16, paddingHorizontal: 12, paddingVertical: 4, gap: 0 },
  focusCue: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 6, paddingBottom: 8 },
  summaryActions: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 18 },
  summaryActionsTight: { flexWrap: 'nowrap', columnGap: 6 },
  summaryLink: { minHeight: 44, justifyContent: 'center' },
  summaryLinkTight: { flex: 1, alignItems: 'center' },
  summaryFooter: { alignItems: 'center', paddingHorizontal: CONTENT_GUTTER, paddingTop: 6, paddingBottom: 12 },
  summaryFooterColumn: { width: '100%', maxWidth: CONTENT_MAX },
  reviewStep: { gap: 10 },
  note: { fontFamily: font.body, fontSize: 16, lineHeight: 22 },
  lessonName: { fontFamily: font.bodyMedium, fontSize: 17 },
  statsSection: { gap: 7 },
  statsScope: { fontFamily: font.bodySemi, fontSize: 16, lineHeight: 22 },
  table: { flexDirection: 'row', borderWidth: 1, borderRadius: 4, paddingVertical: 14 },
  stackedTable: { flexDirection: 'column', paddingVertical: 4 },
  cellBox: { paddingHorizontal: 12, gap: 6 },
  equalCell: { flex: 1 },
  compactCell: { paddingHorizontal: 8 },
  // On phone screens the Time value is short; lend space to the long labels and prediction icons.
  shortCell: { flex: 0.84 },
  labelCell: { flex: 1.08 },
  stackedCell: { paddingHorizontal: 12, paddingVertical: 8, gap: 4 },
  statValue: { minHeight: 32, justifyContent: 'center' },
  rule: { width: 1, marginVertical: 2 },
  stackedRule: { height: 1, width: 'auto', marginHorizontal: 12, marginVertical: 0 },
  caption: { fontFamily: font.bodySemi },
  value: { fontFamily: font.display, fontSize: 24, lineHeight: 30, fontVariant: ['tabular-nums'] },
  unit: { fontFamily: font.bodyMedium, fontSize: 16 },
  marks: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  arrow: { fontFamily: font.display, fontSize: 18 },
  cells: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  cell: { width: CELL, height: CELL, borderRadius: 4 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 6 },
  key: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  keyCell: { width: 12, height: 12, borderRadius: 3 },
  keyText: { fontFamily: font.body, fontSize: 14 },
  labLink: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  transfer: { gap: 10, padding: 12, borderWidth: 1, borderRadius: 10 },
  h: { fontFamily: font.display, fontSize: 19 },
  body: { fontFamily: font.body, fontSize: 16, lineHeight: 23 },
  trip: { borderLeftWidth: 3, paddingLeft: 12, gap: 4 },
  tripQ: { fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 23 },
  feels: { flexDirection: 'row', gap: 8 },
  pill: { flex: 1, minHeight: 44, borderWidth: 2, borderRadius: 22, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  pillText: { fontFamily: font.bodyMedium, fontSize: 15, textAlign: 'center' },
  links: { flexDirection: 'row', gap: 8 },
  linkButton: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  link: { fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 22, textAlign: 'center', textDecorationLine: 'underline' },
});
