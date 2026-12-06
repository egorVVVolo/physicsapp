// The first face of Learn looks like the map it opens. The next stop is real; the other units are only a preview.
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { lessonArt } from '@/art/lessons';
import { puckArt } from '@/art/puck';
import { uiIcon } from '@/art/uiIcons';
import { courses, type CourseArt, type CourseEntry } from '@/content/courses';
import { CONTENT_MAX } from '@/lesson/Frame';
import { lessons } from '@/content/lessons';
import { continueInfo } from '@/session/progress';
import { useCourseState } from '@/session/useCourseState';
import { useTheme } from '@/theme/ThemeContext';
import { font, levelColors, puckTones } from '@/theme/tokens';
import { Art } from '@/ui/Art';
import { MainButton } from '@/ui/parts';
import { coursePreview } from './coursePreview';

export function CoursePicker({ onOpen }: { onOpen: (id: string) => void }) {
  const { palette: p } = useTheme();
  const insets = useSafeAreaInsets();
  const s = useCourseState();
  const preview = s.loaded ? coursePreview(s.finished) : undefined;
  const nextId = preview?.next?.id;
  const chaptersDone = nextId && s.started.has(nextId) ? Math.max(0, continueInfo(lessons[nextId], s.saved[nextId]).chapter - 1) : 0;

  return (
    <ScrollView style={{ backgroundColor: p.page }} contentContainerStyle={[styles.content, { paddingTop: insets.top + 16 }]}>
      <View style={styles.column}>
        <View style={styles.header}>
          <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>Courses</Text>
          <Text style={[styles.sub, { color: p.muted }]}>Edexcel International A Level Physics</Text>
        </View>
        {preview && <>
          {courses.filter(c => c.ready).map(c => (
            <CourseSpread key={c.id} course={c} preview={preview} chaptersDone={chaptersDone} onOpen={() => onOpen(c.id)} />
          ))}
          <View style={styles.upcoming}>
            <Text accessibilityRole="header" style={[styles.groupTitle, { color: p.ink }]}>Coming later</Text>
            {courses.filter(c => !c.ready).map(c => <UpcomingUnit key={c.id} course={c} />)}
          </View>
        </>}
      </View>
    </ScrollView>
  );
}

function CourseSpread({ course, preview, chaptersDone, onOpen }: {
  course: CourseEntry; preview: ReturnType<typeof coursePreview>; chaptersDone: number; onOpen: () => void;
}) {
  const { palette: p, dark, level } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const compact = width < 360 || fontScale > 1.25;
  const next = preview.next;
  const levelId = next?.levelId ?? 'motion';
  const color = level(levelColors[levelId]);
  const art = next && lessonArt(next.id, dark);
  const look = next ? 'next' : 'done';
  const open = <MainButton label="Open course map" onPress={onOpen} tone="level" color={color} />;

  return (
    <View style={styles.spread}>
      <View style={[styles.cover, { backgroundColor: color.soft }]}>
        <View style={[styles.coverWords, compact && styles.compactCoverWords]}>
          <Text style={[styles.unit, { color: color.text }]}>{course.unit}</Text>
          <Text accessibilityRole="header" style={[styles.courseTitle, compact && styles.compactCourseTitle, { color: p.ink }]}>{course.title}</Text>
        </View>
        {/* The raised lesson puck is the same one the live map uses. The rail is decoration, not a second map control. */}
        <View style={[styles.stage, compact && styles.compactStage]} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none">
          <CourseRail color={color.text} />
          <View style={styles.exhibit}>
            {art && <View style={[styles.drawing, compact && styles.compactDrawing]}>
              <Art xml={art.xml} width={Math.min(compact ? 126 : 156, Math.round((compact ? 59 : 69) * art.width / art.height))} />
            </View>}
            <Art xml={puckArt(look, puckTones(levelId, dark, look), { total: next ? lessons[next.id].chapters.length : 1, done: next ? chaptersDone : 1 })} width={compact ? 99 : 114} />
          </View>
        </View>
      </View>
      {/* On a small or enlarged screen the next title can take several lines; it must not push the action away. */}
      {compact && open}
      <View style={styles.handoff}>
        {next ? <>
          <View style={styles.context}>
            <Text style={[styles.next, { color: color.text }]}>Next in {next.level}</Text>
            {preview.done > 0 && <Text style={[styles.count, { color: p.muted }]}>{preview.done} of {preview.total} lessons finished</Text>}
          </View>
          <Text style={[styles.lesson, { color: p.ink }]}>{next.title}</Text>
        </> : <>
          <Text style={[styles.next, { color: color.text }]}>Course complete</Text>
          <Text style={[styles.lesson, { color: p.ink }]}>All {preview.total} lessons finished</Text>
        </>}
      </View>
      {!compact && open}
    </View>
  );
}

/** A shallow cross-section of the drum; the actual current puck is placed above the rail. */
function CourseRail({ color }: { color: string }) {
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 366 140" preserveAspectRatio="none">
      <Path d="M-24 125C76 125 110 81 183 81C256 81 290 125 390 125" fill="none" stroke={color} strokeWidth={1.4} strokeOpacity={0.29} />
      <Path d="M-24 137C76 137 110 93 183 93C256 93 290 137 390 137" fill="none" stroke={color} strokeWidth={1} strokeOpacity={0.17} />
      <Path d="M-24 125C76 125 110 81 183 81C256 81 290 125 390 125L390 150H-24Z" fill={color} opacity={0.046} />
    </Svg>
  );
}

function UpcomingUnit({ course }: { course: CourseEntry }) {
  const { palette: p } = useTheme();
  return (
    <View style={[styles.soon, { borderTopColor: p.line }]}>
      <View style={[styles.soonArt, { backgroundColor: p.paper }]} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <UnitMark kind={course.art} color={p.muted} />
      </View>
      <View style={styles.soonWords}>
        <Text style={[styles.unit, { color: p.muted }]}>{course.unit}</Text>
        <Text style={[styles.soonTitle, { color: p.ink }]}>{course.title}</Text>
      </View>
      <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Art xml={uiIcon('lock')} width={16} color={p.muted} />
      </View>
    </View>
  );
}

function UnitMark({ kind, color }: { kind: CourseArt; color: string }) {
  const ink = { stroke: color, strokeWidth: 1.8, fill: 'none', strokeLinecap: 'round' as const };
  return (
    <Svg width={34} height={34} viewBox="0 0 36 36">
      {kind === 'waves' && <>
        <Path d="M4 13Q8 5 12 13T20 13T28 13L32 10" {...ink} />
        <Path d="M4 23Q8 15 12 23T20 23T28 23L32 20" {...ink} />
      </>}
      {kind === 'fields' && <>
        <Circle cx={18} cy={18} r={2.8} fill={color} />
        <Circle cx={18} cy={18} r={7} {...ink} strokeDasharray="1 4.5" />
        <Circle cx={18} cy={18} r={12} {...ink} strokeDasharray="1 5.2" />
      </>}
      {kind === 'mechanics' && <Path d="M5 26H31M9 26L26 11" {...ink} />}
    </Svg>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 26 },
  column: { width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center', gap: 20 },
  header: { gap: 2 },
  title: { fontFamily: font.display, fontSize: 30, lineHeight: 36 },
  sub: { fontFamily: font.body, fontSize: 15, lineHeight: 20 },
  spread: { gap: 12 },
  cover: { borderRadius: 24, overflow: 'hidden' },
  coverWords: { paddingHorizontal: 19, paddingTop: 16, gap: 3 },
  compactCoverWords: { paddingHorizontal: 15 },
  compactCourseTitle: { fontSize: 28, lineHeight: 33 },
  unit: { fontFamily: font.bodySemi, fontSize: 13, lineHeight: 18 },
  courseTitle: { fontFamily: font.display, fontSize: 34, lineHeight: 37, letterSpacing: -0.5 },
  stage: { height: 128, overflow: 'hidden', justifyContent: 'flex-end', alignItems: 'center' },
  compactStage: { height: 110 },
  exhibit: { alignItems: 'center', paddingBottom: 0 },
  drawing: { height: 68, alignItems: 'center', justifyContent: 'flex-end', marginBottom: -26, zIndex: 1 },
  compactDrawing: { height: 57, marginBottom: -23 },
  handoff: { paddingHorizontal: 3, gap: 2 },
  context: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12, rowGap: 2 },
  next: { fontFamily: font.bodySemi, fontSize: 14, lineHeight: 19 },
  count: { fontFamily: font.body, fontSize: 14, lineHeight: 19 },
  lesson: { fontFamily: font.displaySemi, fontSize: 23, lineHeight: 27 },
  upcoming: { gap: 1 },
  groupTitle: { fontFamily: font.displaySemi, fontSize: 18, lineHeight: 24, paddingLeft: 2, marginBottom: 5 },
  soon: { flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: 64, borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: 8, paddingRight: 4 },
  soonArt: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  soonWords: { flex: 1, minWidth: 0, gap: 1 },
  soonTitle: { fontFamily: font.bodySemi, fontSize: 16, lineHeight: 21 },
});
