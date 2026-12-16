import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { stamp } from '@/art/brand';
import { uiIcon } from '@/art/uiIcons';
import { lessonRecall } from '@/content/recall';
import type { Lesson } from '@/content/types';
import { Puck } from '@/figures/Puck';
import { lessonVerdict } from '@/session/breakdown';
import type { LessonState } from '@/session/logic';
import { colorOfLesson } from '@/theme/levelColor';
import { useTheme } from '@/theme/ThemeContext';
import { readingType } from '@/theme/reading';
import { useDesktopAnswer } from '@/ui/desktop-answer';
import { font, radius, reward, soonGrey, touch, type LevelColor } from '@/theme/tokens';
import { Art } from '@/ui/Art';
import { feedback } from '@/ui/feedback';
import { immediatePress, useReducedMotionPref } from '@/ui/motion';
import { MainButton, VerdictButton } from '@/ui/parts';

/** What finishing this lesson changed: a new notebook card or not, and the day streak before and after. */
export type FinishInfo = { firstTime: boolean; runBefore: number; runAfter: number; newDay: boolean };
type Props = {
  lesson: Lesson;
  state: LessonState;
  finish: FinishInfo | null;
  onContinue: () => void;
  onNext: () => void;
  nextLabel: string;
  onReplay: () => void;
  onSecondLook?: () => void;
  onDone: () => void;
  returning: boolean;
};

/** A learner can leave from this receipt without paging through their analysis. */
export function LessonComplete({ lesson, state, finish, onContinue, onNext, nextLabel, onReplay, onSecondLook, onDone, returning }: Props) {
  const { palette: p, level } = useTheme();
  const { width, height } = useWindowDimensions();
  const desk = useDesktopAnswer();
  const safe = useSafeAreaInsets();
  const reduced = useReducedMotionPref();
  const color = colorOfLesson(lesson.id);
  const tint = level(color);
  const tight = width < 360 || height - safe.top - safe.bottom < 645;
  const inset = tight ? 16 : 20;
  const top = tight ? 6 : 16;
  const bottom = tight ? 6 : 18;
  const sectionGap = tight ? 12 : 22;
  const middleGap = tight ? 14 : 24;
  const headingGap = tight ? 2 : 5;
  const { lead, evidence } = lessonRecall(lesson);
  const verdict = lessonVerdict(lesson, state);
  const { earned, available } = verdict.score;
  const receipt = [
    finish?.firstTime ? 'Added to Notebook' : null,
    finish?.newDay && finish.runAfter > 0 ? `${finish.runAfter}-day streak` : null,
  ].filter(Boolean).join(' · ');
  const scoreAvailable = verdict.stamp !== 'Incomplete record' && available > 0;
  const marks = scoreAvailable ? `Final questions · ${earned}/${available}\u00a0marks` : 'No complete score saved';
  const [dimensions, setDimensions] = useState({ body: 0, lesson: 0, heading: 0, idea: 0, score: 0 });
  const [showProgress, setShowProgress] = useState(false);
  const [fresh, setFresh] = useState(!returning);
  const reading = useRef<ComponentRef<typeof ScrollView>>(null);
  const measure = (key: keyof typeof dimensions) => (e: LayoutChangeEvent) => {
    const h = e.nativeEvent.layout.height;
    setDimensions(current => Math.abs(current[key] - h) < 0.5 ? current : { ...current, [key]: h });
  };
  // Measure the actual type, not a guessed OS fontScale. Fit the full receipt
  // normally; enlarged text gets two readable facets with the same actions.
  const needsBoth = top + bottom + sectionGap + middleGap + headingGap
    + dimensions.lesson + dimensions.heading + dimensions.idea + dimensions.score;
  const split = Object.values(dimensions).every(h => h > 0) && needsBoth > dimensions.body + 1;
  const NextButton = returning ? MainButton : VerdictButton;
  useEffect(() => {
    if (!split) setShowProgress(false);
  }, [split]);
  // The final control can be a custom Skip link whose next tap lands on any
  // footer action. Absorb that tap without withholding the receipt or moving
  // a button, and never lock an intentional return from the detailed result.
  useEffect(() => {
    if (returning) return;
    const timer = setTimeout(() => setFresh(false), 240);
    return () => clearTimeout(timer);
  }, [returning]);
  const lock = fresh && !returning;

  return (
    <View testID="lesson-complete" style={[styles.page, { paddingTop: safe.top, paddingBottom: safe.bottom, backgroundColor: p.page }]}>
      <ScrollView ref={reading} testID="lesson-complete-reading" bounces={false} alwaysBounceVertical={false} onLayout={measure('body')}
        contentContainerStyle={[styles.reading, { paddingTop: top, paddingBottom: bottom,
          paddingLeft: safe.left + inset, paddingRight: safe.right + inset }]}>
        <View style={[styles.column, desk && styles.wideColumn, { gap: split ? 4 : sectionGap }]}>
          <View style={{ gap: split ? 0 : headingGap }}>
            <View onLayout={measure('lesson')} style={styles.lessonRow}>
              <Text accessibilityRole={split ? 'header' : undefined} accessibilityLabel={split ? 'Lesson complete' : undefined}
                accessibilityHint={split ? lesson.title : undefined}
                style={[styles.lessonName, desk && readingType.wide.context, { color: tint.text }]}>{lesson.title}</Text>
              {nextLabel !== 'Back to the map' && <Pressable {...immediatePress} accessibilityRole="button"
                accessibilityLabel="Back to the map" onPress={onDone} style={({ pressed }) => [styles.map,
                  { backgroundColor: pressed ? p.selectBg : p.paper }]}>
                <Art xml={uiIcon('close')} width={21} color={p.ink} />
              </Pressable>}
            </View>
            <View style={split && styles.offPage} aria-hidden={split} accessibilityElementsHidden={split}
              importantForAccessibility={split ? 'no-hide-descendants' : 'auto'}>
              <Text onLayout={measure('heading')} accessibilityRole="header"
                style={[styles.heading, desk ? readingType.wide.heading : tight && styles.tightHeading, { color: p.ink }]}>
                Lesson complete
              </Text>
            </View>
          </View>

          <View style={[styles.middle, { gap: split ? 4 : middleGap }]}>
            {split && <Pressable {...immediatePress} accessibilityRole="button"
              accessibilityLabel={showProgress ? 'Show takeaway' : 'Show progress'} onPress={() => {
                setShowProgress(current => !current);
                reading.current?.scrollTo({ y: 0, animated: false });
              }} style={({ pressed }) => [styles.facet, { backgroundColor: pressed ? p.selectBg : p.paper }]}>
              <Text style={[styles.secondaryLabel, { color: p.ink }]}>
                {showProgress ? 'Show takeaway' : scoreAvailable ? `${earned}/${available} marks` : 'Show progress'}
              </Text>
            </Pressable>}
            <View aria-hidden={split}
              accessibilityElementsHidden={split} importantForAccessibility={split ? 'no-hide-descendants' : 'auto'}
              pointerEvents={split ? 'none' : 'auto'} style={split && styles.offPage}>
              <RecallCard lead={lead} evidence={evidence} tint={tint} tight={tight}
                onLayout={measure('idea')} testID={split ? undefined : 'lesson-recall'} />
            </View>
            {split && !showProgress && <RecallCard lead={lead} evidence={evidence}
              tint={tint} tight={tight} facet testID="lesson-recall" />}

            <View aria-hidden={split}
              accessibilityElementsHidden={split} importantForAccessibility={split ? 'no-hide-descendants' : 'auto'}
              pointerEvents={split ? 'none' : 'auto'} style={split && styles.offPage}>
              <View onLayout={measure('score')} style={[styles.scoreBlock, { gap: tight ? 3 : 6 }]}>
                <Text testID={split ? undefined : 'lesson-complete-marks'} style={[styles.marks, desk && readingType.wide.answer, { color: p.ink }]}>{marks}</Text>
                <View style={styles.scoreRow}>
                  <View style={styles.scoreWords}>
                    {scoreAvailable && <Text style={[styles.note, desk && readingType.wide.context, { color: p.muted }]}>{verdict.stamp}</Text>}
                    {verdict.selfMarked && <Text style={[styles.note, desk && readingType.wide.context, { color: p.muted }]}>Includes self-assessment.</Text>}
                  </View>
                  <CompletionSeal color={tint} kind={verdict.kind} reduced={reduced} returning={returning || split} />
                </View>
                {!!receipt && <Text testID={split ? undefined : 'lesson-complete-receipt'} style={[styles.note, desk && readingType.wide.context, { color: p.muted }]}>{receipt}</Text>}
              </View>
            </View>
            {split && showProgress && <View style={styles.splitScore}>
              <Text testID="lesson-complete-marks" accessibilityRole="header" style={[styles.marks, desk && readingType.wide.answer, { color: p.ink }]}>{marks}</Text>
              {scoreAvailable && <Text style={[styles.note, desk && readingType.wide.context, { color: p.muted }]}>{verdict.stamp}</Text>}
              {verdict.selfMarked && <Text style={[styles.note, desk && readingType.wide.context, { color: p.muted }]}>Includes self-assessment.</Text>}
              {!!receipt && <Text testID="lesson-complete-receipt" style={[styles.note, desk && readingType.wide.context, { color: p.muted }]}>{receipt}</Text>}
            </View>}
          </View>
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingLeft: safe.left + inset, paddingRight: safe.right + inset,
        paddingBottom: tight ? 10 : 16 }]}>
        <View style={[styles.footerColumn, desk && styles.wideColumn]}>
          <View style={styles.secondary}>
            <Secondary label="View results" onPress={onContinue} locked={lock} />
            <Secondary label={onSecondLook ? 'Try a similar question' : 'Play again'} visualLabel={onSecondLook ? 'Second look' : undefined}
              onPress={onSecondLook ?? onReplay} locked={lock} highlight={!!onSecondLook} />
          </View>
          <NextButton testID="lesson-complete-next" label={nextLabel} onPress={onNext} tone="level" color={color}
            disabled={lock} keepToneWhenDisabled />
        </View>
      </View>
    </View>
  );
}

function RecallCard({ lead, evidence, tint, tight, facet = false, onLayout, testID }: {
  lead: string; evidence: string; tint: LevelColor; tight: boolean;
  facet?: boolean; onLayout?: (e: LayoutChangeEvent) => void; testID?: string;
}) {
  const { palette: p } = useTheme();
  const desk = useDesktopAnswer();
  return <View testID={testID} onLayout={onLayout} style={[styles.idea, { backgroundColor: tint.soft,
    paddingVertical: facet ? 6 : tight ? 10 : 18, paddingHorizontal: facet ? 8 : tight ? 15 : 19 }]}>
    <Text accessibilityRole="header" style={[styles.ideaTitle, desk && readingType.wide.subsection, { color: p.ink }]}>{lead}</Text>
    <Text style={[styles.evidence, desk && readingType.wide.answer, { color: p.ink }]}>{evidence}</Text>
  </View>;
}

function Secondary({ label, visualLabel, onPress, locked, highlight }: {
  label: string; visualLabel?: string; onPress: () => void; locked: boolean; highlight?: boolean;
}) {
  const { palette: p } = useTheme();
  const desk = useDesktopAnswer();
  return <Pressable {...immediatePress} accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
    testID={highlight ? 'lesson-complete-second-look' : undefined}
    accessibilityHint={highlight ? 'One question. Ungraded.' : undefined} disabled={locked} accessibilityState={{ disabled: locked }}
    style={({ pressed }) => [styles.secondaryButton, { backgroundColor: pressed || highlight ? p.selectBg : p.paper }]}>
    <Text style={[styles.secondaryLabel, desk && readingType.wide.action, { color: highlight ? p.forceText : p.ink }]}>{visualLabel ?? label}</Text>
  </Pressable>;
}

/** A local settle of the earned seal; the score, card, and buttons are still. */
function CompletionSeal({ color, kind, reduced, returning }: {
  color: LevelColor; kind: ReturnType<typeof lessonVerdict>['kind']; reduced: boolean; returning: boolean;
}) {
  const settle = useSharedValue(reduced || returning ? 1 : 0);
  const started = useRef(false);
  useEffect(() => {
    if (returning || reduced || started.current) {
      settle.set(1);
      return;
    }
    started.current = true;
    settle.set(withTiming(1, { duration: 280, easing: Easing.out(Easing.cubic) }));
    const sound = setTimeout(() => {
      if (AppState.currentState == null || AppState.currentState === 'active') feedback.complete();
    }, 140);
    return () => {
      clearTimeout(sound);
      cancelAnimation(settle);
    };
  }, [reduced, returning, settle]);
  const motion = useAnimatedStyle(() => ({
    transform: [{ translateY: -10 * (1 - settle.get()) }, { rotate: `${-10 * (1 - settle.get())}deg` }],
  }));
  return <View style={styles.seal} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Puck state="done" color={color} size={72} />
    <Animated.View testID="lesson-complete-seal" style={[styles.stamp, motion]}>
      <Art xml={stamp(kind, color, reward, soonGrey)} width={37} />
    </Animated.View>
  </View>;
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  reading: { flexGrow: 1, alignItems: 'center' },
  column: { flexGrow: 1, width: '100%', maxWidth: 480 },
  wideColumn: { maxWidth: 560 },
  lessonRow: { minHeight: touch, flexDirection: 'row', alignItems: 'center', gap: 8 },
  lessonName: { flex: 1, fontFamily: font.bodySemi, fontSize: 17, lineHeight: 22 },
  map: { width: touch, minHeight: touch, justifyContent: 'center', alignItems: 'center', borderRadius: radius.m },
  heading: { fontFamily: font.display, fontSize: 34, lineHeight: 40, letterSpacing: -0.5 },
  tightHeading: { fontSize: 30, lineHeight: 35 },
  middle: { flexGrow: 1, justifyContent: 'center' },
  offPage: { position: 'absolute', top: 0, left: 0, right: 0, height: 0, opacity: 0, overflow: 'hidden' },
  idea: { gap: 6, borderRadius: 19 },
  ideaTitle: { fontFamily: font.displaySemi, fontSize: 26, lineHeight: 31, letterSpacing: -0.25 },
  evidence: { fontFamily: font.body, fontSize: 18, lineHeight: 25 },
  scoreBlock: { paddingHorizontal: 2 },
  splitScore: { paddingHorizontal: 4, gap: 2 },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  scoreWords: { flex: 1, minWidth: 0, gap: 3 },
  marks: { fontFamily: font.bodySemi, fontSize: 17, lineHeight: 23 },
  note: { fontFamily: font.body, fontSize: 16, lineHeight: 21 },
  seal: { height: 57, width: 77, flexShrink: 0 },
  stamp: { position: 'absolute', right: 0, top: 18 },
  footer: { alignItems: 'center', paddingTop: 4 },
  footerColumn: { width: '100%', maxWidth: 480, gap: 8 },
  secondary: { flexDirection: 'row', gap: 8 },
  secondaryButton: { flex: 1, minHeight: touch, alignItems: 'center', justifyContent: 'center', borderRadius: radius.m,
    paddingVertical: 4, paddingHorizontal: 6 },
  facet: { minHeight: touch, justifyContent: 'center', alignItems: 'center', borderRadius: radius.m, paddingHorizontal: 6 },
  secondaryLabel: { fontFamily: font.bodySemi, fontSize: 16, lineHeight: 21, textAlign: 'center' },
});
