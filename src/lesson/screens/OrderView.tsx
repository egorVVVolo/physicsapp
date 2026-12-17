// Order: tap the statements into numbered rows, in the right sequence. Tapping a filled row sends its statement back.
// Check locates the first misplaced row. Try again sends that row and the remaining sequence back.
// Right: show the sheet as the rows turn green. Tries: two in the story, one in the Skill check.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import type { OrderScreen } from '@/content/types';
import { Sheet } from '@/figures/Sheet';
import { outcomeOf, STORY_TRIES, type Outcome, type Phase } from '@/session/logic';
import { firstWrongRow, resumeOrder, type OrderStatus } from '@/session/order';
import { revealed } from '@/session/reveal';
import { shuffled } from '@/session/shuffle';
import { useLessonType } from '../reading';
import { useTheme } from '@/theme/ThemeContext';
import { font, LIP, motion, radius, touch } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { useRightSound } from '../puzzle';
import { useReducedMotionPref } from '@/ui/motion';
import { Mark, VerdictFooter, type Verdict } from '@/ui/parts';
import { Frame } from '../Frame';
import { orderTarget } from '../order-target';
import { CheckButton } from './CheckButton';
import { Instruction, Prompt } from '../text';
import { useReadingPages } from './ReadingNav';

type Props = {
  screen: OrderScreen; figN: number; phase: Phase;
  onOutcome: (o: Outcome) => void; onWrong: (id: string) => void; onNext: () => void;
  restoredRows?: string[]; restoredMisses?: readonly string[]; restoredOutcome?: Outcome;
  /** A submitted permutation, its first wrong ID if any, and its outcome once determined. */
  onChecked?: (rows: string[], wrongId?: string, outcome?: Outcome) => void;
};

export function useOrderEdit(pool: readonly { id: string }[], setRows: (rows: (string | null)[]) => void) {
  const [followBlock, setFollowBlock] = useState<{ id: string | null; focus: boolean }>();
  const edit = (rows: (string | null)[], edited?: string) => {
    const focus = Platform.OS === 'web' && !!document.activeElement?.matches(':focus-visible');
    setFollowBlock({ id: orderTarget(pool, rows, edited), focus });
    setRows(rows);
  };
  return { followBlock, edit, resetTarget: () => setFollowBlock(undefined) };
}

export function OrderView({ screen, figN, phase, onOutcome, onWrong, onNext, onChecked, restoredRows, restoredMisses, restoredOutcome }: Props) {
  const phone = useReadingPages();
  const desk = useLessonType();
  const { width, height } = useWindowDimensions();
  const playRight = useRightSound(screen.id);
  const reduced = useReducedMotionPref();
  const tries = phase === 'check' ? 1 : STORY_TRIES;
  const pool = useMemo(() => shuffled(screen.steps, screen.id), [screen]);
  const n = screen.steps.length;
  const [saved] = useState(() => resumeOrder(screen, restoredRows, restoredMisses, restoredOutcome, tries));
  const [rows, setRows] = useState(saved.rows);
  const { followBlock, edit } = useOrderEdit(pool, setRows);
  const [status, setStatus] = useState<OrderStatus>(saved.status);
  const [misses, setMisses] = useState(saved.misses);
  const [wrongFrom, setWrongFrom] = useState(saved.wrongFrom);
  const recover = useRef(saved.pendingGrade);
  const locked = status === 'right' || status === 'revealed';
  // Only delay the solution that replaces a rejected order. A correct
  // result should receive keyboard focus while Check is still the invoker.
  const [settled, setSettled] = useState(saved.status === 'revealed');
  useEffect(() => {
    if (status !== 'revealed' || settled) return;
    const id = setTimeout(() => setSettled(true), reduced ? 0 : n * motion.stagger + motion.base);
    return () => clearTimeout(id);
  }, [status, settled, reduced, n]);

  const text = (id: string | null) => screen.steps.find((s) => s.id === id)?.text ?? '';
  const placed = new Set(rows.filter((r): r is string => r !== null));

  const tapCard = (id: string) => {
    if (status !== 'answering' || placed.has(id)) return;
    const at = rows.indexOf(null);
    if (at < 0) return;
    feedback.pick();
    edit(rows.map((r, i) => (i === at ? id : r)), id);
  };
  const tapRow = (i: number) => {
    if (status !== 'answering' || rows[i] === null) return;
    feedback.pick();
    edit(rows.map((r, j) => (j === i ? null : r)), rows[i]);
  };

  const check = () => {
    if (status !== 'answering' || rows.includes(null)) return;
    const checked = rows.filter((entry): entry is string => entry !== null);
    const k = firstWrongRow(screen, checked);
    if (k < 0) {
      playRight();
      const outcome = outcomeOf(misses, phase);
      if (onChecked) onChecked(checked, undefined, outcome);
      else onOutcome(outcome);
      setStatus('right');
      return;
    }
    feedback.wrong();
    const m = misses + 1;
    const outcome = m >= tries ? outcomeOf(m, phase) : undefined;
    if (onChecked) onChecked(checked, checked[k], outcome);
    else {
      onWrong(checked[k]);
      if (outcome) onOutcome(outcome);
    }
    setMisses(m);
    setWrongFrom(k);
    setStatus(outcome ? 'revealed' : 'retry');
  };

  const continueAfterFeedback = () => {
    if (recover.current) {
      recover.current = false;
      if (restoredOutcome === undefined) onOutcome('revealed');
    }
    onNext();
  };
  let verdict: Verdict | null = null;
  let button = { label: 'Continue', onPress: continueAfterFeedback };
  if (status === 'retry') {
    verdict = { tone: 'bad', title: 'Not quite', text: screen.hint };
    button = {
      label: 'Try again',
      onPress: () => {
        edit(rows.map((r, i) => (i >= wrongFrom ? null : r)));
        setWrongFrom(-1);
        setStatus('answering');
      },
    };
  } else if (status === 'right') verdict = { tone: 'ok', title: 'Correct!', why: screen.why };
  else if (settled && status === 'revealed') verdict = { tone: 'bad', status: 'shown', title: 'Not quite', text: 'Here is the right order.', why: screen.why };

  // The corrected rows are already shown. Keep the force diagram in view
  // and leave all of the reasoning in Why, even in a salted Practice item.
  if (status === 'revealed' && verdict && width <= 520 && height <= 680) {
    const key = screen.id.split('|', 1)[0];
    if (key === 'terminal' && screen.fig?.kind === 'tube') {
      verdict = { ...verdict, text: undefined, lead: 'Drag grows as speed rises.' };
    }
    if (key === 'pushed' && screen.fig?.kind === 'tank') {
      verdict = { ...verdict, text: undefined, lead: 'The load needs extra upthrust.' };
    }
  }

  const task = screen.id.split('|', 1)[0];
  const wireOrder = task === 'cp2' && screen.fig?.kind === 'wire';
  const launchOrder = task === 'chain' && screen.fig?.kind === 'launcher';
  const materialsOrder = wireOrder || launchOrder;
  if (status === 'retry' && verdict && materialsOrder) {
    if (wrongFrom === 1) {
      verdict = { ...verdict, text: wireOrder ? 'How will you find the original area?' : 'What starts the ball moving?' };
    } else if (wrongFrom === 2) {
      verdict = { ...verdict, text: wireOrder
        ? 'What readings do you need to fit a line?' : 'What must you know before calculating speed?' };
    } else if (wireOrder && width <= 520 && height <= 680) {
      verdict = { ...verdict, text: 'Which span will you sample for diameter?' };
    }
  }

  // A full launcher above the checked footer must still fit a short phone.
  // Keep the order and speed concealed on a retry; Why retains all the working.
  const shortChain = locked && width <= 520 && height <= 680 && launchOrder;
  if (shortChain && verdict) verdict = { ...verdict, text: undefined,
    lead: status === 'right' ? 'Elastic energy becomes kinetic.' : 'Shown: elastic → kinetic.' };

  // Keep the terminal-speed chart and its axes visible above feedback.
  if (task === 'why-steady' && verdict && width <= 520 && height <= 680) {
    verdict = locked ? { ...verdict, text: undefined, lead: 'Drag rises until it balances weight.' }
      : { ...verdict, text: 'Start with growing drag. What happens to the resultant?' };
  }

  // once revealed, the rows show the right order
  const shownRows = status === 'revealed' && settled ? screen.steps.map((s) => s.id) : rows;
  const rowState = (i: number): RowState => {
    if (status === 'right') return 'right';
    // Retrying clears the suffix, but the only demonstrated error is at
    // wrongFrom. Later rows can already be in their correct positions.
    const rejected = i === wrongFrom;
    if (status === 'revealed') return settled ? (i >= wrongFrom ? 'shown' : 'right') : rejected ? 'wrong' : 'filled';
    if (status === 'retry' && wrongFrom >= 0 && rejected) return 'wrong';
    return rows[i] === null ? 'empty' : 'filled';
  };

  const reviewNote = status === 'answering' ? undefined
    : status === 'right' ? 'Your order is correct.'
    : status === 'revealed' && settled ? 'Correct order shown.'
    : wrongFrom >= 0 ? 'The first misplaced row is marked.' : 'Try the order again.';

  return (
    <Frame figFirst={shortChain} followBlock={status === 'answering' ? followBlock : undefined}
      fig={screen.fig && <Sheet fig={locked ? revealed(screen.fig) : screen.fig} n={figN} />}
      footer={<CheckButton onPress={check} disabled={rows.includes(null) || status !== 'answering'} />}
      answerFooter={verdict ? <VerdictFooter verdict={verdict} button={button} /> : null}
    >
      <Prompt>{screen.prompt}</Prompt>
      {(!desk || status === 'answering') && <Instruction>{reviewNote ?? (phone
        ? orderInstruction(rows)
        : desk ? 'Choose the statements in order. Select a filled row to clear it.'
        : 'Tap the statements in order. Tap a row to send it back.')}</Instruction>}
      {shownRows.map((id, i) => phone && status === 'answering' && !id ? null : (
        <Row key={'slot-' + i} n={i + 1} text={id ? text(id) : null} itemKey={id ?? ''} state={rowState(i)}
          greenDelay={reduced ? 0 : i * motion.stagger} disabled={status !== 'answering'} onPress={() => tapRow(i)} />
      ))}
      {!locked && pool.filter((s) => !placed.has(s.id)).map((s) => (
        <StatementCard key={'choice-' + s.id} blockId={s.id} text={s.text} disabled={status !== 'answering'} onPress={() => tapCard(s.id)} />
      ))}
    </Frame>
  );
}

// On a phone the four empty slots used to repeat the size of the four statements.
// Show the next slot in words. Chosen lines stay editable; checks and restores use the same rows.
export function orderInstruction(rows: readonly (string | null)[]) {
  const i = rows.indexOf(null);
  if (i < 0) return 'Review your order. Tap a line to move it back to the choices.';
  return `Choose line ${i + 1} of ${rows.length}.` + (rows.some(Boolean) ? ' Tap a placed line to change it.' : '');
}

export type RowState = 'empty' | 'filled' | 'wrong' | 'right' | 'shown';

/** A numbered row: dashed while empty; red when wrong; green, one row after another, when right. */
export function Row({ n, text, itemKey, state, greenDelay, disabled, onPress }: { n: number; text: string | null; itemKey: string; state: RowState; greenDelay: number; disabled: boolean; onPress: () => void }) {
  const { palette: p } = useTheme();
  const desk = useLessonType();
  // green comes a little later for each row down the list
  const [green, setGreen] = useState(state === 'right' || state === 'shown');
  useEffect(() => {
    if (state !== 'right' && state !== 'shown') return setGreen(false);
    if (green || !greenDelay) return;
    const id = setTimeout(() => setGreen(true), greenDelay);
    return () => clearTimeout(id);
  }, [state, greenDelay, green]);
  const ok = (!greenDelay || green) && (state === 'right' || state === 'shown');
  const bad = state === 'wrong';
  const border = ok ? p.ok : bad ? p.bad : state === 'empty' ? p.lineStrong : p.line;
  const bg = ok ? p.okBg : bad ? p.badBg : p.page;
  const color = ok ? p.okText : bad ? p.badText : p.ink;
  const said = bad ? ', incorrect' : ok ? ', correct' : '';
  return (
    <View style={styles.rowWrap}>
      <Text style={[styles.num, { color: p.faint }]}>{n}</Text>
      <View style={{ flex: 1 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Row ${n}: ${text ?? 'empty'}${said}`}
          accessibilityState={{ disabled: disabled || text === null }}
          disabled={disabled || text === null}
          onPress={onPress}
          style={[styles.row, { borderColor: border, backgroundColor: bg, borderStyle: state === 'empty' ? 'dashed' : 'solid' }]}
        >
          {text !== null && (
            <Text key={itemKey} style={[styles.rowText, desk?.answer, { color }]} maxFontSizeMultiplier={1.3}>
              {text}
            </Text>
          )}
        </Pressable>
        {(bad || (ok && state === 'right')) && (
          <View style={styles.mark} pointerEvents="none">
            <Mark kind={ok ? 'ok' : 'bad'} color={ok ? p.ok : p.bad} size={14} />
          </View>
        )}
      </View>
    </View>
  );
}

/** A statement waiting to be put in a row. */
export function StatementCard({ text, disabled, onPress }: { blockId: string; text: string; disabled: boolean; onPress: () => void }) {
  const { palette: p } = useTheme();
  const desk = useLessonType();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={text}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.card, { borderColor: p.line, backgroundColor: pressed ? p.selectBg : p.page, borderBottomWidth: 2 + LIP }]}
    >
      <Text style={[styles.cardText, desk?.answer, { color: p.ink }]} maxFontSizeMultiplier={1.3}>
        {text}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  rowWrap: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  num: { fontFamily: font.mono, fontSize: 14, width: 16, textAlign: 'right' },
  row: { minHeight: touch + 8, borderWidth: 2, borderRadius: radius.m, paddingHorizontal: 14, paddingVertical: 10, justifyContent: 'center' },
  rowText: { fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 22 },
  mark: { position: 'absolute', top: -7, right: -7 },
  card: { minHeight: touch + 8, borderWidth: 2, borderRadius: radius.m, paddingHorizontal: 14, paddingVertical: 10, justifyContent: 'center' },
  cardText: { fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 22 },
});
