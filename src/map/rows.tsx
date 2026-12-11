// A row of the map: the lesson's drawing, its puck, its title. The scroll carries the row; the drum only changes how it
// looks away from the focus line: smaller and paler, with the puck and the title tipped away. The drawing stays upright,
// since it is 3D already.
import { memo } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { PUCK_FACE, PUCK_H, PUCK_W } from '@/art/puck';
import { LessonDrawing } from '@/map/LessonDrawing';
import { ART_GAP, TITLE_GAP, drum, type Metrics } from '@/map/layout';
import { MapPuck } from '@/map/MapPuck';
import { STATE_WORDS, type MapLesson } from '@/map/states';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';

type Props = {
  lesson: MapLesson;
  index: number;
  y: number;
  focused: boolean;
  /** Near enough to the screen to have its drawing built. */
  drawn: boolean;
  metrics: Metrics;
  scroll: SharedValue<number>;
  /** Reduced motion: no scaling or tilt, only static focus contrast. */
  flat: boolean;
  chaptersDone: number;
  chapters: number;
  onPick: (index: number) => void;
};

export const LessonRow = memo(function LessonRow({ lesson, index, y, focused, drawn, metrics: m, scroll, flat, chaptersDone, chapters, onPick }: Props) {
  const { palette: p } = useTheme();
  /** From the row's top to the centre of its puck's top face. */
  const face = m.artH + ART_GAP + PUCK_FACE;
  const line = m.line;
  const row = m.row;
  const look = useAnimatedStyle(() => {
    if (flat) return { opacity: focused ? 1 : 0.72, transform: [{ scale: 1 }] };
    const d = drum(y - scroll.get() - line, row);
    return { opacity: d.fade, transform: [{ scale: d.scale }] };
  });
  const turn = useAnimatedStyle(() => {
    const tilt = flat ? 0 : drum(y - scroll.get() - line, row).tilt;
    return { transform: [{ perspective: 900 }, { rotateX: `${tilt}rad` }] };
  });
  return (
    <Animated.View pointerEvents="box-none" style={[styles.row, { top: y - face, height: face + m.below, transformOrigin: `50% ${face}px` }, look]}>
      {/* a locked lesson's drawing is there too, only quieter */}
      <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.artSlot, { height: m.artH, opacity: lesson.state === 'locked' ? 0.5 : 1 }]}>
        {drawn && m.artH > 0 && <LessonDrawing lessonId={lesson.id} width={m.artW} height={m.artH} focused={focused} />}
      </View>
      <Pressable
        accessibilityRole="button"
        testID={`learn-puck-${index}`}
        accessibilityLabel={`${lesson.title}, ${STATE_WORDS[lesson.state]}`}
        accessibilityState={Platform.OS === 'web' ? undefined : { selected: focused }}
        aria-pressed={Platform.OS === 'web' ? focused : undefined}
        tabIndex={Platform.OS === 'web' && !focused ? -1 : undefined}
        onPress={() => {
          feedback.pick();
          onPick(index);
        }}
        style={[styles.select, { top: face - PUCK_FACE }]}
      >
        {({ pressed }) => (
          <>
            <Animated.View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.puck, turn]}>
              <View style={pressed ? styles.press : undefined}>
                <MapPuck levelId={lesson.levelId} state={lesson.state} chaptersDone={chaptersDone} chapters={chapters} />
              </View>
            </Animated.View>
            <View style={[styles.titleBox, { height: m.titleH }]} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <Text testID={`learn-puck-title-${index}`} style={[styles.title, m.compactTitle && styles.compactTitle, { color: focused ? p.ink : p.muted }]} maxFontSizeMultiplier={1.45}>
                {lesson.title}
              </Text>
            </View>
          </>
        )}
      </Pressable>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  row: { position: 'absolute', left: 0, right: 0 },
  artSlot: { position: 'absolute', left: 0, right: 0, top: 0, alignItems: 'center', justifyContent: 'flex-end' },
  select: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  puck: { width: PUCK_W, height: PUCK_H, transformOrigin: `50% ${PUCK_FACE}px` },
  press: { transform: [{ translateY: 3 }] },
  titleBox: { marginTop: TITLE_GAP, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2 },
  title: { fontFamily: font.displaySemi, fontSize: 26, lineHeight: 31, textAlign: 'center', maxWidth: 350 },
  compactTitle: { fontSize: 24, lineHeight: 28 },
});
