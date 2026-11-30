// The map of one course (/learn?level=<id> opens it at that level), as approved in prototypes/v5-map.html: every puck
// in one line down the middle, on an imagined drum, pale traces bending behind. The lesson nearest the focus line is
// in focus: its drawing rises above its puck and the bar at the bottom starts it. The map scrolls freely; only when it
// has almost stopped near a puck does it glide it to the line, and any touch cancels that. It opens at the next
// lesson; back from a lesson just finished, it glides on to the next one.
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { Easing, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { uiIcon } from '@/art/uiIcons';
import { course } from '@/content/course';
import { CONTENT_MAX } from '@/lesson/Frame';
import { Dock, DOCK_H } from '@/map/Dock';
import { MomentumChip, MomentumSheet } from '@/map/Momentum';
import { PULL_AFTER, PULL_MS, focusAt, layTraces, mapLayout, nearest, pullEase, pullTarget, scrollFor } from '@/map/layout';
import { LessonRow, PlateRow, type Drum } from '@/map/rows';
import { dockButton, mapLessons } from '@/map/states';
import { Traces } from '@/map/Traces';
import { stampOf } from '@/session/progress';
import { useCourseState } from '@/session/useCourseState';
import { useTheme } from '@/theme/ThemeContext';
import { font, levelColors } from '@/theme/tokens';
import { Art } from '@/ui/Art';
import { feedback } from '@/ui/feedback';
import { useReducedMotionPref } from '@/ui/motion';

const COUNTS = course.levels.map((l) => l.lessons.length);

/** `onBack` returns to the list of courses. */
export function CourseMap({ onBack }: { onBack: () => void }) {
  const { palette: p } = useTheme();
  const insets = useSafeAreaInsets();
  const s = useCourseState();
  const [momentumOpen, setMomentumOpen] = useState(false);
  const [size, setSize] = useState({ width: 0, height: 0 });

  const { list, next, unlockBy } = mapLessons(course.levels, { finished: s.finished, started: s.started, gold: (id) => stampOf(id, s.lastRuns[id]) === 'independent' });
  const doneCount = list.filter((l) => s.finished.has(l.id)).length;

  return (
    <View style={{ flex: 1, backgroundColor: p.page, paddingTop: insets.top }}>
      {/* top bar: back to the courses, the streak, an honest count of finished lessons */}
      <View style={styles.column}>
        <View style={styles.topBar}>
          <Pressable accessibilityRole="button" accessibilityLabel="Back to all courses" onPress={onBack} hitSlop={8} style={({ pressed }) => [styles.courses, { opacity: pressed ? 0.6 : 1 }]}>
            <Art xml={uiIcon('back')} width={22} color={p.ink} />
            <Text style={[styles.coursesText, { color: p.ink }]}>Courses</Text>
          </Pressable>
          <View style={{ flex: 1 }} />
          <MomentumChip streak={s.streak} onPress={() => setMomentumOpen(true)} />
          <View style={[styles.count, { borderColor: p.chipLine, backgroundColor: p.page }]} accessibilityLabel={`${doneCount} of ${list.length} lessons done`}>
            <Text style={[styles.countText, { color: p.ink }]}>
              {doneCount}/{list.length}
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
        {s.loaded && size.height > 0 && <Roll width={size.width} height={size.height} list={list} next={next} unlockBy={unlockBy} finished={s.finished} />}
      </View>
      {momentumOpen && <MomentumSheet streak={s.streak} onClose={() => setMomentumOpen(false)} />}
    </View>
  );
}

type RollProps = { width: number; height: number; list: ReturnType<typeof mapLessons>['list']; next: string; unlockBy: string; finished: Set<string> };

/** The scrolling part, once the room it has and the learner's state are known: it can stand in place from its first frame. */
function Roll({ width, height, list, next, unlockBy, finished }: RollProps) {
  const reduced = useReducedMotionPref();
  const visible = height - DOCK_H;
  // laid out once for this size: the traces' animations keep their paths while the focus moves
  const { items, ys, traces, mapHeight } = useMemo(() => {
    const m = mapLayout(COUNTS, visible, DOCK_H);
    return { items: m.items, ys: m.items.flatMap((it) => (it.kind === 'lesson' ? [it.y] : [])), traces: layTraces(width, m.end + visible, m.bands), mapHeight: m.height };
  }, [width, visible]);

  /** The lesson the map opens at: the next one, or the last when everything is done. */
  const home = next ? list.findIndex((l) => l.id === next) : list.length - 1;
  const [start] = useState(() => scrollFor(ys[home], visible));
  const [focus, setFocus] = useState(home);
  /** The focused lesson once it has held the focus a moment: only then is its drawing built, so a fling stays light. */
  const [raised, setRaised] = useState(-1);
  const [away, setAway] = useState<0 | 1 | -1>(0); // the next lesson is off screen: above (-1) or below (1)
  /** Nothing shows until the map stands at its lesson, so it never draws at the top and then jumps. */
  const [shown, setShown] = useState(false);

  const scroll = useSharedValue(start);
  const view = useRef<ComponentRef<typeof Animated.ScrollView>>(null);
  const at = useRef(start);
  const idle = useRef<ReturnType<typeof setTimeout>>(undefined);
  const frame = useRef(0);
  /** The positions the last frames of a glide asked for (null: no glide). */
  const asked = useRef<number[] | null>(null);
  const finger = useRef(false); // a finger is on the map
  const dragging = useRef(false); // and it is moving the map (on a phone the touch is then handed to the scroll)

  useEffect(() => {
    const t = setTimeout(() => setRaised(focus), shown ? 90 : 0);
    return () => clearTimeout(t);
  }, [focus, shown]);

  const stopGlide = () => {
    cancelAnimationFrame(frame.current);
    asked.current = null;
  };

  const place = (y: number) => {
    at.current = y;
    view.current?.scrollTo({ y, animated: false });
  };

  const glide = (to: number) => {
    stopGlide();
    clearTimeout(idle.current);
    if (reduced) return place(to);
    const from = at.current;
    let t0 = 0;
    asked.current = [from];
    const step = (now: number) => {
      t0 = t0 || now;
      const k = Math.min(1, (now - t0) / PULL_MS);
      const y = from + (to - from) * pullEase(k);
      asked.current = [...(asked.current ?? []).slice(-3), y];
      view.current?.scrollTo({ y, animated: false });
      if (k < 1) frame.current = requestAnimationFrame(step);
      else setTimeout(() => (asked.current = null), 80);
    };
    frame.current = requestAnimationFrame(step);
  };

  const pullWhenStill = () => {
    clearTimeout(idle.current);
    idle.current = setTimeout(() => {
      if (finger.current || dragging.current || asked.current) return;
      const to = pullTarget(at.current, ys, visible);
      if (to !== null) glide(to);
    }, PULL_AFTER);
  };

  const sideOfNext = (y: number): 0 | 1 | -1 => {
    const i = list.findIndex((l) => l.id === next);
    if (i < 0) return 0;
    const onScreen = ys[i] - y;
    return onScreen < 0 ? -1 : onScreen > visible + 30 ? 1 : 0;
  };

  const onScrolled = (y: number) => {
    at.current = y;
    const i = nearest(ys, focusAt(y, visible));
    if (i !== focus) setFocus(i);
    const side = sideOfNext(y);
    if (side !== away) setAway(side);
    if (asked.current) {
      // A glide ends at any touch. In the browser a mouse wheel touches nothing, so there a scroll to somewhere the
      // glide did not ask for ends it too. (Not on a phone: its scroll events may arrive frames late.)
      if (Platform.OS !== 'web' || asked.current.some((a) => Math.abs(a - y) < 3)) return;
      stopGlide();
    }
    pullWhenStill();
  };

  const handler = useAnimatedScrollHandler({
    onScroll: (e) => {
      scroll.set(e.contentOffset.y);
      scheduleOnRN(onScrolled, e.contentOffset.y);
    },
  });

  // open at the next lesson
  useEffect(() => {
    const t = setTimeout(() => {
      place(start);
      setShown(true);
    }, 0);
    return () => {
      clearTimeout(t);
      clearTimeout(idle.current);
      cancelAnimationFrame(frame.current);
    };
  }, []);

  // back to the map: the web had hidden it and reset its scroll, so put it back where it was when it was left
  const left = useRef(start);
  useFocusEffect(
    useCallback(() => {
      const t = setTimeout(() => place(left.current), 0);
      return () => {
        left.current = at.current;
        clearTimeout(t);
        clearTimeout(idle.current);
        stopGlide();
      };
    }, []),
  );

  // a lesson was just finished: after a beat the map glides on to the next one
  const before = useRef(finished);
  useEffect(() => {
    const just = [...finished].some((id) => !before.current.has(id));
    before.current = finished;
    const i = list.findIndex((l) => l.id === next);
    if (!just || i < 0) return;
    const t = setTimeout(() => {
      feedback.unlock();
      glide(scrollFor(ys[i], visible));
    }, 700);
    return () => clearTimeout(t);
  }, [finished]);

  // opened from a level elsewhere: /learn?level=forces goes to that level's first lesson
  const { level: askLevel } = useLocalSearchParams<{ level?: string }>();
  useEffect(() => {
    if (!askLevel || !shown) return;
    const i = list.findIndex((l) => l.levelId === askLevel);
    router.setParams({ level: undefined });
    if (i >= 0) setTimeout(() => glide(scrollFor(ys[i], visible)), 40);
  }, [askLevel, shown]);

  const drum: Drum = { scroll, visible, flat: reduced };
  const lesson = list[focus] ?? list[0];
  const button = dockButton(lesson, unlockBy);

  return (
    <View style={[StyleSheet.absoluteFill, !shown && styles.hidden]}>
      <Traces traces={traces} width={width} height={height} drum={drum} start={start} />
      <Animated.ScrollView
        ref={view}
        onScroll={handler}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentOffset={{ x: 0, y: start }}
        contentContainerStyle={{ height: mapHeight }}
        onTouchStart={() => {
          finger.current = true;
          clearTimeout(idle.current);
          stopGlide();
        }}
        onTouchEnd={() => {
          finger.current = false;
          pullWhenStill();
        }}
        onTouchCancel={() => (finger.current = false)}
        onScrollBeginDrag={() => {
          dragging.current = true;
          clearTimeout(idle.current);
          stopGlide();
        }}
        onScrollEndDrag={() => {
          dragging.current = false;
          finger.current = false;
          pullWhenStill();
        }}
      >
        {items.map((it) => {
          const l = course.levels[it.level];
          if (it.kind === 'plate') return <PlateRow key={l.id} n={it.level + 1} levelId={l.id} title={l.title} y={it.y} drum={drum} />;
          const i = list.findIndex((x) => x.id === l.lessons[it.index].id);
          return <LessonRow key={list[i].id} lesson={list[i]} y={it.y} focused={focus === i} raised={focus === i && raised === i} drum={drum} onPick={() => glide(scrollFor(it.y, visible))} />;
        })}
      </Animated.ScrollView>
      <Dock
        title={lesson.title}
        label={button.label}
        locked={button.locked}
        color={levelColors[lesson.levelId]}
        onPress={() => router.push(`/lesson/${lesson.id}`)}
      />
      <BackButton side={away} bottom={DOCK_H + 12} onPress={() => glide(scrollFor(ys[home], visible))} />
    </View>
  );
}

/** Round button that scrolls back to the next lesson; points the way it will scroll. */
function BackButton({ side, bottom, onPress }: { side: 0 | 1 | -1; bottom: number; onPress: () => void }) {
  const { palette: p } = useTheme();
  const reduced = useReducedMotionPref();
  const shown = useSharedValue(0);
  /** The way it pointed when it last showed, so it keeps its arrow while fading out. */
  const [way, setWay] = useState<1 | -1>(-1);
  if (side !== 0 && side !== way) setWay(side);
  useEffect(() => {
    shown.set(side === 0 ? withTiming(0, { duration: 140 }) : reduced ? 1 : withTiming(1, { duration: 220, easing: Easing.out(Easing.cubic) }));
  }, [side, reduced, shown]);
  const style = useAnimatedStyle(() => ({ opacity: shown.get(), transform: [{ scale: 0.5 + 0.5 * shown.get() }] }));
  return (
    <Animated.View style={[styles.back, { bottom }, style]} pointerEvents={side === 0 ? 'none' : 'auto'}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back to your next lesson" onPress={onPress} style={[styles.backLip, { backgroundColor: p.lineStrong }]}>
        {({ pressed }) => (
          <View style={[styles.backFace, { backgroundColor: p.page, borderColor: p.line, transform: [{ translateY: pressed ? 3 : 0 }] }]}>
            <Svg width={22} height={22} viewBox="0 0 22 22">
              <Path d={way === -1 ? 'M5 14l6-6 6 6' : 'M5 8l6 6 6-6'} stroke={p.ink} strokeWidth={2.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
          </View>
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  hidden: { opacity: 0 },
  column: { width: '100%', maxWidth: CONTENT_MAX + 40, alignSelf: 'center', paddingHorizontal: 20 },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 10, paddingBottom: 12 },
  courses: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 44, paddingRight: 8 },
  coursesText: { fontFamily: font.displaySemi, fontSize: 16 },
  count: { alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderBottomWidth: 4, borderRadius: 999, paddingHorizontal: 12, minHeight: 44 },
  countText: { fontFamily: font.displaySemi, fontSize: 16 },
  back: { position: 'absolute', left: 16, width: 56, height: 60 },
  backLip: { width: 56, height: 60, borderRadius: 28, paddingBottom: 4 },
  backFace: { width: 56, height: 56, borderRadius: 28, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
