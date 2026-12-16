// The map of one course (/learn?level=<id> opens it at that level): every puck in one line down the middle, each under
// its lesson's drawing, on an imagined drum. The level in view is named on a plate that stays on top; the lesson nearest
// the focus line is in focus, and the card at the bottom starts it. The scroll is the system's own during a gesture,
// and it comes to rest on a lesson in one finish, so a drawing is always whole on
// screen. It opens at the next lesson; back from a lesson just finished, it glides on to the next one.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type RefObject } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { Easing, useAnimatedReaction, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { uiIcon } from '@/art/uiIcons';
import { course } from '@/content/course';
import { lessonStartHref } from '@/content/lesson-routes';
import { CONTENT_MAX } from '@/lesson/Frame';
import { Dock, DOCK_H, WASH_H, Wash } from '@/map/Dock';
import { DrumStepper } from '@/map/DrumStepper';
import { attachDrumSnap } from '@/map/drumSnap';
import { headerHeight, LevelHeader, useLevelPosition } from '@/map/LevelHeader';
import { mapLayout, mapMetrics, nearest, paintBand, scrollFor, seatOf, stops } from '@/map/layout';
import { DETENT_W, NEXT_CHIP_H, NEXT_CHIP_INSET, NEXT_CHIP_W, nextChipPlacement, stepperPlacement } from '@/map/nextChipLayout';
import { LessonRow } from '@/map/rows';
import { dockButton, mapLessons } from '@/map/states';
import { lessons } from '@/content/lessons';
import { continueInfo, stampOf, type Saved } from '@/session/progress';
import type { CourseState } from '@/session/useCourseState';
import { useTheme } from '@/theme/ThemeContext';
import { font, levelColors } from '@/theme/tokens';
import { Art } from '@/ui/Art';
import { feedback } from '@/ui/feedback';
import { mapEntryTarget } from './entryTarget';
import { useReducedMotionPref } from '@/ui/motion';

const COUNTS = course.levels.map((l) => l.lessons.length);
const FADE = 24;
// Compare the same offsets in Expo Go on iOS, without changing Android or the production control.
const iosTrial = __DEV__ && Platform.OS === 'ios' ? process.env.EXPO_PUBLIC_DRUM_DECELERATION : undefined;

/** `onBack` returns to the list of courses. */
export function CourseMap({ state: s, readOnFocus, onBack, guided = false }: {
  state: CourseState; readOnFocus: boolean; onBack: () => void; guided?: boolean;
}) {
  const { palette: p } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const wide = Platform.OS === 'web' && width >= 880;
  const [countHeight, setCountHeight] = useState(0);
  // Measuring one real single-line control catches browser text enlargement,
  // which can leave the native fontScale unchanged.
  const textScale = Math.max(fontScale, countHeight / (wide ? 24 : 22));
  const selected = useRef<string | undefined>(undefined);
  const [size, setSize] = useState({ width: 0, height: 0 });

  // A new viewport, cleared route or focus read must not invalidate 28 memoised stops.
  const { list, next, unlockBy } = useMemo(() => mapLessons(course.levels, {
    finished: s.finished, started: s.started, gold: (id) => stampOf(id, s.lastRuns[id]) === 'independent',
  }), [s.finished, s.started, s.lastRuns]);
  const ready = list.filter(l => l.ready);
  const doneCount = ready.filter(l => s.finished.has(l.id)).length;

  return (
    <View style={{ flex: 1, backgroundColor: p.page, paddingTop: guided ? 0 : insets.top }}>
      {/* top bar: back to Learn and an honest count of finished lessons */}
      <View style={styles.column}>
        <View style={styles.topBar}>
          <Pressable accessibilityRole="button" accessibilityLabel="Back to all courses" onPress={onBack} hitSlop={8} style={({ pressed }) => [styles.courses, { opacity: pressed ? 0.6 : 1 }]}>
            <Art xml={uiIcon('back')} width={22} color={p.ink} />
            <Text style={[styles.coursesText, wide && styles.coursesWide, { color: p.ink }]} maxFontSizeMultiplier={1.5}>Courses</Text>
          </Pressable>
          <View style={styles.count} accessible accessibilityLabel={`${doneCount} of ${ready.length} lessons done`}>
            <Text style={[styles.countText, wide && styles.countWide, { color: p.muted }]} maxFontSizeMultiplier={1.5}
              onLayout={e => setCountHeight(e.nativeEvent.layout.height)}>
              {doneCount} of {ready.length} done
            </Text>
          </View>
        </View>
      </View>

      <View
        style={{ flex: 1, overflow: 'hidden' }}
        onLayout={(e) => {
          const { width, height } = e.nativeEvent.layout;
          // hidden (the web hides the map while a lesson is open): keep the last real size
          if (width > 0 && height > 0) setSize((old) => (old.width === width && old.height === height ? old : { width, height }));
        }}
      >
        {s.loaded && size.height > 0 && <Roll key={`${size.width}x${size.height}:${textScale}`}
          width={size.width} height={size.height} fontScale={textScale} wide={wide} selected={selected}
          list={list} next={next} unlockBy={unlockBy} finished={s.finished} saved={s.saved} readOnFocus={readOnFocus} guided={guided} />}
      </View>
    </View>
  );
}

type RollProps = {
  width: number; height: number; fontScale: number; wide: boolean; selected: RefObject<string | undefined>; readOnFocus: boolean; guided: boolean;
  list: ReturnType<typeof mapLessons>['list']; next: string; unlockBy: string; finished: Set<string>; saved: Record<string, Saved>;
};

/** The plate, the scrolling part and the card, once the room and the learner's state are known: it can stand in place from its first frame. */
function Roll({ width, height, fontScale, wide, selected, list, next, unlockBy, finished, saved, readOnFocus, guided }: RollProps) {
  const reduced = useReducedMotionPref();
  const header = headerHeight(width, fontScale, wide);
  const mapHeight = height - header;
  const tight = mapHeight < 360 && fontScale > 1.15;
  const dockRise = width <= 450 ? Math.round(Math.min(48, Math.max(0, (mapHeight - 590) * 0.33))) : 0;
  const dockH = DOCK_H + dockRise;
  const visible = mapHeight - dockH;
  const metrics = useMemo(() => mapMetrics(width, visible, fontScale, wide), [width, visible, fontScale, wide]);
  const line = metrics.line;
  const band = paintBand(metrics, visible);
  const { items, ys, contentHeight } = useMemo(() => {
    const m = mapLayout(COUNTS, metrics, visible, dockH);
    return { items: m.items, ys: m.items.map((it) => it.y), contentHeight: m.height };
  }, [metrics, visible, dockH]);

  const { level: askLevel } = useLocalSearchParams<{ level?: string }>();
  // Rebuild offsets for the current text size and viewport, never reuse the old pixel offset.
  const [restoreId] = useState(() => selected.current);
  const { home, entry, requested } = mapEntryTarget(list, next, askLevel, restoreId);
  // Seed the card and the physical drum from the same route before making either actionable.
  const [start] = useState(() => scrollFor(ys[entry], line));
  const [focus, setFocus] = useState(entry);
  const [settling, setSettling] = useState(false);
  const [away, setAway] = useState<0 | 1 | -1>(0); // the next lesson is off screen: above (-1) or below (1)
  // On web we can place the measured ScrollView before its first paint. Native
  // needs the initial contentOffset to be committed before exposing a distant row.
  const web = Platform.OS === 'web';
  const [shown, setShown] = useState(web || start === 0);

  const scroll = useSharedValue(start);
  const inGesture = useSharedValue(false);
  const view = useRef<ComponentRef<typeof Animated.ScrollView>>(null);
  const anchors = useMemo(() => stops(ys, line), [ys, line]);
  const webMotion = useRef<ReturnType<typeof attachDrumSnap>>(null);
  const nativeTarget = useRef<number | null>(null);
  const interacted = useRef(false);
  const queuedGlide = useRef<ReturnType<typeof setTimeout>>(undefined);
  const cancelQueuedGlide = useCallback(() => {
    clearTimeout(queuedGlide.current);
    queuedGlide.current = undefined;
  }, []);
  const takeControl = useCallback(() => {
    // Progress may still be loading when the first touch arrives; cancel a later unlock glide too.
    interacted.current = true;
    nativeTarget.current = null;
    cancelQueuedGlide();
  }, [cancelQueuedGlide]);

  const align = useCallback((top: number) => {
    scroll.set(top);
    setFocus(nearest(anchors, top));
  }, [anchors, scroll]);

  useLayoutEffect(() => {
    if (!web) return;
    const node = view.current?.getScrollableNode?.() as HTMLElement | undefined;
    if (!node?.addEventListener) return;
    const motion = attachDrumSnap(node, anchors, takeControl, align);
    webMotion.current = motion;
    motion.place(start);
    return () => { motion.dispose(); webMotion.current = null; };
  }, [web, anchors, takeControl, align, start]);

  useEffect(() => {
    webMotion.current?.setReduced(reduced);
  }, [anchors, reduced]);

  useLayoutEffect(() => {
    if (!settling) webMotion.current?.syncFocus();
  }, [focus, settling]);

  const place = (y: number) => {
    if (webMotion.current) {
      webMotion.current.place(y);
      // A returning web view can already be at this offset and not emit scroll.
      // Restore the visual focus with the known anchor, not with a later event.
      align(y);
    } else {
      nativeTarget.current = y;
      view.current?.scrollTo({ y, animated: false });
    }
  };
  const glide = (to: number) => {
    cancelQueuedGlide();
    if (webMotion.current) webMotion.current.move(to);
    else {
      nativeTarget.current = to;
      // Prime a distant reduced-motion destination without spoofing a native
      // scroll event: the Start guard still checks the physical offset.
      if (reduced) setFocus(nearest(anchors, to));
      view.current?.scrollTo({ y: to, animated: !reduced });
    }
  };
  const glideLater = (to: number, after: number, onStart?: () => void) => {
    cancelQueuedGlide();
    queuedGlide.current = setTimeout(() => { onStart?.(); glide(to); }, after);
  };

  // React only hears about focus, edge and settling changes, not each frame of the scroll.
  const handler = useAnimatedScrollHandler({
    onScroll: (e) => {
      scroll.set(e.contentOffset.y);
    },
    onBeginDrag: () => {
      if (!web) {
        inGesture.set(true);
        scheduleOnRN(takeControl);
      }
    },
    onEndDrag: () => { if (!web) inGesture.set(false); },
    onMomentumBegin: () => { if (!web) inGesture.set(true); },
    onMomentumEnd: (e) => {
      if (!web) {
        scroll.set(e.contentOffset.y);
        inGesture.set(false);
      }
    },
  });
  const nextAt = list.findIndex((l) => l.id === next);
  const nextY = nextAt < 0 ? null : ys[nextAt];
  const see = useCallback((i: number, side: 0 | 1 | -1, moving: boolean) => {
    setFocus(i);
    setAway(side);
    setSettling(moving);
  }, []);
  useAnimatedReaction(
    () => {
      const y = scroll.get();
      const onScreen = nextY === null ? null : nextY - y;
      const side = onScreen === null ? 0 : onScreen < 0 ? -1 : onScreen > visible + 30 ? 1 : 0;
      const i = nearest(anchors, y);
      return { i, side, moving: inGesture.get() || Math.abs(anchors[i] - y) > 1 };
    },
    (now, before) => {
      if (now.i === before?.i && now.side === before.side && now.moving === before.moving) return;
      scheduleOnRN(see, now.i, now.side as 0 | 1 | -1, now.moving);
    },
  );

  // The web hides and resets this ScrollView behind the lesson. Restore the chosen disk, not a half-turned offset.
  const left = useRef(start);
  const exitAnchor = useRef<number | null>(null);
  const firstVisit = useRef(true);
  useFocusEffect(
    useCallback(() => {
      interacted.current = false;
      inGesture.set(false);
      // A returning web view can still be display:none. Only restore after
      // it is visible again; never undo input that won the race with a timer.
      const needsPlacement = !firstVisit.current || (!web && start !== 0);
      firstVisit.current = false;
      const t = needsPlacement ? setTimeout(() => {
        if (!interacted.current) place(left.current);
        setShown(true);
      }, 0) : undefined;
      return () => {
        left.current = exitAnchor.current ?? anchors[nearest(anchors, scroll.get())];
        exitAnchor.current = null;
        clearTimeout(t);
        cancelQueuedGlide();
        webMotion.current?.pause();
      };
    }, []),
  );

  // a lesson was just finished: after a beat the map glides on to the next one
  const before = useRef(finished);
  useEffect(() => {
    const just = [...finished].some((id) => !before.current.has(id));
    before.current = finished;
    const i = list.findIndex((l) => l.id === next);
    if (!just || i < 0 || askLevel || interacted.current) return;
    glideLater(anchors[i], 700, feedback.unlock);
  }, [finished]);

  // A second section link can also arrive on a mounted tab. Position it before paint,
  // and update the return anchor before the focus effect can restore its former value.
  useLayoutEffect(() => {
    if (!askLevel || !shown || !readOnFocus) return;
    if (requested >= 0 && !(askLevel === 'next' && interacted.current)) {
      cancelQueuedGlide();
      left.current = anchors[requested];
      exitAnchor.current = null;
      place(left.current);
      setFocus(requested);
    }
    router.setParams({ level: undefined, completed: undefined });
  }, [askLevel, requested, shown, readOnFocus]);

  // rows are memoised: the one thing they call back with must stay the same
  const pick = useRef((_: number) => {});
  useEffect(() => {
    pick.current = (i: number) => {
      takeControl();
      glide(scrollFor(ys[i], line));
    };
  });
  const onPick = useCallback((i: number) => pick.current(i), []);

  const lesson = list[focus] ?? list[0];
  useFocusEffect(useCallback(() => { selected.current = lesson.id; }, [selected, lesson.id]));
  const button = dockButton(lesson, unlockBy);
  const level = items[focus]?.level ?? 0;
  const position = useLevelPosition(level);
  const stepper = stepperPlacement(width, header + line, CONTENT_MAX);
  // Do not show two arrows that would land on the same lesson.
  const jump = stepper && Math.abs(nextAt - focus) === 1 ? 0 : away;
  // A tap on Start can beat the first scroll event from a step. Require both
  // the intended stop and the physical offset, not just the previous label.
  const seated = () => {
    if (exitAnchor.current !== null || settling) return false;
    const target = anchors[focus];
    if (webMotion.current) return webMotion.current.isAt(target);
    return (nativeTarget.current === null || nativeTarget.current === target)
      && !inGesture.get() && Math.abs(scroll.get() - target) <= 1;
  };

  return (
    <View style={[StyleSheet.absoluteFill, !shown && styles.hidden]}>
      <LevelHeader level={level} position={position} height={header} wide={wide} />
      <View style={{ height: mapHeight }}>
        <View pointerEvents="none" style={[styles.wash, { height: WASH_H + dockRise }]}>
          <Wash position={position} name="back" full={(WASH_H - DOCK_H - 2) / (WASH_H + dockRise)} />
        </View>
        <Animated.ScrollView
          ref={view}
          testID="learn-drum-scroll"
          onScroll={handler}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}
          contentOffset={{ x: 0, y: start }}
          contentContainerStyle={{ height: contentHeight }}
          snapToOffsets={web ? undefined : anchors}
          decelerationRate={iosTrial === '0.994' ? 0.994 : iosTrial === 'fast' ? 'fast' : undefined}
          onTouchStart={web ? undefined : takeControl}
        >
          {items.map((it, i) => {
            const drawn = i >= focus - band.above && i <= focus + band.below;
            const l = list[i];
            const chapters = lessons[l.id]?.chapters.length ?? 3;
            const done = l.state === 'done' || l.state === 'gold' ? chapters : drawn && l.started ? continueInfo(lessons[l.id], saved[l.id]).chapter - 1 : 0;
            return (
              <LessonRow
                key={l.id}
                lesson={l}
                index={i}
                y={it.y}
                focused={focus === i}
                tourTarget={guided && focus === i}
                drawn={drawn}
                metrics={metrics}
                scroll={scroll}
                flat={reduced}
                chaptersDone={done}
                chapters={chapters}
                onPick={onPick}
              />
            );
          })}
        </Animated.ScrollView>
        {width >= 312 && <Detent line={line} row={metrics.row} top={anchors[focus]} scroll={scroll}
          flat={reduced} levelId={lesson.levelId} />}
        {/* what scrolls up leaves under the plate softly, not at a hard edge */}
        <TopFade />
      </View>
      {shown && readOnFocus && <Dock
        height={dockH}
        wide={wide}
        bottomPadding={(tight ? 8 : 16) + dockRise}
        label={button.label}
        locked={button.locked}
        settling={settling}
        color={levelColors[lesson.levelId]}
        position={position}
        onPress={() => {
          if (button.locked || !seated()) return;
          takeControl();
          exitAnchor.current = anchors[focus];
          router.push(lessonStartHref(lesson.id, 'learn'));
        }}
      />}
      <BackButton side={jump} placement={nextChipPlacement(width <= CONTENT_MAX, header + line, dockH + 10)}
        onPress={() => { takeControl(); glide(scrollFor(ys[home], line)); }} />
      {shown && readOnFocus && stepper && <DrumStepper
        placement={stepper}
        previous={list[focus - 1]?.title}
        next={list[focus + 1]?.title}
        onStep={direction => {
          if (!seated()) return;
          feedback.pick();
          takeControl();
          glide(anchors[focus + direction]);
        }}
      />}
    </View>
  );
}

// These are fixed to the drum, not to the moving labels. Only the two short
// stops close in, driven by the existing scroll value (no timer or extra fling).
function Detent({ line, row, top, scroll, flat, levelId }: {
  line: number; row: number; top: number; scroll: SharedValue<number>; flat: boolean; levelId: string;
}) {
  const { level } = useTheme();
  const mark = [styles.stop, { backgroundColor: level(levelColors[levelId]).text }];
  const style = useAnimatedStyle(() => {
    const seat = flat ? 1 : seatOf(top - scroll.get(), row);
    return { opacity: seat, transform: [{ scaleX: 1 + (1 - seat) * 0.08 }] };
  });
  return (
    <Animated.View testID="learn-drum-detent" style={[styles.detent, { top: line - 2 }, style]}
      pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={mark} /><View style={mark} />
    </Animated.View>
  );
}

function TopFade() {
  const { palette: p } = useTheme();
  return (
    <Svg pointerEvents="none" aria-hidden style={styles.fade} width="100%" height={FADE}>
      <Defs>
        <LinearGradient id="map-top" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={p.page} stopOpacity={1} />
          <Stop offset="1" stopColor={p.page} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height={FADE} fill="url(#map-top)" />
    </Svg>
  );
}

/** Round button that scrolls back to the next lesson; points the way it will scroll. */
function BackButton({ side, placement, onPress }: {
  side: 0 | 1 | -1; placement: ReturnType<typeof nextChipPlacement>; onPress: () => void;
}) {
  const { palette: p } = useTheme();
  const reduced = useReducedMotionPref();
  const shown = useSharedValue(0);
  const visible = side !== 0;
  /** The way it pointed when it last showed, so it keeps its arrow while fading out. */
  const [way, setWay] = useState<1 | -1>(-1);
  if (side !== 0 && side !== way) setWay(side);
  useEffect(() => {
    const to = visible ? 1 : 0;
    shown.set(reduced ? to : withTiming(to, { duration: visible ? 220 : 140, easing: Easing.out(Easing.cubic) }));
  }, [visible, reduced, shown]);
  const style = useAnimatedStyle(() => ({ opacity: shown.get(), transform: [{ scale: 0.5 + 0.5 * shown.get() }] }));
  const lip = [styles.backLip, { backgroundColor: p.lineStrong }];
  const face = (pressed: boolean) => (
    <View style={[styles.backFace, { backgroundColor: p.page, borderColor: p.line, transform: [{ translateY: pressed ? 3 : 0 }] }]}>
      <Svg width={22} height={22} viewBox="0 0 22 22">
        <Path d={way === -1 ? 'M5 11l6-6 6 6M5 18l6-6 6 6' : 'M5 4l6 6 6-6M5 11l6 6 6-6'} stroke={p.ink} strokeWidth={2.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </View>
  );
  return (
    <Animated.View style={[styles.back, placement, style]} pointerEvents={visible ? 'auto' : 'none'}>
      {visible ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Back to your next lesson" onPress={onPress} style={lip}>
          {({ pressed }) => face(pressed)}
        </Pressable>
      ) : (
        // The drawing can fade out; the invisible action cannot be tabbed to or announced.
        <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={lip}>{face(false)}</View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  hidden: { opacity: 0 },
  detent: { position: 'absolute', alignSelf: 'center', width: DETENT_W, flexDirection: 'row', justifyContent: 'space-between' },
  stop: { width: 11, height: 4, borderRadius: 2 },
  fade: { position: 'absolute', left: 0, top: 0 },
  wash: { position: 'absolute', left: 0, right: 0, bottom: 0, height: WASH_H },
  column: { width: '100%', maxWidth: CONTENT_MAX + 40, alignSelf: 'center', paddingHorizontal: 20 },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingTop: 6, paddingBottom: 8 },
  courses: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 44, paddingRight: 8 },
  coursesText: { fontFamily: font.displaySemi, fontSize: 17, lineHeight: 22 },
  coursesWide: { fontSize: 20, lineHeight: 25 },
  count: { alignItems: 'flex-end', justifyContent: 'center', minHeight: 44 },
  countText: { fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 22, fontVariant: ['tabular-nums'] },
  countWide: { fontSize: 19, lineHeight: 24 },
  back: { position: 'absolute', left: NEXT_CHIP_INSET, width: NEXT_CHIP_W, height: NEXT_CHIP_H },
  backLip: { width: NEXT_CHIP_W, height: NEXT_CHIP_H, borderRadius: NEXT_CHIP_W / 2, paddingBottom: 4 },
  backFace: { width: NEXT_CHIP_W, height: NEXT_CHIP_H - 4, borderRadius: NEXT_CHIP_W / 2, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
