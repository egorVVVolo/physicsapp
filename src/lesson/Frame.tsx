// Shared lesson layout: scrollable figure and content, then one sticky action section.
// A checked answer replaces the regular footer in flow; no invisible duplicate Check,
// no overlay on the figure. The selected answer remains reachable above the action.
import { Children, isValidElement, useContext, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { LessonFigs, SharedSheet, SheetVisible } from '@/figures/anim';
import { useTheme } from '@/theme/ThemeContext';
import { Glide, Rise, ScreenEnter, useReducedMotionPref } from '@/ui/motion';

// Children.toArray normalizes keys (including nested arrays) across in-place reveals.
const blockKey = (block: ReactNode, i: number) => isValidElement(block) ? block.key ?? i : i;

export const CONTENT_MAX = 560;
const PAD_END = 40;
const PAD_TOP = 12; // the content's top padding: the figure starts this far down

/**
 * `figFirst`: when answer feedback appears, keep the figure in view instead of scrolling to the answer cards
 * (the figure shows what the question hid: a flight that plays, a number on the scales).
 */
type Props = {
  children: ReactNode;
  footer: ReactNode;
  answerFooter?: ReactNode;
  center?: boolean;
  fig?: ReactNode;
  figFirst?: boolean;
  /** Show a compact practice screen's instructional text immediately. */
  stillContent?: boolean;
  /** Each time this changes (a paragraph is added), the content scrolls to its end so the new part is in view. */
  follow?: number;
  /** Set, and each time it changes: if the end of the content is hidden below the footer, scroll it into view. */
  endInView?: number;
  /** Optional replacement for a disabled footer when the final control row is off screen. */
  hiddenTailFooter?: (jump: () => void) => ReactNode;
  /** A change returns the viewport to the top when an in-place activity swaps its main figure. */
  scrollToTop?: number;
};

export function Frame({ children, footer, answerFooter, center, fig, figFirst, stillContent, follow, endInView, hiddenTailFooter, scrollToTop }: Props) {
  const reduced = useReducedMotionPref();
  const { palette: p } = useTheme();
  const hasAnswerFooter = answerFooter != null;
  const blocks = Children.toArray(children);
  // A new page already has one entrance, owned by its player. Only blocks added AFTER an action rise separately.
  const [openingKeys] = useState(() => new Set(blocks.map(blockKey)));
  const memory = useContext(LessonFigs);
  const shared = useContext(SharedSheet);
  const kept = !!fig && shared !== null; // the sheet stays from the screen before
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  // the figure's height and whether it is still in view: scrolled more than 70 % of it above the top, its loops pause
  const [figH, setFigH] = useState(0);
  const [figInView, setFigInView] = useState(true);
  const hasFigureTail = Boolean(fig && hiddenTailFooter);
  const readingFigure = hasFigureTail && endInView === 1;
  const effectiveEndInView = readingFigure ? undefined : endInView;
  const tail = useRef({ viewport: 0, content: 0, block: 0, offset: 0 });
  const [tailHidden, setTailHidden] = useState(false);
  const measureTail = (update: Partial<typeof tail.current>) => {
    const m = Object.assign(tail.current, update);
    if (!readingFigure || !m.viewport || !m.content || !m.block) return;
    // Last block ends at the scroll content's bottom padding. Keep the hint until
    // at least half the first touch target is visible above the fixed footer.
    const hidden = m.content - PAD_END - m.block + Math.min(22, m.block / 2) > m.offset + m.viewport;
    if (hidden !== tailHidden) setTailHidden(hidden);
  };

  // a new screen starts at the top
  useEffect(() => {
    if (memory) memory.scrollY = 0;
  }, [memory]);

  const [followed] = useState(() => ({ last: follow }));
  useEffect(() => {
    if (follow === followed.last) return;
    followed.last = follow;
    // wait for the new block to be laid out, then bring it into view
    const id = setTimeout(() => scroll.current?.scrollToEnd({ animated: !reduced }), 120);
    return () => clearTimeout(id);
  }, [follow, followed, reduced]);

  useEffect(() => {
    if (effectiveEndInView === undefined) return;
    // after the blocks have risen into place, so the learner sees the top of the screen first
    const id = setTimeout(() => scroll.current?.scrollToEnd({ animated: !reduced }), effectiveEndInView > 1 ? 60 : 700);
    return () => clearTimeout(id);
  }, [effectiveEndInView, reduced]);

  useEffect(() => {
    if (scrollToTop === undefined) return;
    const id = requestAnimationFrame(() => scroll.current?.scrollTo({ y: 0, animated: false }));
    return () => cancelAnimationFrame(id);
  }, [scrollToTop]);

  useEffect(() => {
    if (!hasAnswerFooter) return;
    const id = requestAnimationFrame(() =>
      figFirst ? scroll.current?.scrollTo({ y: 0, animated: !reduced }) : scroll.current?.scrollToEnd({ animated: !reduced }),
    );
    return () => cancelAnimationFrame(id);
  }, [hasAnswerFooter, reduced, figFirst]);

  return (
    <View style={styles.root}>
      <ScrollView
        ref={scroll}
        style={styles.scroll}
        contentContainerStyle={[styles.content, center && styles.center]}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={32}
        onLayout={(e) => measureTail({ viewport: e.nativeEvent.layout.height })}
        onContentSizeChange={(_w, h) => measureTail({ content: h })}
        onScroll={(e) => {
          const y = e.nativeEvent.contentOffset.y;
          if (readingFigure) measureTail({ offset: y }); else tail.current.offset = y;
          if (memory) memory.scrollY = y;
          const inView = figH === 0 || y < PAD_TOP + figH * 0.7;
          if (inView !== figInView) setFigInView(inView);
        }}
      >
        <View style={styles.column}>
          {fig ? (
            <SheetVisible.Provider value={figInView}>
              <View onLayout={(e) => setFigH(e.nativeEvent.layout.height)}>
                {kept ? <Glide fromY={shared.fromY}>{fig}</Glide> : fig}
              </View>
            </SheetVisible.Provider>
          ) : null}
          {stillContent ? <View style={styles.blocks}>{children}</View> : (
            <ScreenEnter still={!kept} from={10} style={styles.blocks}>
              {blocks.map((block, i) => {
                const key = blockKey(block, i);
                if (hasFigureTail && i === blocks.length - 1) {
                  return <View key={key} onLayout={(e) => measureTail({ block: e.nativeEvent.layout.height })}>{block}</View>;
                }
                return openingKeys.has(key) ? <View key={key}>{block}</View> : <Rise key={key}>{block}</Rise>;
              })}
            </ScreenEnter>
          )}
        </View>
      </ScrollView>
      <View style={[styles.footer, hasAnswerFooter && styles.answerFooter, hasAnswerFooter && { backgroundColor: p.page, borderTopColor: p.line }]}>
        <View style={styles.column}>
          {answerFooter ?? (readingFigure && hiddenTailFooter && tailHidden
            ? hiddenTailFooter(() => scroll.current?.scrollToEnd({ animated: !reduced }))
            : footer)}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: PAD_TOP, paddingBottom: PAD_END, flexGrow: 1 },
  center: { justifyContent: 'center' },
  column: { width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center', gap: 20 },
  blocks: { gap: 20 },
  footer: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 16 },
  answerFooter: { borderTopWidth: 1, paddingTop: 10 },
});
