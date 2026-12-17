// One phone viewport, one reading surface. Pagination is local presentation:
// moving between parts never touches the lesson index, an attempt or a mark.
import { Children, Fragment, isValidElement, useContext, useEffect, useLayoutEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { CheckedSheetRoom, LessonFigs, SharedSheet, SheetVisible } from '@/figures/anim';
import { LessonFigureColumn } from '@/figures/lesson-column';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { MainButton } from '@/ui/parts';
import type { ResultStatus } from '@/ui/verdict-copy';
import { Glide, Rise, ScreenEnter, useReducedMotionPref } from '@/ui/motion';
import { fitPhonePages, pageOfBlock } from './page-fit';
import { isDesktopAnswer } from '@/ui/desktop-answer';
import { READING_MAX } from './reading';
import { Instruction, Prompt, Title } from './text';

export const CONTENT_MAX = 560;
export const CONTENT_GUTTER = 16;
const GAP = 16;
const PAD_TOP = 10;
const PAD_END = 12;
const MIN_PAD = 4;
const RAIL = 44;
const FIG = 'lesson-figure';

export type ResultPhase = 'revealing' | 'ready' | null;

type Props = {
  children: ReactNode;
  footer: ReactNode;
  answerFooter?: ReactNode;
  center?: boolean;
  fig?: ReactNode;
  /** A responsive drawing below the setup, sized after the text has wrapped. */
  figAfter?: (room: number) => ReactNode;
  /** Show the measured drawing between the heading and its caption. */
  figAfterHeading?: boolean;
  /** A checked state changes the physical evidence in the figure. */
  figFirst?: boolean;
  stillContent?: boolean;
  /** Fit text-only pages before exposing controls that the page rail may move. */
  settleOnOpen?: boolean;
  /** A locked calculation replaces the chip bank. Refit once before painting it. */
  calculation?: ResultPhase;
  /** Newly revealed blocks should be brought into view (without advancing the lesson). */
  follow?: number;
  /** A one-shot edit request. Follow the surviving child with this blockId,
   * or the final action when there are no choices left. */
  followBlock?: { id: string | null; focus: boolean };
  endInView?: number;
  hiddenTailFooter?: (jump: () => void) => ReactNode;
  /** An answered substep may have more ungraded work on a later part. */
  nextPartStatus?: ResultStatus;
  scrollToTop?: number;
  /** Open a restored checked answer at its feedback, not an unrelated image. */
  startAtEnd?: boolean;
};
type Item = { key: string; node: ReactNode; keepWithNext?: boolean };
type Position = { at: 'first' } | { at: 'last' } | { at: 'block'; key: string };
const first: Position = { at: 'first' };
const last: Position = { at: 'last' };
const naturalKey = (node: ReactNode, i: number) => isValidElement(node) ? String(node.key ?? i) : String(i);
function childrenAsBlocks(children: ReactNode, prefix = ''): Item[] {
  return Children.toArray(children).flatMap((node, i) => {
    const key = prefix + naturalKey(node, i);
    if (isValidElement<{children: ReactNode}>(node) && node.type === Fragment) return childrenAsBlocks(node.props.children, key + '/');
    return [{ key, node, keepWithNext: isValidElement(node) && (node.type === Prompt || node.type === Title || node.type === Instruction) }];
  });
}

// CSS visibility keeps an inactive branch out of keyboard navigation as well as
// the visual tree; height:0 keeps it out of geometry. The child stays mounted,
// measured at the same width, including its text fields, timers and draft.
const webHidden: ViewStyle | undefined = Platform.OS === 'web' ? { visibility: 'hidden' } as ViewStyle : undefined;
const invisible = (hidden: boolean) => hidden ? {
  pointerEvents: 'none' as const, 'aria-hidden': true, accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants' as const,
} : {};

// Graphic arrows have a fixed footprint. At accessibility sizes the
// growing page count no longer runs under an absolute Back or Next label.
function PartArrow({ forward = false }: { forward?: boolean }) {
  const { palette: p } = useTheme();
  return <Svg width={22} height={22} viewBox="0 0 24 24" aria-hidden>
    <Path d={forward ? 'M9 5l7 7-7 7' : 'M15 5l-7 7 7 7'} fill="none" stroke={p.ink}
      strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>;
}

export function Frame({ children, footer, answerFooter, center, fig, figAfter, figAfterHeading, figFirst, stillContent, settleOnOpen, calculation, follow, followBlock, endInView, hiddenTailFooter, nextPartStatus: partStatus, scrollToTop, startAtEnd }: Props) {
  const { width, height: screenHeight } = useWindowDimensions();
  const wide = isDesktopAnswer(width, screenHeight);
  const phone = Math.min(width, screenHeight) <= 600;
  const reduced = useReducedMotionPref();
  const { palette: p } = useTheme();
  const shared = useContext(SharedSheet);
  const memory = useContext(LessonFigs);
  const [figureVisible, setFigureVisible] = useState(true);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [space, setSpace] = useState(0);
  const [sizes, setSizes] = useState<Record<string, number>>({});
  const [position, setPosition] = useState<Position>(startAtEnd ? last : first);
  const [desktopScrollY, setDesktopScrollY] = useState(0);
  const [keyboardInset, setKeyboardInset] = useState(0);
  const focusValues = useRef(false);
  const body = useRef<ComponentRef<typeof View>>(null);
  const column = useRef<ComponentRef<typeof View>>(null);
  const focusAfterTurn = useRef(false);
  const action = useRef<ComponentRef<typeof View>>(null);
  const hasVerdict = answerFooter != null && answerFooter !== false;
  const items = childrenAsBlocks(children);
  if (fig) items.unshift({ key: FIG, node: fig });

  // Use real line wrapping, actual available height *after* the sticky footer
  // (including Why?), and OS-scaled type. No estimated words-per-screen rules.
  const available = Math.max(0, space - PAD_TOP - PAD_END);
  if (figAfter && !fig) {
    // Use only *other* blocks. Measuring the drawing against its own last
    // height would oscillate between two physical pages after rotation.
    const lead = items.reduce((height, item) => {
      const h = sizes[item.key] ?? 0;
      return height + (h > 0 ? h + GAP : 0);
    }, 0);
    items.splice(figAfterHeading ? 1 : items.length, 0, { key: FIG, node: figAfter(Math.max(0, available - lead)) });
  }
  // Keep the full playback targets. Only a checked drawing can use this
  // ceiling; interactive answers must retain their original target geometry.
  const sheetRoom = phone && hasVerdict && space > 0
    ? space - (items.length > 1 ? RAIL : 0) - 2 * MIN_PAD
    : undefined;
  const measured = space > 0 && items.every(i => sizes[i.key] !== undefined);
  // The compact pager can insert its rail only after the actual font and
  // instrument heights have arrived. Publish the initial composition together
  // rather than showing the temporary unpaged layout and moving it a frame later.
  // Page turns and changes to text size never re-arm this gate.
  const fitBeforeFirstPaint = phone && !!(fig || figAfter || settleOnOpen) && !shared;
  const [firstLayoutReady, setFirstLayoutReady] = useState(!fitBeforeFirstPaint);
  const refit = phone && !!calculation;
  // Follow an edit once, not every time the page is measured. A manual
  // Previous or Next remains in charge until another edit is made.
  useLayoutEffect(() => {
    if (!followBlock) return;
    const target = followBlock.id === null ? -1 : items.findIndex(({ node }) =>
      isValidElement<{ blockId?: string }>(node) && node.props.blockId === followBlock.id);
    focusAfterTurn.current = false;
    if (phone) setPosition(target < 0 ? last : { at: 'block', key: items[target].key });
    if (!followBlock.focus || Platform.OS !== 'web' || !(column.current instanceof HTMLElement)) return;
    const container = target < 0 ? action.current : column.current.children[target];
    if (!(container instanceof HTMLElement)) return;
    const before = document.activeElement;
    const id = requestAnimationFrame(() => {
      if (document.activeElement !== document.body && document.activeElement !== before) return;
      container.querySelector<HTMLElement>('[role="button"]:not([aria-disabled="true"])')?.focus({ preventScroll: phone });
    });
    return () => cancelAnimationFrame(id);
  }, [followBlock]);

  useLayoutEffect(() => {
    if (!refit && !(phone && followBlock)) return;
    // On web the new heights are already available before paint. Use the inner
    // measuring views: a hidden page's outer box is deliberately zero-height.
    const surface = body.current;
    const list = column.current;
    if (Platform.OS === 'web' && surface instanceof HTMLElement && list instanceof HTMLElement) {
      const height = surface.getBoundingClientRect().height;
      const rows = Array.from(list.children, child => child.firstElementChild?.getBoundingClientRect().height ?? 0);
      if (height > 0 && rows.length === items.length && rows.every(h => h > 0)) {
        setSpace(height);
        setSizes(Object.fromEntries(items.map(({ key }, i) => [key, Math.ceil(rows[i] * 2) / 2])));
        if (refit) setPosition(figFirst && fig ? first : last);
        return;
      }
    }
    // Native needs onLayout. Use the same guarded measurement as initial entry.
    if (refit) setFirstLayoutReady(false);
  }, [refit, followBlock]);
  // The actual footer already owns its space. Keep it available for focus
  // while measuring the new body, including with reduced motion.
  const footerReady = firstLayoutReady || refit;
  useEffect(() => {
    if (firstLayoutReady) return;
    const fallback = setTimeout(() => setFirstLayoutReady(true), 180);
    return () => clearTimeout(fallback);
  }, [firstLayoutReady]);
  useEffect(() => {
    if (firstLayoutReady || !measured) return;
    let second = 0;
    const first = requestAnimationFrame(() => { second = requestAnimationFrame(() => setFirstLayoutReady(true)); });
    return () => { cancelAnimationFrame(first); cancelAnimationFrame(second); };
  }, [firstLayoutReady, measured, sizes, space]);
  const [opening] = useState(() => new Set(items.map(x => x.key)));
  const heights = items.map(i => ({ height: sizes[i.key] ?? 0, keepWithNext: i.keepWithNext }));
  const pages = phone && measured ? fitPhonePages(heights, available, GAP, RAIL)
    : [{ from: 0, to: items.length, height: 0 }];
  const paged = pages.length > 1;
  const index = position.at === 'last' ? pages.length - 1
    : position.at === 'first' ? 0 : pageOfBlock(pages, Math.max(0, items.findIndex(i => i.key === position.key)));
  const current = pages[index];
  const finalPage = index === pages.length - 1;
  const budget = available - (paged ? RAIL : 0);
  // A full-size drawing can miss the viewport by a few points after Check.
  // Borrow only page-edge whitespace. Never shrink type, artwork or tap areas.
  const tight = phone && measured && current.height > budget && current.height <= budget + PAD_TOP + PAD_END - 2 * MIN_PAD;
  const fits = measured && (tight || current.height <= budget + 1);
  const canScroll = !phone || !fits;
  const readTail = endInView === 1 && Boolean(fig && hiddenTailFooter);
  const positiveHeights = !phone && readTail ? heights.map(b => b.height).filter(h => h > 0) : [];
  const tailHeight = positiveHeights.at(-1) ?? 0;
  // Once half a touch target is visible, the values already have an affordance.
  // Use measured sizes, not ResizeObserver callback order (a large desktop can
  // finish layout with every component visible and zero scroll events).
  const tailTop = PAD_TOP + positiveHeights.slice(0, -1).reduce((sum,h) => sum + h + GAP, 0);
  const legacyTail = !phone && readTail && measured && tailHeight > 0 &&
    tailTop + Math.min(22, tailHeight / 2) > space + desktopScrollY;

  // Direct authored changes take precedence. Remeasuring after focus/rotation
  // keeps the block the pupil explicitly navigated to, rather than a page number.
  const previous = useRef({ follow, endInView, scrollToTop, hasVerdict, keys: items.map(x => x.key) });
  useEffect(() => {
    const prev = previous.current;
    const keys = items.map(x => x.key);
    let target: Position | undefined;
    if (scrollToTop !== undefined && prev.scrollToTop !== scrollToTop) target = first;
    else if (hasVerdict && !prev.hasVerdict && figFirst && fig) target = first;
    else if ((follow !== undefined && follow !== prev.follow) || (endInView !== undefined && endInView > 1 && endInView !== prev.endInView)) {
      const firstAdded = keys.find(k => !prev.keys.includes(k));
      target = firstAdded ? { at: 'block', key: firstAdded } : last;
    }
    previous.current = { follow, endInView, scrollToTop, hasVerdict, keys };
    if (target) {
      setPosition(target);
      if (!phone) {
        const toTop = target.at === 'first';
        const id = requestAnimationFrame(() => toTop ? scroll.current?.scrollTo({ y: 0, animated: !reduced }) : scroll.current?.scrollToEnd({ animated: !reduced }));
        return () => cancelAnimationFrame(id);
      }
    }
  });

  useEffect(() => {
    if (phone || (!hasVerdict && (endInView === undefined || readTail))) return;
    const id = setTimeout(() => hasVerdict && figFirst
      ? scroll.current?.scrollTo({ y: 0, animated: !reduced })
      : scroll.current?.scrollToEnd({ animated: !reduced }), hasVerdict ? 0 : (endInView ?? 0) > 1 ? 60 : 700);
    return () => clearTimeout(id);
  }, [phone, hasVerdict, endInView, readTail, figFirst, reduced]);
  // iOS Safari can shrink only its visual viewport while the layout viewport
  // remains full height. Keep the primary action above an actual editing keyboard;
  // never turn ordinary zoom/browser chrome into a phantom bottom inset.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.visualViewport) return;
    const visual = window.visualViewport;
    const update = () => {
      const editing = document.activeElement?.matches('input, textarea, [contenteditable="true"]');
      const inset = window.innerHeight - visual.height - visual.offsetTop;
      setKeyboardInset(editing && Math.abs(visual.scale - 1) < .02 && inset > 90 ? Math.round(inset) : 0);
    };
    visual.addEventListener('resize', update); visual.addEventListener('scroll', update);
    document.addEventListener('focusin', update); document.addEventListener('focusout', update);
    return () => {
      visual.removeEventListener('resize', update); visual.removeEventListener('scroll', update);
      document.removeEventListener('focusin', update); document.removeEventListener('focusout', update);
    };
  }, []);
  useEffect(() => { if (memory) memory.scrollY = 0; }, [memory]);
  useEffect(() => {
    if (!phone) return;
    const id = requestAnimationFrame(() => {
      // Do not move an editing control away when OS keyboard/zoom changes
      // physical pagination; the ScrollView may need to reveal its caret.
      const editing = Platform.OS === 'web' && document.activeElement?.matches('input, textarea');
      if (!editing) scroll.current?.scrollTo({ y: 0, animated: false });
      if (focusAfterTurn.current && Platform.OS === 'web' && column.current instanceof HTMLElement) {
        // The previous footer/controls may now be inert. Send keyboard focus
        // to the first visible block instead of stranding it on the document.
        const destination = focusValues.current && column.current.querySelector<HTMLElement>('[aria-label="Values"] [role="button"]:not([aria-disabled="true"])');
        const firstBlock = destination || Array.from(column.current.querySelectorAll<HTMLElement>('[data-testid="phone-page-block"],[data-testid="phone-page-fallback"]'))
          .find(x => x.getBoundingClientRect().height > 0);
        if (firstBlock) {
          // A reading block needs programmatic focus. The quantity chip is
          // already a real tab stop; changing its tabIndex loses Shift+Tab.
          if (!destination) firstBlock.tabIndex = -1;
          firstBlock.focus({ preventScroll: true });
        }
      }
      focusAfterTurn.current = false; focusValues.current = false;
    });
    return () => cancelAnimationFrame(id);
  }, [phone, index, current.from]);
  function turn(page: number) {
    if (page < 0 || page >= pages.length) return;
    const key = items[pages[page].from]?.key;
    if (key !== undefined) {
      focusAfterTurn.current = true;
      setPosition({ at: 'block', key });
    }
  }
  function record(key: string, value: number) {
    // Drop subpixel ResizeObserver noise without rounding down real content.
    const n = Math.ceil(value * 2) / 2;
    setSizes(old => old[key] === n ? old : { ...old, [key]: n });
  }
  const jumpTail = () => {
    if (phone) { focusValues.current = true; turn(pages.length - 1); }
    else scroll.current?.scrollToEnd({ animated: !reduced });
  };
  // The pagination control stands in for a checked action, not for its grade.
  // Read only a status explicitly supplied to the action, never its title.
  // Wrapped actions and multi-step tasks can pass their status separately.
  const nextPartStatus = partStatus ?? (isValidElement<{ resultStatus?: ResultStatus }>(footer)
    ? footer.props.resultStatus : undefined);
  const nextPart = paged && !finalPage && !hasVerdict;
  // Keep the taller of the real action and its pagination replacement in
  // layout. Otherwise a taller final action can push its own evidence to a
  // new page, disappear, shrink the footer, fit again and keep oscillating.
  const stacked = nextPart && !!nextPartStatus;
  let previousPositive = false;

  return (
    <KeyboardAvoidingView style={[styles.root, keyboardInset ? { paddingBottom: keyboardInset } : undefined]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined} enabled={Platform.OS === 'ios'}
      testID={phone ? 'phone-lesson-frame' : undefined}>
      <View ref={body} {...invisible(!firstLayoutReady)} style={[styles.body, !firstLayoutReady && [styles.measuring, webHidden]]} onLayout={e => {
        // A covered web route reports a zero-width box. Keep the last real
        // measurements so Back cannot expose an unpaged frame first.
        const { width, height } = e.nativeEvent.layout;
        if (!settleOnOpen || width > 0) setSpace(height);
      }}>
        {paged && <View style={styles.rail}>
          <Pressable testID="phone-page-back" accessibilityRole="button" accessibilityLabel="Previous part"
            accessibilityState={{ disabled: index === 0 }} disabled={!index} style={styles.partArrow}
            onPress={() => turn(index - 1)}>
            {index ? <PartArrow /> : null}
          </Pressable>
          <Text testID="phone-page-indicator" accessibilityLiveRegion="polite" style={[styles.count, { color: p.muted }]}>
            {'Part ' + (index + 1) + ' of ' + pages.length}
          </Text>
          {hasVerdict && !finalPage ? <Pressable accessibilityRole="button" accessibilityLabel="View next part"
            style={styles.partArrow} onPress={() => turn(index + 1)}><PartArrow forward /></Pressable>
            : <View style={styles.partArrow} />}
        </View>}
        <ScrollView ref={scroll} testID={phone ? 'phone-page-body' : undefined} style={styles.scroll}
          contentContainerStyle={[styles.content, tight && styles.tight, center && styles.center]} scrollEnabled={canScroll}
          keyboardShouldPersistTaps="handled" scrollEventThrottle={32}
          showsVerticalScrollIndicator={canScroll}
          onScroll={e => {
            const { contentOffset } = e.nativeEvent;
            if (memory) memory.scrollY = contentOffset.y;
            if (!phone && readTail) setDesktopScrollY(contentOffset.y);
            const visible = !fig || contentOffset.y < PAD_TOP + (sizes[FIG] ?? 0) * 0.7;
            if (visible !== figureVisible) setFigureVisible(visible);
          }}>
          <View ref={column} style={[styles.column, wide && styles.wide]}>
            {items.map((item, i) => {
              const active = i >= current.from && i < current.to;
              const positive = (sizes[item.key] ?? 1) > 0;
              const separated = active && positive && previousPositive;
              if (active && positive) previousPositive = true;
              return <View key={item.key}
                testID={phone && active ? !fits && measured && positive && heights[i].height > available - (paged ? RAIL : 0) + 1 ? 'phone-page-fallback' : 'phone-page-block' : undefined}
                onFocus={e => {
                  // Remember the *specific* editing block, not just the first
                  // block of this page, before a soft keyboard takes its space.
                  const target = e.target;
                  if (active && (Platform.OS !== 'web' || (target instanceof HTMLElement && target.matches('input,textarea,[contenteditable="true"]'))))
                    setPosition(old => old.at === 'block' && old.key === item.key ? old : { at:'block', key:item.key });
                }}
                {...invisible(!active)}
                style={!active ? [styles.offPage, webHidden] : separated ? { marginTop: GAP } : undefined}>
                <View collapsable={false} onLayout={e => {
                  const { width, height } = e.nativeEvent.layout;
                  if (!settleOnOpen || width > 0) record(item.key, height);
                }} style={[styles.measure, wide && item.key === FIG && styles.column]}>
                  {item.key === FIG ? <SheetVisible.Provider value={firstLayoutReady && active && figureVisible}>
                    <CheckedSheetRoom.Provider value={sheetRoom}>
                      <LessonFigureColumn.Provider value={Math.max(0, Math.min(CONTENT_MAX, width - CONTENT_GUTTER * 2))}>
                        {shared ? <Glide fromY={shared.fromY}>{item.node}</Glide> : item.node}
                      </LessonFigureColumn.Provider>
                    </CheckedSheetRoom.Provider>
                  </SheetVisible.Provider> : <SheetVisible.Provider value={firstLayoutReady && active}>
                    {/* Inline instruments such as the timing gate also have a clock. */}
                    {!stillContent && !opening.has(item.key) ? <Rise>{item.node}</Rise>
                      : shared && !stillContent ? <ScreenEnter style={styles.measure} from={10}>{item.node}</ScreenEnter> : item.node}
                  </SheetVisible.Provider>}
                </View>
              </View>;
            })}
          </View>
        </ScrollView>
      </View>
      <View {...invisible(!footerReady)} style={[styles.footer, !footerReady && [styles.measuring, webHidden], hasVerdict && { backgroundColor: p.page, borderTopColor: calculation === 'revealing' ? p.page : p.line, borderTopWidth: 1 }]}>
        <View style={[styles.footerColumn, wide && styles.wide, stacked && styles.overlap]}>
          <View ref={followBlock ? action : undefined} {...invisible(nextPart)} style={nextPart && [styles.covered, stacked && styles.slot, webHidden]}>
            {hasVerdict ? answerFooter : legacyTail && hiddenTailFooter ? hiddenTailFooter(jumpTail) : footer}
          </View>
          {/* Keep the original disabled Check in place until the measured
              verdict appears. It cannot be activated or reached by Tab. */}
          {calculation === 'revealing' && <View {...invisible(true)} style={styles.next}>{footer}</View>}
          {nextPart && <View testID="phone-page-next" style={stacked ? [styles.slot, styles.overlapNext] : styles.next}>
            {readTail && hiddenTailFooter && index === pages.length-2 ? hiddenTailFooter(jumpTail) :
              <MainButton label="Next part" resultStatus={nextPartStatus} onPress={() => turn(index + 1)} />}
          </View>}
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, minHeight: 0 },
  body: { flex: 1, minHeight: 0 },
  measuring: { opacity: 0 },
  scroll: { flex: 1, minHeight: 0 },
  content: { paddingHorizontal: CONTENT_GUTTER, paddingTop: PAD_TOP, paddingBottom: PAD_END, flexGrow: 1 },
  tight: { paddingTop: MIN_PAD, paddingBottom: MIN_PAD },
  center: { justifyContent: 'center' },
  wide: { maxWidth: READING_MAX },
  column: { width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center' },
  measure: { flexShrink: 0, width: '100%' },
  offPage: { height: 0, overflow: 'hidden', opacity: 0, flexShrink: 0 },
  covered: { opacity: 0, minHeight: 58 },
  overlap: { flexDirection: 'row', alignItems: 'flex-end' },
  slot: { width: '100%', flexShrink: 0 },
  overlapNext: { marginStart: '-100%' },
  footer: { paddingHorizontal: 16, paddingTop: 6, paddingBottom: 12 },
  footerColumn: { minHeight: 58, width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center' },
  next: { position: 'absolute', bottom: 0, left: 0, right: 0 },
  rail: { height: RAIL, flexShrink: 0, flexDirection: 'row', width: '100%', maxWidth: CONTENT_MAX + 32,
    paddingHorizontal: 8, alignSelf: 'center', justifyContent: 'space-between', alignItems: 'center' },
  partArrow: { height: RAIL, width: 48, justifyContent: 'center', alignItems: 'center' },
  count: { fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 22, textAlign: 'center', flexShrink: 1 },
});
