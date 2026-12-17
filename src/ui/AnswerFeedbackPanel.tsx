// The first course's VerdictSheet (5c4b9cd) used three distinct rows: result + Why?,
// a teaching sentence, then the full-width next action. Frame owns bottom positioning.
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius, touch } from '@/theme/tokens';
import { answerInk, desktopAnswer, isDesktopAnswer } from './desktop-answer';
import { feedback } from './feedback';
import { immediatePress, Pop } from './motion';
import { AnswerExplanation } from './AnswerExplanation';
import { shouldStampVerdict, verdictActivation } from './verdict-activation';
import { resultCopy, verdictStatus, type Verdict, type VerdictStage, verdictCopy } from './verdict-copy';

type Props = {
  /** Reserve the final height while the checked calculation is revealed. */
  measuring?: boolean;
  /** Keep a result on the action rather than repeating an identical heading above it. */
  condense?: boolean;
  verdict: Verdict; stage: VerdictStage; previewWhy?: boolean; explanation?: ReactNode; mark: ReactNode; children: ReactNode;
  /** A particular short surface may need the existing dialog even in landscape. */
  explanationDialog?: boolean;
  /** A short phone review may put its teaching sentence in the body instead. */
  announcement?: string;
};

/** Callers keep their grading, hint selection, persistence and navigation. This view cannot grade. */
export function AnswerFeedbackPanel(props: Props) {
  const { verdict, stage } = props;
  // Changing the verdict resets disclosure *before* the first new frame, not in an effect.
  return <Panel key={JSON.stringify([stage, verdict.tone, verdict.title, verdict.text, verdict.why, verdict.lead, props.previewWhy])} {...props} />;
}

/** Announce the same outcome and cue once, without the markup, hidden solution or button names. */
export function FeedbackAnnouncement({ message }: { message: string }) {
  const announcement = message.replace(/\*\*([^*]+)\*\*/g, '$1');
  const [live, setLive] = useState('');
  useEffect(() => {
    // RN Web's announceForAccessibility is a no-op. An already mounted status region
    // receives one update; don't announce the navigation/disclosure buttons too.
    if (Platform.OS === 'web') {
      const frame = requestAnimationFrame(() => setLive(announcement));
      return () => cancelAnimationFrame(frame);
    }
    AccessibilityInfo.announceForAccessibility(announcement);
  }, [announcement]);
  return Platform.OS === 'web' ? <Text aria-live="polite" aria-atomic={true} style={s.srOnly}>{live}</Text> : null;
}

function Panel({ verdict, stage, previewWhy, explanation, explanationDialog, mark, children, announcement, measuring, condense }: Props) {
  const { palette: p } = useTheme();
  const { height, width } = useWindowDimensions();
  const desktop = isDesktopAnswer(width, height);
  const result = answerInk(p, verdict.tone);
  const phone = width <= 520;
  const short = phone && height <= 680;
  const dialog = phone || explanationDialog;
  const { summary, detail } = verdictCopy(verdict, stage, previewWhy);
  const extra = stage !== 'retry' && explanation;
  const status = verdictStatus(verdict);
  const titleOnAction = !!(short && condense && status && verdict.title.replace(/[!.]$/, '') === resultCopy[status].label);
  const hasWhy = !!(detail || extra);
  const [open, setOpen] = useState(false);
  // Only a fresh submission gets a local ink cue. Reading Why? or restoring
  // a saved review must not restart it or animate the answer choices.
  const [stamp] = useState(() => shouldStampVerdict());
  const [moveFocus] = useState(() => verdictActivation().moveFocus);
  const panel = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    if (measuring || Platform.OS !== 'web' || !moveFocus) return;
    // When Check unmounts, Tab should not have to start over at Close the lesson.
    // Leave an active editor or an intentional focus change alone.
    const frame = requestAnimationFrame(() => {
      if (document.activeElement !== document.body || !(panel.current instanceof HTMLElement)) return;
      if (panel.current.closest('[aria-hidden="true"], [inert]')) return;
      panel.current.querySelector<HTMLElement>('[role="button"]:not([aria-disabled="true"])')?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [measuring, moveFocus]);
  const pages = [
    ...(detail ? [<Text key="reason" style={[s.reading, { color: p.ink }]}>{emphasis(detail)}</Text>] : []),
    ...(extra ? [extra] : []),
  ];
  return (
    <View ref={panel} testID={measuring ? undefined : 'answer-feedback-panel'}
      {...(measuring ? { pointerEvents: 'none' as const, 'aria-hidden': true, accessibilityElementsHidden: true,
        importantForAccessibility: 'no-hide-descendants' as const } : {})}
      style={[s.sheet, short && s.shortSheet, { backgroundColor: p.paper, borderColor: p.lineStrong },
        desktop && desktopAnswer.dock, desktop && { backgroundColor: result.paper, borderColor: result.paper }, measuring && s.measuring]}>
      {!measuring && <FeedbackAnnouncement message={[verdict.title, announcement ?? summary].filter(Boolean).join(' ')} />}
      {(!titleOnAction || hasWhy) && <View style={[s.head, short && s.shortHead, titleOnAction && s.onlyWhy]}>
        {!titleOnAction && <View style={[s.result, short && s.shortResult]}>
          {mark && <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
            style={[s.mark, short && s.shortMark, { backgroundColor: verdict.tone === 'ok' ? p.okBg : p.badBg }, desktop && desktopAnswer.mark, desktop && { backgroundColor: p.page }]}>
            {stamp ? <Pop trigger>{mark}</Pop> : mark}
          </View>}
          <Text accessibilityRole="header" style={[s.title, short && s.shortTitle, desktop && desktopAnswer.title, { color: desktop ? result.ink : p.ink }]}>{verdict.title}</Text>
        </View>}
        {hasWhy && (
          <Pressable {...immediatePress} disabled={measuring} accessibilityRole="button" accessibilityState={{ expanded: open }} aria-expanded={open}
            accessibilityLabel={open ? 'Hide explanation' : 'Why?'}
            onPress={event => {
              // Safari can leave focus outside a pointer-activated button. The
              // dialog restores the focused invoker on Close, Back or Escape.
              if (!open && dialog && Platform.OS === 'web' && event.currentTarget instanceof HTMLElement) {
                event.currentTarget.focus({ preventScroll: true });
              }
              if (!open) feedback.reveal();
              setOpen(!open);
            }}
            style={({ pressed }) => [s.toggle, short && s.shortToggle, { backgroundColor: desktop ? p.page : p.pillBg, opacity: pressed ? 0.75 : 1 }]}>
            <Text style={[s.toggleText, desktop && desktopAnswer.cue, { color: desktop ? result.ink : p.ink }]}>{open ? 'Hide' : 'Why?'}</Text>
          </Pressable>
        )}
      </View>}
      {!!(summary || (!dialog && open && (detail || extra))) && (
        <ScrollView key={String(open)} style={{ maxHeight: Math.max(66, Math.min(256, height * 0.28)) }}
          nestedScrollEnabled keyboardShouldPersistTaps="handled">
          {!!summary && <Text style={[s.body, desktop && desktopAnswer.cue, { color: p.ink }]}>{emphasis(summary)}</Text>}
          {!dialog && open && !!detail && <Text style={[s.body, s.detail, desktop && desktopAnswer.cue, { color: desktop ? p.ink : p.muted }]}>{emphasis(detail)}</Text>}
          {!dialog && open && extra}
        </ScrollView>
      )}
      <View style={[s.action, short && s.shortAction]}>{children}</View>
      {dialog && open && pages.length > 0 && <AnswerExplanation pages={pages} onClose={() => setOpen(false)} />}
    </View>
  );
}

function emphasis(text: string) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    i % 2 ? <Text key={i} style={{ fontFamily: font.bodyBold }}>{part.slice(2, -2)}</Text> : part);
}

const s = StyleSheet.create({
  measuring: { opacity: 0, ...(Platform.OS === 'web' ? { visibility: 'hidden' } : {}) },
  sheet: { alignSelf: 'stretch', borderWidth: 1, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    paddingHorizontal: 16, paddingTop: 10, paddingBottom: 12, gap: 7 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: touch },
  result: { flexDirection: 'row', alignItems: 'center', gap: 9, flexShrink: 1, minWidth: 0 },
  mark: { width: 30, height: 30, flexShrink: 0, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  title: { flexShrink: 1, fontSize: 24, fontFamily: font.display },
  body: { fontSize: 16, lineHeight: 23, fontFamily: font.bodyMedium },
  detail: { marginTop: 8 },
  reading: { fontFamily: font.body, fontSize: 21, lineHeight: 31 },
  toggle: { minHeight: touch, minWidth: 57, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  toggleText: { fontFamily: font.displaySemi, fontSize: 16 },
  action: { alignSelf: 'stretch', marginTop: 3 },
  // At 320×568 keep the figure visible even with "Correct on retry".
  // The cue keeps its full 16/23 type and the buttons retain their tap targets.
  shortSheet: { paddingHorizontal: 12, paddingTop: 8, paddingBottom: 10, gap: 5 },
  shortHead: { gap: 6, minHeight: 30 },
  onlyWhy: { justifyContent: 'flex-end' },
  shortResult: { gap: 6 },
  shortMark: { width: 26, height: 26 },
  shortTitle: { fontSize: 20 },
  shortToggle: { paddingHorizontal: 10 },
  shortAction: { marginTop: 1 },
  srOnly: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', opacity: 0 },
});
