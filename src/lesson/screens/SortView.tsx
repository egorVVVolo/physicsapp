// Sort: select an item, then the heading of the bin it belongs in. A placed item sends itself back down.
// Check when every item is placed. Wrong: the wrong items turn red and shake, with the hint of the first one;
// Try again sends only those back. Right: the bins get their ticks one after another, then the sheet.
// Tries: two in the story, one in the Skill check; after the last miss the items move to their right bins.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import type { SortScreen } from '@/content/types';
import { Sheet } from '@/figures/Sheet';
import { outcomeOf, STORY_TRIES, type Outcome, type Phase } from '@/session/logic';
import { revealed } from '@/session/reveal';
import { shuffled } from '@/session/shuffle';
import { readSortCheck, restoreSort, solvedPlaced, wrongItems, type Placed, type SortCheck } from '@/session/sort';
import { useTheme } from '@/theme/ThemeContext';
import { font, LIP, motion, radius, touch } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { LessonRadio } from '@/ui/LessonRadio';
import { useRightSound } from '../puzzle';
import { Pop, Rise, Shake, useReducedMotionPref } from '@/ui/motion';
import { MainButton, Mark, VerdictFooter, type Verdict } from '@/ui/parts';
import { Frame } from '../Frame';
import { Body, Instruction, Prompt } from '../text';

type Props = {
  screen: SortScreen; figN: number; phase: Phase; diagram?: ReactNode;
  sortKey?: string;
  restored?: Outcome; historicalMisses?: readonly string[]; savedCheck?: SortCheck;
  onChecked?: (checkpoint: SortCheck | null, wrongIds: readonly string[], outcome?: Outcome) => void;
  onOutcome: (o: Outcome) => void; onWrong: (id: string) => void; onNext: () => void;
};
type Status = 'answering' | 'retry' | 'right' | 'revealed';
type ItemState = 'placed' | 'wrong' | 'right' | 'shown';

/** How long the red, shaking items stay before the answer is shown (ms). */
const SHOW_WRONG = 700;

export function SortView({ screen, sortKey, figN, phase, diagram, restored, historicalMisses, savedCheck, onChecked, onOutcome, onWrong, onNext }: Props) {
  const playRight = useRightSound(screen.id);
  const { palette: p } = useTheme();
  const { width, height } = useWindowDimensions();
  const short = width <= 520 && height < 700;
  const materialSort = sortKey === 'material-graphs/elastic-sort';
  const reduced = useReducedMotionPref();
  const tries = phase === 'check' ? 1 : STORY_TRIES;
  const pool = useMemo(() => shuffled(screen.items, screen.id), [screen]);
  const [initial] = useState(() => restoreSort(screen, tries, savedCheck, historicalMisses, restored));
  const acceptingCheck = useRef(initial.status === 'answering');
  const pendingReveal = useRef(initial.recoverReveal === true);
  const [placed, setPlaced] = useState<Placed>(initial.placed);
  // The saved miss uses an item ID, not its shuffled position. Keep the
  // selected clue and its hint together after reloading or tapping Retry.
  const indexOfMiss = (id: string) => Math.max(0, pool.findIndex(item => item.id === id));
  const [focus, setFocus] = useState(() => initial.wrong.length ? indexOfMiss(initial.wrong[0]) : 0);
  const [sel, setSel] = useState<string | null>(null);
  const [order, setOrder] = useState<string[]>(() => screen.items.filter(it => initial.placed[it.id] !== null).map(it => it.id));
  const [status, setStatus] = useState<Status>(initial.status);
  const [misses, setMisses] = useState(initial.misses);
  const [wrong, setWrong] = useState<string[]>(initial.wrong);
  const locked = status === 'right' || status === 'revealed';
  const nBins = screen.bins.length;

  // right: the bins tick one after another, then the sheet; revealed: the red items move to their bins, then the sheet
  const [settled, setSettled] = useState(locked);
  useEffect(() => {
    if (!locked || settled) return;
    const wait = reduced ? 0 : status === 'right' ? nBins * motion.base + motion.base : SHOW_WRONG;
    const id = setTimeout(() => setSettled(true), wait);
    return () => clearTimeout(id);
  }, [locked, reduced, settled, status, nBins]);

  const allPlaced = screen.items.every((it) => placed[it.id] !== null);

  const tapPoolItem = (id: string) => {
    if (status !== 'answering') return;
    feedback.pick();
    setSel(sel === id ? null : id);
  };
  const tapBin = (bin: string) => {
    if (status !== 'answering' || !sel) return;
    feedback.pick();
    setPlaced({ ...placed, [sel]: bin });
    setOrder([...order.filter((x) => x !== sel), sel]);
    setSel(null);
  };
  const tapPlaced = (id: string) => {
    if (status !== 'answering') return;
    feedback.pick();
    setPlaced({ ...placed, [id]: null });
  };

  function persist(checkpoint: SortCheck | null, wrongIds: readonly string[], outcome?: Outcome) {
    if (onChecked) onChecked(checkpoint, wrongIds, outcome);
    else {
      wrongIds.forEach(onWrong);
      if (outcome) onOutcome(outcome);
    }
  }

  const check = () => {
    if (!acceptingCheck.current || !allPlaced) return;
    acceptingCheck.current = false;
    const w = wrongItems(screen, placed);
    if (w.length === 0) {
      playRight();
      persist(null, [], outcomeOf(misses, phase));
      setStatus('right');
      return;
    }
    feedback.wrong();
    const m = misses + 1;
    setMisses(m);
    setWrong(w);
    setFocus(indexOfMiss(w[0]));
    if (m >= tries) {
      persist(null, w, outcomeOf(m, phase));
      setStatus('revealed');
    } else {
      persist(readSortCheck(screen, { v: 1, placed }), w);
      setStatus('retry');
    }
  };

  // Six clues in one bin fit before Check but not above the verdict, even
  // on a tall phone. Review one named clue at a time; Retry restores the bins.
  const oneByOne = short || (materialSort && width <= 520 && (status === 'retry' || (settled && locked)));
  const firstWrong = screen.items.find((it) => it.id === wrong[0]);
  let verdict: Verdict | null = null;
  let button = { label: 'Continue', onPress: () => {
    if (pendingReveal.current) {
      pendingReveal.current = false;
      persist(null, [], 'revealed');
    }
    onNext();
  } };
  if (status === 'retry') {
    verdict = { tone: 'bad', title: 'Not quite', text: firstWrong?.hint ?? `${wrong.length === 1 ? 'One item is' : `${wrong.length} items are`} in the wrong place.` };
    if (oneByOne) {
      const current = pool[focus];
      verdict.text = wrong.includes(current.id) ? current.hint ?? 'Check this choice.' : 'Try again to revisit the missed clue.';
    }
    button = {
      label: 'Try again',
      onPress: () => {
        if (wrong.length) setFocus(indexOfMiss(wrong[0]));
        setPlaced(Object.fromEntries(screen.items.map((it) => [it.id, wrong.includes(it.id) ? null : placed[it.id]])));
        setWrong([]);
        acceptingCheck.current = true;
        setStatus('answering');
      },
    };
  } else if (settled && status === 'right') verdict = { tone: 'ok', title: 'Correct!', why: screen.why };
  else if (settled && status === 'revealed') verdict = { tone: 'bad', title: 'Not quite', text: 'Here is where each one goes.', why: screen.why };

  // once revealed and settled, every item sits in its right bin
  const shown = status === 'revealed' && settled ? solvedPlaced(screen) : placed;
  const stateOf = (id: string): ItemState => {
    if (status === 'right') return 'right';
    if (status === 'revealed') return settled ? (wrong.includes(id) ? 'shown' : 'right') : wrong.includes(id) ? 'wrong' : 'placed';
    if (status === 'retry' && wrong.includes(id)) return 'wrong';
    return 'placed';
  };

  const item = pool[focus];
  // In short-screen feedback the disabled category stack would cover the
  // final row. Keep the clue and actual pick; only show a solution once locked.
  const receipt = oneByOne && !!verdict && !!item;
  const picked = receipt && screen.bins.find(bin => bin.id === placed[item.id]);
  const answer = receipt && locked ? screen.bins.find(bin => bin.id === item.bin) : undefined;
  function assign(bin: string) {
    if (!item || status !== 'answering') return;
    feedback.pick();
    const next = { ...placed, [item.id]: bin };
    setPlaced(next);
    setOrder([...order.filter(x => x !== item.id), item.id]);
    // Do not grade or persist an unchecked choice. Back is available to edit it.
    for (let offset = 1; offset < pool.length; offset++) {
      const i = (focus + offset) % pool.length;
      if (next[pool[i].id] === null) { setFocus(i); break; }
    }
  }

  return (
    <Frame
      fig={!receipt && (diagram ?? (screen.fig && <Sheet fig={locked ? revealed(screen.fig) : screen.fig} n={figN} />))}
      follow={receipt ? 1 : undefined}
      footer={<MainButton label="Check" onPress={check} disabled={!allPlaced || status !== 'answering'} />}
      answerFooter={verdict ? <VerdictFooter verdict={verdict} button={button}
        announcement={receipt && answer ? item.label + ': ' + answer.label : undefined}
        previewWhy={!receipt} explanation={receipt && locked && (diagram ?? (screen.fig &&
          <View style={{ paddingHorizontal: 12 }}><Sheet fig={revealed(screen.fig)} n={figN} /></View>))} /> : null}
    >
      {!receipt && <Prompt>{screen.prompt}</Prompt>}
      {oneByOne && item ? <View key="sort-card" style={styles.shortCard}>
        <View style={styles.shortNav}>
          <Pressable accessibilityRole="button" accessibilityLabel="Previous item"
            accessibilityState={{ disabled: focus === 0 }} disabled={focus === 0}
            onPress={() => setFocus(focus - 1)} style={[styles.shortArrow, { borderColor: p.line }]}>
            <Text style={[styles.shortArrowText, { color: focus ? p.ink : p.faint }]}>‹</Text>
          </Pressable>
          <Text style={[styles.shortCount, { color: p.muted }]} accessibilityLiveRegion="polite">
            {focus + 1} of {pool.length} · {Object.values(placed).filter(x => x !== null).length} sorted
          </Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Next item"
            accessibilityState={{ disabled: focus === pool.length - 1 }} disabled={focus === pool.length - 1}
            onPress={() => setFocus(focus + 1)} style={[styles.shortArrow, { borderColor: p.line }]}>
            <Text style={[styles.shortArrowText, { color: focus < pool.length - 1 ? p.ink : p.faint }]}>›</Text>
          </Pressable>
        </View>
        <Body testID="phone-sort-item">{item.label}</Body>
        {!receipt && <View accessibilityRole="radiogroup" accessibilityLabel="Choose a category" style={{ gap: 8 }}>
          {screen.bins.map(bin => {
            const chosen = shown[item.id] === bin.id;
            const say = chosen && status !== 'answering'
              ? stateOf(item.id) === 'wrong' ? ', incorrect' : locked ? ', correct' : '' : '';
            return <LessonRadio key={bin.id}
              accessibilityLabel={bin.label + say} accessibilityState={{ checked: chosen, disabled: status !== 'answering' }}
              disabled={status !== 'answering'} onPress={() => assign(bin.id)}
              style={[styles.shortCategory, { borderColor: chosen ? p.select : p.line, backgroundColor: chosen ? p.selectBg : p.page }]}>
              <Text style={[styles.shortLabel, { color: p.ink }]}>{bin.label}</Text>
              {chosen && status !== 'answering' && say && <Mark kind={stateOf(item.id) === 'wrong' ? 'bad' : 'ok'} size={18}
                color={stateOf(item.id) === 'wrong' ? p.badText : p.okText} />}
            </LessonRadio>;
          })}
        </View>}
      </View> : <>
      {status === 'answering' && <Instruction>Tap an item, then a box title. Tap a placed item to take it back.</Instruction>}
      <View style={styles.bins}>
        {screen.bins.map((bin, b) => (
          <Bin
            key={bin.id}
            label={bin.label}
            target={sel !== null && status === 'answering'}
            tick={status === 'right'}
            tickDelay={reduced ? 0 : (b + 1) * motion.base}
            disabled={status !== 'answering' || sel === null}
            onPress={() => tapBin(bin.id)}
          >
            {pool
              .filter((it) => shown[it.id] === bin.id)
              .sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id))
              .map((it) => (
                <PlacedItem key={it.id} label={it.label} state={stateOf(it.id)} disabled={status !== 'answering'} onPress={() => tapPlaced(it.id)} />
              ))}
          </Bin>
        ))}
      </View>
      {!locked && (
        <View style={styles.pool}>
          {pool
            .filter((it) => placed[it.id] === null)
            .map((it) => {
              const on = sel === it.id;
              return (
                <Pressable
                  key={it.id}
                  accessibilityRole="button"
                  accessibilityLabel={it.label}
                  aria-pressed={on}
                  accessibilityState={{ selected: on, disabled: status !== 'answering' }}
                  disabled={status !== 'answering'}
                  onPress={() => tapPoolItem(it.id)}
                  style={({ pressed }) => [
                    styles.chip,
                    { borderColor: on ? p.select : p.line, backgroundColor: on || pressed ? p.selectBg : p.page, borderBottomWidth: 2 + LIP },
                  ]}
                >
                  <Text style={[styles.chipText, { color: p.ink }]} maxFontSizeMultiplier={1.3}>
                    {it.label}
                  </Text>
                </Pressable>
              );
            })}
        </View>
      )}
      </>}
      {picked && picked.id !== answer?.id && <Body>{`Your choice: **${picked.label}**`}</Body>}
      {answer && <Body>{`Correct category: **${answer.label}**`}</Body>}
    </Frame>
  );
}

/** The title places a selection. The tiles below it are separate buttons to send items back. */
function Bin({ label, target, tick, tickDelay, disabled, onPress, children }: { label: string; target: boolean; tick: boolean; tickDelay: number; disabled: boolean; onPress: () => void; children: ReactNode }) {
  const { palette: p } = useTheme();
  const [ticked, setTicked] = useState(false);
  useEffect(() => {
    if (!tick) return setTicked(false);
    const id = setTimeout(() => setTicked(true), tickDelay);
    return () => clearTimeout(id);
  }, [tick, tickDelay]);
  const border = ticked ? p.ok : p.lineStrong;
  return (
    <View style={[styles.bin, { borderColor: border, backgroundColor: ticked ? p.okBg : p.page, borderStyle: ticked ? 'solid' : 'dashed' }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${target ? 'Put it in: ' : ''}${label}${ticked ? ', correct' : ''}`}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [
          styles.binHead,
          target && { borderColor: p.select, backgroundColor: p.selectBg, opacity: pressed ? 0.75 : 1 },
        ]}
      >
        <Text style={[styles.binLabel, { color: ticked ? p.okText : target ? p.ink : p.muted }]} maxFontSizeMultiplier={1.3}>
          {label}
        </Text>
        {ticked && (
          <Pop trigger>
            <Mark kind="ok" color={p.ok} size={14} />
          </Pop>
        )}
      </Pressable>
      <View style={styles.binItems}>
        {children}
      </View>
    </View>
  );
}

/** An item inside a bin: tap to send it back. Red and shaking when wrong; green once right. */
function PlacedItem({ label, state, disabled, onPress }: { label: string; state: ItemState; disabled: boolean; onPress: () => void }) {
  const { palette: p } = useTheme();
  const bad = state === 'wrong';
  const ok = state === 'right' || state === 'shown';
  const said = bad ? ', incorrect' : ok ? ', correct' : '';
  return (
    <Rise>
      <Shake trigger={bad}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label}${said}${disabled ? '' : ', tap to send back'}`}
          disabled={disabled}
          accessibilityState={{ disabled }}
          onPress={onPress}
          style={[styles.placed, { borderColor: bad ? p.bad : ok ? p.ok : p.line, backgroundColor: bad ? p.badBg : ok ? p.okBg : p.page }]}
        >
          <Text style={[styles.placedText, { color: bad ? p.badText : ok ? p.okText : p.ink }]} maxFontSizeMultiplier={1.3}>
            {label}
          </Text>
        </Pressable>
        {bad && (
          <View style={styles.mark} pointerEvents="none">
            <Mark kind="bad" color={p.bad} size={14} />
          </View>
        )}
      </Shake>
    </Rise>
  );
}

const styles = StyleSheet.create({
  shortCard: { gap: 10 },
  shortNav: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  shortArrow: { minHeight: touch, minWidth: touch, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: radius.pill },
  shortArrowText: { fontFamily: font.displaySemi, fontSize: 24 },
  shortCount: { flex: 1, textAlign: 'center', fontFamily: font.bodyMedium, fontSize: 16 },
  shortCategory: { minHeight: touch + 4, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, borderRadius: radius.m, borderWidth: 1.5 },
  shortLabel: { fontFamily: font.bodySemi, fontSize: 17, lineHeight: 23, flexShrink: 1 },
  bins: { flexDirection: 'row', gap: 10, alignItems: 'stretch' },
  bin: { flex: 1, minWidth: 0, minHeight: 120, borderWidth: 2, borderRadius: radius.m, padding: 8, gap: 8 },
  binHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: touch, paddingHorizontal: 3, paddingVertical: 5, borderWidth: 1.5, borderColor: 'transparent', borderRadius: radius.s },
  binLabel: { flexShrink: 1, fontFamily: font.bodySemi, fontSize: 14, lineHeight: 18, textAlign: 'center' },
  binItems: { gap: 8 },
  placed: { minHeight: touch, borderWidth: 2, borderRadius: radius.s, paddingHorizontal: 10, paddingVertical: 8, justifyContent: 'center' },
  placedText: { fontFamily: font.bodyMedium, fontSize: 15, lineHeight: 20 },
  mark: { position: 'absolute', top: -7, right: -7 },
  pool: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginTop: 4 },
  chip: { minHeight: touch + 6, borderWidth: 2, borderRadius: radius.m, paddingHorizontal: 14, paddingVertical: 10, justifyContent: 'center', maxWidth: '100%' },
  chipText: { fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 21 },
});
