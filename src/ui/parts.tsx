// Shared pieces: icons, the main button (dark pill with a bottom lip), answer cards, the verdict sheet.
import { useEffect, useId, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { LessonRadio } from '@/ui/LessonRadio';
import Svg, { Path, Rect } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';
import { font, LIP, palette as lightPalette, radius, touch } from '@/theme/tokens';
import { Pop, Shake, useReducedMotionPref } from './motion';
import { answerExplanation, asAnswerSentence } from './answer-explanation';
import { feedback } from './feedback';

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
  return (
    <View style={styles.badge} pointerEvents="none">
      <Svg width={24} height={24} viewBox="0 0 24 24">
        <Rect x={0} y={0} width={24} height={24} rx={6} fill={color} />
        <Path d={kind === 'ok' ? 'M6.5 12.5l3.5 3.5 7.5-8' : 'M7.5 7.5l9 9M16.5 7.5l-9 9'} stroke="#FFFFFF" strokeWidth={2.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </View>
  );
}

// ── The main button ──────────────────────────────────────────────────────────────────────

/** white: the one button on a screen filled with a level colour (the Skill check splash). */
export type Tone = 'primary' | 'ok' | 'level' | 'white';

/** The one main button per screen: a pill with a darker lip underneath that it presses into. */
/** `shape`: the pill of every screen, or 'soft' — a rounded rectangle, for a button inside a card. */
export function MainButton({ label, onPress, disabled, tone = 'primary', color, shape = 'pill' }: { label: string; onPress?: () => void; disabled?: boolean; tone?: Tone; color?: { main: string; lip: string }; shape?: 'pill' | 'soft' }) {
  const { palette: p } = useTheme();
  const main = disabled ? p.disabled : tone === 'white' ? '#FFFFFF' : tone === 'ok' ? p.ok : tone === 'level' && color ? color.main : p.primary;
  const lip = disabled ? p.disabledLip : tone === 'white' ? 'rgba(0,0,0,0.22)' : tone === 'ok' ? p.okLip : tone === 'level' && color ? color.lip : p.primaryLip;
  // the white button keeps dark ink and a level-coloured one keeps white text in both themes
  const ink = disabled ? p.onDisabled : tone === 'white' ? lightInk : tone === 'level' && color ? '#FFFFFF' : p.onPrimary;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} disabled={disabled || !onPress} onPress={onPress} style={[styles.buttonWrap, shape === 'soft' && styles.soft, { backgroundColor: lip }]}>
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
export function OptionCard({ label, state, onPress, disabled, compact }: { label: string; state: CardState; onPress: () => void; disabled?: boolean; compact?: boolean }) {
  const { palette: p } = useTheme();

  const border = state === 'selected' ? p.select : state === 'right' ? p.ok : state === 'wrong' ? p.bad : p.line;
  const bg = state === 'right' ? p.okBg : state === 'wrong' ? p.badBg : state === 'selected' ? p.selectBg : p.page;
  const color = state === 'right' ? p.okText : state === 'wrong' ? p.badText : state === 'dim' ? p.faint : p.ink;
  const said = state === 'right' ? ', correct' : state === 'wrong' ? ', incorrect' : '';
  return (
    <Shake trigger={state === 'wrong'} style={compact && { flex: 1 }}>
      <Pop trigger={state === 'right'} style={compact && { flex: 1 }}>
      <LessonRadio
        accessibilityState={{ checked: state === 'selected', disabled }}
        accessibilityLabel={label + said}
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [
          styles.card,
          compact && styles.cardCompact,
          { borderColor: border, backgroundColor: pressed && state === 'idle' ? p.selectBg : bg, borderBottomWidth: state === 'selected' ? 2 + LIP : 2 },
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
    <View style={grid ? styles.grid : styles.list} accessibilityRole="radiogroup">
      {children}
    </View>
  );
}

// ── Answer footer ────────────────────────────────────────────────────────────────────────

export type Verdict = { tone: 'ok' | 'bad' | 'neutral'; title: string; text?: string; why?: string; lead?: string };

/** Inline response above the lesson action, as in the original StepFooter (2fcd1f8). */
export function VerdictFooter({ verdict, button, previewWhy = true }: {
  verdict: Verdict; button: { label: string; onPress: () => void; disabled?: boolean }; previewWhy?: boolean;
}) {
  const { palette: p } = useTheme();
  const { height } = useWindowDimensions();
  const title = verdict.title.trim().replace(/!+$/, '');
  const { reason, detail } = answerExplanation(verdict.why, verdict.lead, previewWhy);
  const blurb = [verdict.text, reason !== verdict.text ? reason : undefined]
    .filter((part): part is string => Boolean(part)).join(' ');
  const status = asAnswerSentence(title);
  const spoken = [status, blurb].filter(Boolean).join(' ').replace(/\*\*([^*]+)\*\*/g, '$1');
  const [openFor, setOpenFor] = useState<string>();
  const detailID = useId();
  const reportKey = JSON.stringify([verdict.tone, title, verdict.text, reason, detail]);
  const open = Boolean(detail) && openFor === reportKey;
  useEffect(() => {
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(spoken);
  }, [spoken]);

  const neutral = verdict.tone === 'neutral';
  const ok = verdict.tone === 'ok';
  const resultInk = neutral ? p.ink : ok ? p.okText : p.badText;
  return (
    <View style={styles.answerGroup}>
      <View accessibilityLiveRegion="polite" style={styles.answerReport}>
        {!neutral && <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.answerMark}>
          <Mark kind={ok ? 'ok' : 'bad'} color={resultInk} size={18} />
        </View>}
        <Text style={[styles.answerLine, { color: p.ink }]}>
          <Text style={[styles.answerStatus, { color: resultInk }]}>{title}</Text>
          {blurb ? <>{status.slice(title.length)} {reasonCopy(blurb)}</> : null}
        </Text>
      </View>
      {open && detail && <ScrollView nativeID={detailID}
        focusable accessibilityLabel="Worked explanation"
        nestedScrollEnabled keyboardShouldPersistTaps="handled"
        style={[styles.reasonDetail, { borderColor: p.line, maxHeight: Math.min(140, Math.max(64, height * 0.21)) }]}
      ><Text style={[styles.reasonDetailText, { color: p.ink }]}>{reasonCopy(detail)}</Text></ScrollView>}
      <View style={styles.answerActions}>
        {detail && <Pressable
          accessibilityRole="button" accessibilityLabel="Why?"
          accessibilityState={{ expanded: open }} aria-expanded={open}
          aria-controls={open ? detailID : undefined}
          onPress={() => {
            if (!open) feedback.reveal();
            setOpenFor(open ? undefined : reportKey);
          }}
          style={styles.reasonAction}>
          {({ pressed }) => <View style={[styles.reasonPill, { backgroundColor: p.pillBg, opacity: pressed ? 0.75 : 1 }]}>
            <Text style={[styles.reasonActionText, { color: p.ink }]}>Why?</Text>
            <Svg width={10} height={10} viewBox="0 0 12 12" aria-hidden>
              <Path d={open ? 'M2.5 7.5 6 4l3.5 3.5' : 'M2.5 4.5 6 8l3.5-3.5'} fill="none" stroke={p.muted} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
          </View>}
        </Pressable>}
        <View style={styles.answerPrimary}><MainButton {...button} /></View>
      </View>
    </View>
  );
}

/** Lesson explanations can include short, authored emphasis. */
function reasonCopy(text: string) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    i % 2 ? <Text key={i} style={{ fontFamily: font.bodyBold }}>{part.slice(2, -2)}</Text> : part);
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
  cardCompact: { paddingHorizontal: 10, alignItems: 'center' },
  cardText: { fontSize: 17, lineHeight: 23, fontFamily: font.bodyMedium },
  badge: { position: 'absolute', top: -8, right: -8 },
  answerGroup: { gap: 10 },
  answerReport: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  answerMark: { marginTop: 2 },
  answerLine: { flex: 1, minWidth: 0, fontSize: 16, lineHeight: 22, fontFamily: font.body },
  answerStatus: { fontFamily: font.bodySemi },
  reasonDetailText: { fontSize: 16, lineHeight: 22, fontFamily: font.body },
  answerActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' },
  answerPrimary: { flexGrow: 1, flexBasis: 150 },
  reasonAction: { minHeight: touch, minWidth: touch, justifyContent: 'center' },
  reasonPill: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 38, paddingHorizontal: 13, borderRadius: radius.pill },
  reasonActionText: { fontSize: 15, lineHeight: 20, fontFamily: font.displaySemi },
  reasonDetail: { marginLeft: 28, borderTopWidth: 1, paddingTop: 6 },
});
