// The WPH11 spread is a single map target. Planned entries remain available
// only via the older /upcoming-units route, never in the learner's totals.
import { useState, type ComponentRef, type Ref } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { courseCradle, CRADLE_H, CRADLE_W } from '@/art/courseCradle';
import { uiIcon } from '@/art/uiIcons';
import { courses, MECHANICS_ID, type CourseArt, type CourseEntry } from '@/content/courses';
import { TourBracket } from '@/home/TourSpotlight';
import { CONTENT_MAX } from '@/lesson/Frame';
import type { CourseState } from '@/session/useCourseState';
import { useTheme } from '@/theme/ThemeContext';
import { font, levelColors, LIP, radius, touch } from '@/theme/tokens';
import { Art } from '@/ui/Art';
import { courseTopics } from './courseTopics';

const mechanics = courses.find(c => c.id === MECHANICS_ID && c.ready);
const programme = 'Pearson Edexcel International A Level';
const unit = 'Unit 1 (WPH11)';

export function CoursePicker({ state, onOpen, onTopics, topicsRef, guided = false }: {
  state: CourseState; onOpen: () => void; onTopics: () => void; topicsRef?: Ref<ComponentRef<typeof Pressable>>; guided?: boolean;
}) {
  const { palette: p, level } = useTheme();
  const insets = useSafeAreaInsets();
  const { height, width, fontScale } = useWindowDimensions();
  const wide = Platform.OS === 'web' && width >= 880;
  const tourCompact = guided && width < 365 && height < 660;
  const short = (height - insets.top - insets.bottom) / Math.max(fontScale, 1) < 660;
  // Web text-only zoom need not change fontScale or the viewport. The stable
  // Learn heading lets the drawing yield width without resizing the measured text.
  const [largeText, setLargeText] = useState(false);
  const tight = wide && (largeText || height < 560);
  const condensedCopy = tourCompact || !wide && short && (largeText || fontScale >= 1.24);
  const actionWidth = wide && (largeText ? styles.largeAction : styles.wideAction);
  const { loaded, finished, started } = state;
  const { summary, compactSummary } = courseTopics(finished, started);
  const [actionHeight, setActionHeight] = useState(54 + LIP);

  return (
    <ScrollView bounces={false} alwaysBounceVertical={false} style={{ backgroundColor: p.page }}
      contentContainerStyle={[styles.content, { paddingTop: (guided ? 0 : insets.top) + 12 }]}>
      <View style={[styles.column, wide && styles.wideColumn, tight && styles.tightColumn]}>
        {!tourCompact && <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}
          onLayout={e => setLargeText(e.nativeEvent.layout.height > 46)}>Learn</Text>}
        {loaded && mechanics && <>
          <View style={[styles.spread, wide && styles.wideSpread, tight && styles.tightSpread]}>
            <View style={[styles.cover, wide && styles.wideCover]}>
              <CourseCradle wide={wide} />
              <View pointerEvents="none" style={[styles.words, short && styles.shortWords, wide && styles.wideWords, actionWidth, tight && styles.tightWords, { marginBottom: actionHeight }]}>
                <Text accessibilityRole="header" aria-level={tourCompact ? 1 : 2} style={[styles.courseTitle, short && styles.shortTitle, wide && styles.wideTitle, { color: p.ink }]}>
                  {mechanics.title}
                </Text>
                <View>
                  {!tourCompact && <Text style={[styles.programme, wide && styles.wideType, { color: p.muted }]}>Edexcel International A Level</Text>}
                  <Text style={[styles.programme, wide && styles.wideType, { color: p.muted }]}>Unit 1 · WPH11</Text>
                </View>
                <Text style={[styles.summary, wide && styles.wideType, { color: level(levelColors.motion).text }]}>{condensedCopy ? compactSummary : summary}</Text>
              </View>
              {/* One hit area, one tab stop, one button. Keep the heading, programme and
                  actual count outside the button's label so they can be read separately. */}
              <Pressable accessibilityRole="button" accessibilityLabel="Open course map"
                accessibilityHint={`${mechanics.title}. ${programme}, ${unit}. ${summary}.`}
                onPress={onOpen} style={styles.map}>
                {({ pressed }) => (
                  <View style={[styles.lip, actionWidth, { backgroundColor: p.primaryLip }]} onLayout={e => setActionHeight(e.nativeEvent.layout.height)}>
                    <View style={[styles.face, { backgroundColor: p.primary, transform: [{ translateY: pressed ? LIP : 0 }] }]}>
                      <Text style={[styles.action, wide && styles.wideButton, { color: p.onPrimary }]} maxFontSizeMultiplier={1.3}>Open course map</Text>
                      {guided && <TourBracket target="course-map" inset={-5} />}
                    </View>
                  </View>
                )}
              </Pressable>
            </View>
            {!guided && <Pressable ref={topicsRef} accessibilityRole="button" accessibilityLabel="Find a topic" onPress={onTopics}
              style={({ pressed }) => [styles.link, actionWidth, { opacity: pressed ? 0.58 : 1 }]}>
              <Text style={[styles.linkText, wide && styles.wideType, { color: p.ink }]}>Find a topic</Text>
              <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                <Art xml={uiIcon('forward')} color={p.ink} width={17} />
              </View>
            </Pressable>}
          </View>
        </>}
      </View>
    </ScrollView>
  );
}

// Only the illustration gives up space on a short screen. It is part of the
// course button and never competes for focus or starts its own event loop.
function CourseCradle({ wide }: { wide: boolean }) {
  const { dark } = useTheme();
  const [room, setRoom] = useState({ width: 0, height: 0 });
  const imageWidth = Math.min(wide ? 534 : 440, room.width, Math.max(0, room.height - (wide ? 0 : 20)) * CRADLE_W / CRADLE_H);
  return (
    <View style={styles.space} aria-hidden accessibilityElementsHidden pointerEvents="none"
      importantForAccessibility="no-hide-descendants" onLayout={({ nativeEvent: { layout: { width, height } } }) => {
        setRoom(prev => prev.width === width && prev.height === height ? prev : { width, height });
      }}>
      <View style={styles.center}>
        {imageWidth >= 122 && <View testID="learn-motion-cover">
          <Art xml={courseCradle(dark)} width={imageWidth} />
        </View>}
      </View>
    </View>
  );
}

export function UpcomingUnit({ course }: { course: CourseEntry }) {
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
  content: { flexGrow: 1, paddingHorizontal: 20, paddingBottom: 8 },
  column: { flexGrow: 1, width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center' },
  title: { fontFamily: font.display, fontSize: 32, lineHeight: 38 },
  spread: { flexGrow: 1 },
  cover: { flexGrow: 1 },
  space: { flexGrow: 1 },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  wideColumn: { maxWidth: 1044, paddingTop: 10 },
  wideSpread: { justifyContent: 'center', paddingVertical: 20 },
  wideCover: { flexGrow: 0, flexDirection: 'row-reverse', gap: 42 },
  wideWords: { paddingBottom: 32, gap: 20 },
  wideAction: { width: '46%' },
  largeAction: { width: '71%' },
  tightSpread: { paddingVertical: 0 },
  tightColumn: { paddingTop: 0 },
  tightWords: { paddingBottom: 14, gap: 8 },
  wideTitle: { fontSize: 54, lineHeight: 57, letterSpacing: -1.5 },
  wideType: { fontSize: 20, lineHeight: 28 },
  wideButton: { fontSize: 21 },
  words: { gap: 14, paddingBottom: 24 },
  shortWords: { gap: 6, paddingBottom: 9 },
  courseTitle: { fontFamily: font.display, fontSize: 40, lineHeight: 44, letterSpacing: -0.8 },
  shortTitle: { fontSize: 34, lineHeight: 38 },
  programme: { fontFamily: font.body, fontSize: 16, lineHeight: 22 },
  summary: { fontFamily: font.bodySemi, fontSize: 17, lineHeight: 23 },
  map: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end' },
  lip: { borderRadius: radius.pill, paddingBottom: LIP },
  face: { borderRadius: radius.pill, minHeight: 54, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  action: { fontFamily: font.displaySemi, fontSize: 18, letterSpacing: 0.2 },
  link: { minHeight: touch, marginTop: 6, gap: 5, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  linkText: { fontFamily: font.displaySemi, fontSize: 17, lineHeight: 24 },
  unit: { fontFamily: font.bodySemi, fontSize: 14, lineHeight: 20 },
  soon: { flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: 64, borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: 8, paddingRight: 4 },
  soonArt: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  soonWords: { flex: 1, minWidth: 0, gap: 1 },
  soonTitle: { fontFamily: font.bodySemi, fontSize: 16, lineHeight: 21 },
});
