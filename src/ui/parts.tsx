// Shared pieces: icons, the main button (dark pill with a bottom lip), answer cards, the verdict sheet.
import { Children, useId, useLayoutEffect, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { LessonRadio } from '@/ui/LessonRadio';
import { RadioGroup } from '@/ui/RadioGroup';
import Svg, { Path, Rect } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';
import { font, LIP, palette as lightPalette, radius, touch } from '@/theme/tokens';
import { immediatePress, Pop, useReducedMotionPref } from './motion';
import { answerInk, desktopAnswer, useDesktopAnswer } from './desktop-answer';
import { AnswerFeedbackPanel } from './AnswerFeedbackPanel';
import { recordPrimaryPress, shouldStampVerdict, verdictActivation } from './verdict-activation';
import { resultCopy, verdictStage, verdictStatus, type ResultStatus, type Verdict, type VerdictStage } from './verdict-copy';

const lightInk = lightPalette.ink; // ink on the white button, the same in both themes

export { useReducedMotionPref };

// ── Icons ────────────────────────────────────────────────────────────────────────────────

export function Mark({ kind, color, size = 16 }: { kind: 'ok' | 'bad'; color: string; size?: number }) {
  const d = kind === 'ok' ? 'M3 8.5l3.2 3.2L13 4.6' : 'M4 4l8 8M12 4l-8 8';
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16">
      <Path d={d} stroke={color} strokeWidth={2.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function CloseIcon({ color, size = 18 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16">
      <Path d="M3 3l10 10M13 3L3 13" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

/** The small square badge in the corner of a right or wrong card. */
function CornerBadge({ kind, color }: { kind: 'ok' | 'bad'; color: string }) {
  const { palette: p } = useTheme();
  const [stamp] = useState(shouldStampVerdict);
  return (
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.badge} pointerEvents="none">
      <Pop trigger={stamp}>
        <Svg width={24} height={24} viewBox="0 0 24 24">
          <Rect x={0} y={0} width={24} height={24} rx={6} fill={color} />
          <Path d={kind === 'ok' ? 'M6.5 12.5l3.5 3.5 7.5-8' : 'M7.5 7.5l9 9M16.5 7.5l-9 9'} stroke={p.onPrimary} strokeWidth={2.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </Pop>
    </View>
  );
}

// ── The main button ──────────────────────────────────────────────────────────────────────

/** white: the one button on a screen filled with a level colour (the Skill check splash). */
export type Tone = 'primary' | 'ok' | 'level' | 'white';

type MainButtonProps = {
  testID?: string;
  resultTone?: Verdict['tone'];
  resultStatus?: ResultStatus;
  buttonRef?: Ref<ComponentRef<typeof Pressable>>; label: string; onPress?: () => void;
  disabled?: boolean; keepToneWhenDisabled?: boolean; tone?: Tone;
  color?: { main: string; lip: string }; shape?: 'pill' | 'soft';
};

/** Only newly revealed verdict actions share this short lock. Never delay the reason or Why?. */
export function useVerdictLock(present = true) {
  const [locked, setLocked] = useState(false);
  useLayoutEffect(() => {
    const remaining = present ? verdictActivation().lockMs : 0;
    setLocked(remaining > 0);
    if (remaining <= 0) return;
    const timer = setTimeout(() => setLocked(false), remaining);
    return () => clearTimeout(timer);
  }, [present]);
  return locked;
}

export function VerdictButton(props: MainButtonProps) {
  const locked = useVerdictLock();
  return <MainButton {...props} disabled={props.disabled || locked}
    keepToneWhenDisabled={props.keepToneWhenDisabled || (locked && !props.disabled)} />;
}

/** The one main button per screen: a pill with a darker lip underneath that it presses into. */
/** `shape`: the pill of every screen, or 'soft' — a rounded rectangle, for a button inside a card. */
export function MainButton({ buttonRef, testID, resultTone, resultStatus, label, onPress, disabled, keepToneWhenDisabled = false, tone = 'primary', color, shape = 'pill' }: MainButtonProps) {
  const { palette: p } = useTheme();
  const reduced = useReducedMotionPref();
  const desktop = useDesktopAnswer();
  // Sink immediately. Release only the face, so neither the hit target nor
  // the measured footer moves. Actions still commit exclusively on release.
  const depth = useSharedValue(0);
  const face = useAnimatedStyle(() => ({ transform: [{ translateY: reduced ? 0 : depth.get() }] }));
  const statusID = 'action-status-' + useId();
  const status = resultStatus ? resultCopy[resultStatus] : undefined;
  const result = status ? answerInk(p, status.tone) : desktop && resultTone ? answerInk(p, resultTone) : null;
  const blocked = disabled || !onPress;
  // Brief transition locks should not flash intermediate disabled colours.
  const muted = blocked && !keepToneWhenDisabled;
  const main = muted ? p.disabled : result ? result.fill : tone === 'white' ? '#FFFFFF' : tone === 'ok' ? p.ok : tone === 'level' && color ? color.main : p.primary;
  const lip = muted ? p.disabledLip : result ? result.lip : tone === 'white' ? 'rgba(0,0,0,0.22)' : tone === 'ok' ? p.okLip : tone === 'level' && color ? color.lip : p.primaryLip;
  // the white button keeps dark ink and a level-coloured one keeps white text in both themes
  const ink = muted ? p.onDisabled : tone === 'white' ? lightInk : tone === 'level' && color ? '#FFFFFF' : p.onPrimary;
  const statusInk = muted && status && result && status.tone !== 'neutral' ? result.ink : ink;
  return (
    <Pressable {...immediatePress} ref={buttonRef} testID={testID} accessibilityRole="button" accessibilityState={{ disabled: blocked }} disabled={blocked}
      onPressIn={() => depth.set(reduced ? 0 : LIP)}
      onPressOut={() => depth.set(reduced ? 0 : withTiming(0, { duration: 165, easing: Easing.out(Easing.cubic) }))}
      accessibilityLabel={status ? label : undefined}
      accessibilityHint={status && Platform.OS !== 'web' ? status.label : undefined}
      {...(status && Platform.OS === 'web' ? { 'aria-describedby': statusID } : {})}
      onPress={event => {
        if (blocked) return;
        recordPrimaryPress(event.nativeEvent, Platform.OS === 'web');
        onPress();
      }} style={({ pressed }) => [styles.buttonWrap, status && styles.checkedWrap, shape === 'soft' && styles.soft,
        { backgroundColor: pressed && reduced ? main : lip }]}>
      <Animated.View style={[styles.button, status && styles.checkedButton, shape === 'soft' && styles.soft,
          { backgroundColor: main }, face]}>
          {status && <View style={styles.buttonVerdict} testID="button-verdict">
            <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              {status.tone === 'neutral' ? <Svg width={16} height={16} viewBox="0 0 16 16">
                <Path d="M3 8h10" stroke={statusInk} strokeWidth={2.4} strokeLinecap="round" />
              </Svg> : <Mark kind={status.tone} color={statusInk} />}
            </View>
            <Text nativeID={statusID}
              style={[styles.buttonText, desktop && desktopAnswer.button, styles.buttonVerdictText, { color: statusInk }]}
              maxFontSizeMultiplier={1.3}>{status.label}</Text>
          </View>}
          <Text style={[styles.buttonText, desktop && desktopAnswer.button,
            status && styles.checkedAction, { color: ink }]} maxFontSizeMultiplier={1.3}>{label}</Text>
      </Animated.View>
    </Pressable>
  );
}

/** A small secondary pill ("Why?", "Try again" on a sheet). */
export function PillButton({ label, onPress, color, bg }: { label: string; onPress: () => void; color: string; bg: string }) {
  return (
    <Pressable {...immediatePress} accessibilityRole="button" onPress={onPress} hitSlop={6} style={({ pressed }) => [styles.pill, { backgroundColor: bg, opacity: pressed ? 0.75 : 1 }]}>
      <Text style={[styles.pillText, { color }]}>{label}</Text>
    </Pressable>
  );
}

// ── Answer cards ─────────────────────────────────────────────────────────────────────────

export type CardState = 'idle' | 'selected' | 'right' | 'wrong' | 'dim';

/** One answer card. Right and wrong get a corner badge and words for screen readers, never colour alone. */
export function OptionCard({ label, spokenLabel, state, onPress, disabled, compact, checked }: {
  label: string; spokenLabel?: string; state: CardState; onPress: () => void; disabled?: boolean; compact?: boolean;
  /** The learner's pick, independent of which answer is revealed as correct. */
  checked?: boolean;
}) {
  const { palette: p } = useTheme();

  const desktop = useDesktopAnswer();
  const border = state === 'selected' ? p.select : state === 'right' ? p.ok : state === 'wrong' ? p.bad : p.line;
  const bg = state === 'right' ? p.okBg : state === 'wrong' ? p.badBg : state === 'selected' ? p.selectBg : p.page;
  const color = state === 'right' ? p.okText : state === 'wrong' ? p.badText : state === 'dim' ? p.faint : p.ink;
  const said = state === 'right' ? ', correct' : state === 'wrong' ? ', incorrect' : '';
  return (
    <View style={compact && styles.compactSlot}>
      <LessonRadio {...immediatePress}
        accessibilityState={{ checked: checked ?? (state === 'selected'), disabled }}
        accessibilityLabel={(spokenLabel ?? label) + said}
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [
          styles.card,
          compact && styles.cardCompact,
          { borderColor: border, backgroundColor: pressed && state === 'idle' ? p.selectBg : bg },
          state === 'selected' && styles.cardSelected,
          pressed && styles.cardPressed,
        ]}
      >
        <Text style={[styles.cardText, desktop && desktopAnswer.cue, compact && { textAlign: 'center' }, { color }]} maxFontSizeMultiplier={1.3}>
          {label}
        </Text>
      </LessonRadio>
      {(state === 'right' || state === 'wrong') && <CornerBadge kind={state === 'right' ? 'ok' : 'bad'} color={state === 'right' ? p.ok : p.bad} />}
    </View>
  );
}

export function OptionList({ children, grid, columns, accessibilityLabel }: { children: ReactNode; grid?: boolean; columns?: 2; accessibilityLabel?: string }) {
  const options = columns === 2 ? Children.toArray(children) : undefined;
  return (
    <RadioGroup accessibilityLabel={accessibilityLabel} style={grid ? styles.grid : styles.list}>
      {options ? Array.from({ length: Math.ceil(options.length / 2) }, (_, row) => (
        <View key={row} style={styles.optionRow}>{options.slice(row * 2, row * 2 + 2)}</View>
      )) : children}
    </RadioGroup>
  );
}

// ── Answer footer ────────────────────────────────────────────────────────────────────────

export type { Verdict } from './verdict-copy';

/** Separate verdict, teaching reason and full-width action as in the first course's VerdictSheet. */
export function VerdictFooter({ verdict, button, previewWhy = true, stage, explanation, explanationDialog, announcement, measuring, condense }: {
  verdict: Verdict; button: { label: string; onPress: () => void; disabled?: boolean };
  previewWhy?: boolean; stage?: VerdictStage; explanation?: ReactNode; explanationDialog?: boolean; announcement?: string; measuring?: boolean; condense?: boolean;
}) {
  const { palette: p } = useTheme();
  const desktop = useDesktopAnswer();
  const ok = verdict.tone === 'ok';
  return (
    <AnswerFeedbackPanel condense={condense} measuring={measuring} verdict={verdict} stage={stage ?? verdictStage(button.label)} previewWhy={previewWhy} explanation={explanation} explanationDialog={explanationDialog} announcement={announcement}
      mark={verdict.tone === 'neutral' ? null : <Mark kind={ok ? 'ok' : 'bad'} size={desktop ? 26 : 20} color={ok ? p.okText : p.badText} />}>
      <VerdictButton {...button} resultStatus={verdictStatus(verdict)} disabled={measuring || button.disabled} />
    </AnswerFeedbackPanel>
  );
}

const styles = StyleSheet.create({
  buttonWrap: { borderRadius: radius.pill, paddingBottom: LIP, alignSelf: 'stretch' },
  button: { minHeight: 54, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  soft: { borderRadius: 16 },
  // Keep the action on the same row when it has room; at large type each
  // part may wrap independently without shrinking the text or tap surface.
  checkedWrap: { borderRadius: radius.m },
  checkedButton: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-around',
    alignItems: 'center', alignContent: 'center', columnGap: 10, rowGap: 2, paddingVertical: 6, paddingHorizontal: 12, borderRadius: radius.m },
  buttonVerdict: { flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 1 },
  buttonVerdictText: { flexShrink: 1, textAlign: 'center' },
  checkedAction: { flexShrink: 1, textAlign: 'center' },
  buttonText: { textAlign: 'center', fontSize: 18, fontFamily: font.displaySemi, letterSpacing: 0.2 },
  pill: { minHeight: touch, paddingHorizontal: 18, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  pillText: { fontSize: 16, fontFamily: font.displaySemi },
  list: { gap: 10, alignSelf: 'stretch' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignSelf: 'stretch' },
  card: { borderWidth: 2, borderRadius: radius.m, minHeight: 58, paddingHorizontal: 18, paddingVertical: 14, justifyContent: 'center' },
  // Grow the lip into the padding, not the next option or a new phone page.
  cardPressed: { opacity: .84 },
  cardSelected: { borderBottomWidth: 2 + LIP, paddingBottom: 14 - LIP },
  optionRow: { flexDirection: 'row', gap: 10, alignItems: 'stretch' },
  compactSlot: { flex: 1, minWidth: 0 },
  cardCompact: { paddingHorizontal: 10, alignItems: 'center' },
  cardText: { fontSize: 17, lineHeight: 23, fontFamily: font.bodyMedium },
  badge: { position: 'absolute', top: -8, right: -8 },

});
