// Shared pieces: icons, the main button (dark pill with a bottom lip), answer cards, the verdict sheet.
import { useLayoutEffect, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import { LessonRadio } from '@/ui/LessonRadio';
import { RadioGroup } from '@/ui/RadioGroup';
import Svg, { Path, Rect } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';
import { font, LIP, palette as lightPalette, radius, touch } from '@/theme/tokens';
import { Pop, Shake, useReducedMotionPref } from './motion';
import { AnswerFeedbackPanel } from './AnswerFeedbackPanel';
import { verdictStage, type Verdict, type VerdictStage } from './verdict-copy';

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
  return (
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.badge} pointerEvents="none">
      <Svg width={24} height={24} viewBox="0 0 24 24">
        <Rect x={0} y={0} width={24} height={24} rx={6} fill={color} />
        <Path d={kind === 'ok' ? 'M6.5 12.5l3.5 3.5 7.5-8' : 'M7.5 7.5l9 9M16.5 7.5l-9 9'} stroke={p.onPrimary} strokeWidth={2.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </View>
  );
}

// ── The main button ──────────────────────────────────────────────────────────────────────

/** white: the one button on a screen filled with a level colour (the Skill check splash). */
export type Tone = 'primary' | 'ok' | 'level' | 'white';

type MainButtonProps = {
  buttonRef?: Ref<ComponentRef<typeof Pressable>>; label: string; onPress?: () => void;
  disabled?: boolean; keepToneWhenDisabled?: boolean; tone?: Tone;
  color?: { main: string; lip: string }; shape?: 'pill' | 'soft';
};

// Check can be replaced by Try again/Continue under the same finger, even across a
// Frame remount. Remember only the most recent pointer activation, not student data.
let guardUntil = 0;
function rememberPress(event: GestureResponderEvent) {
  const input = event.nativeEvent;
  // Web keyboard and assistive-technology clicks have no pointer click count.
  const pointer = Platform.OS === 'web' ? 'detail' in input && Number(input.detail) > 0 : 'pageX' in input;
  guardUntil = pointer ? performance.now() + 270 : 0;
}

/** Only newly revealed verdict actions share this short lock. Never delay the reason or Why?. */
export function useVerdictLock(present = true) {
  const [locked, setLocked] = useState(false);
  useLayoutEffect(() => {
    const remaining = present ? guardUntil - performance.now() : 0;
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
export function MainButton({ buttonRef, label, onPress, disabled, keepToneWhenDisabled = false, tone = 'primary', color, shape = 'pill' }: MainButtonProps) {
  const { palette: p } = useTheme();
  const blocked = disabled || !onPress;
  // Brief transition locks should not flash intermediate disabled colours.
  const muted = blocked && !keepToneWhenDisabled;
  const main = muted ? p.disabled : tone === 'white' ? '#FFFFFF' : tone === 'ok' ? p.ok : tone === 'level' && color ? color.main : p.primary;
  const lip = muted ? p.disabledLip : tone === 'white' ? 'rgba(0,0,0,0.22)' : tone === 'ok' ? p.okLip : tone === 'level' && color ? color.lip : p.primaryLip;
  // the white button keeps dark ink and a level-coloured one keeps white text in both themes
  const ink = muted ? p.onDisabled : tone === 'white' ? lightInk : tone === 'level' && color ? '#FFFFFF' : p.onPrimary;
  return (
    <Pressable ref={buttonRef} accessibilityRole="button" accessibilityState={{ disabled: blocked }} disabled={blocked}
      onPress={event => {
        if (blocked) return;
        rememberPress(event);
        onPress();
      }} style={[styles.buttonWrap, shape === 'soft' && styles.soft, { backgroundColor: lip }]}>
      {({ pressed }) => (
        <View style={[styles.button, shape === 'soft' && styles.soft, { backgroundColor: main, transform: [{ translateY: pressed ? LIP : 0 }] }]}>
          <Text style={[styles.buttonText, { color: ink }]} maxFontSizeMultiplier={1.3}>
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

/** A small secondary pill ("Why?", "Try again" on a sheet). */
export function PillButton({ label, onPress, color, bg }: { label: string; onPress: () => void; color: string; bg: string }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={6} style={({ pressed }) => [styles.pill, { backgroundColor: bg, opacity: pressed ? 0.75 : 1 }]}>
      <Text style={[styles.pillText, { color }]}>{label}</Text>
    </Pressable>
  );
}

// ── Answer cards ─────────────────────────────────────────────────────────────────────────

export type CardState = 'idle' | 'selected' | 'right' | 'wrong' | 'dim';

/** One answer card. Right and wrong get a corner badge and words for screen readers, never colour alone. */
export function OptionCard({ label, state, onPress, disabled, compact, checked }: {
  label: string; state: CardState; onPress: () => void; disabled?: boolean; compact?: boolean;
  /** The learner's pick, independent of which answer is revealed as correct. */
  checked?: boolean;
}) {
  const { palette: p } = useTheme();

  const border = state === 'selected' ? p.select : state === 'right' ? p.ok : state === 'wrong' ? p.bad : p.line;
  const bg = state === 'right' ? p.okBg : state === 'wrong' ? p.badBg : state === 'selected' ? p.selectBg : p.page;
  const color = state === 'right' ? p.okText : state === 'wrong' ? p.badText : state === 'dim' ? p.faint : p.ink;
  const said = state === 'right' ? ', correct' : state === 'wrong' ? ', incorrect' : '';
  return (
    <Shake trigger={state === 'wrong'} style={compact && { flex: 1 }}>
      <Pop trigger={state === 'right'} style={compact && { flex: 1 }}>
      <LessonRadio
        accessibilityState={{ checked: checked ?? (state === 'selected' || state === 'wrong'), disabled }}
        accessibilityLabel={label + said}
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [
          styles.card,
          compact && styles.cardCompact,
          { borderColor: border, backgroundColor: pressed && state === 'idle' ? p.selectBg : bg },
          state === 'selected' && styles.cardSelected,
        ]}
      >
        <Text style={[styles.cardText, compact && { textAlign: 'center' }, { color }]} maxFontSizeMultiplier={1.3}>
          {label}
        </Text>
      </LessonRadio>
      {(state === 'right' || state === 'wrong') && <CornerBadge kind={state === 'right' ? 'ok' : 'bad'} color={state === 'right' ? p.ok : p.bad} />}
      </Pop>
    </Shake>
  );
}

export function OptionList({ children, grid }: { children: ReactNode; grid?: boolean }) {
  return (
    <RadioGroup style={grid ? styles.grid : styles.list}>
      {children}
    </RadioGroup>
  );
}

// ── Answer footer ────────────────────────────────────────────────────────────────────────

export type { Verdict } from './verdict-copy';

/** Separate verdict, teaching reason and full-width action as in the first course's VerdictSheet. */
export function VerdictFooter({ verdict, button, previewWhy = true, stage, explanation, announcement }: {
  verdict: Verdict; button: { label: string; onPress: () => void; disabled?: boolean };
  previewWhy?: boolean; stage?: VerdictStage; explanation?: ReactNode; announcement?: string;
}) {
  const { palette: p } = useTheme();
  const ok = verdict.tone === 'ok';
  return (
    <AnswerFeedbackPanel verdict={verdict} stage={stage ?? verdictStage(button.label)} previewWhy={previewWhy} explanation={explanation} announcement={announcement}
      mark={verdict.tone === 'neutral' ? null : <Mark kind={ok ? 'ok' : 'bad'} size={20} color={ok ? p.okText : p.badText} />}>
      <VerdictButton {...button} />
    </AnswerFeedbackPanel>
  );
}

const styles = StyleSheet.create({
  buttonWrap: { borderRadius: radius.pill, paddingBottom: LIP, alignSelf: 'stretch' },
  button: { minHeight: 54, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  soft: { borderRadius: 16 },
  buttonText: { fontSize: 18, fontFamily: font.displaySemi, letterSpacing: 0.2 },
  pill: { minHeight: touch, paddingHorizontal: 18, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  pillText: { fontSize: 16, fontFamily: font.displaySemi },
  list: { gap: 10, alignSelf: 'stretch' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignSelf: 'stretch' },
  card: { borderWidth: 2, borderRadius: radius.m, minHeight: 58, paddingHorizontal: 18, paddingVertical: 14, justifyContent: 'center' },
  // Grow the lip into the padding, not the next option or a new phone page.
  cardSelected: { borderBottomWidth: 2 + LIP, paddingBottom: 14 - LIP },
  cardCompact: { paddingHorizontal: 10, alignItems: 'center' },
  cardText: { fontSize: 17, lineHeight: 23, fontFamily: font.bodyMedium },
  badge: { position: 'absolute', top: -8, right: -8 },

});
