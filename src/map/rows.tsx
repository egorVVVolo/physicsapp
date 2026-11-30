// A row of the map: the lesson's drawing, its puck, its title. The scroll carries the row; the drum only changes how it
// looks away from the focus line: smaller and paler, with the puck and the title tipped away. The drawing stays upright,
// since it is 3D already.
import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { PUCK_FACE, PUCK_H, PUCK_W } from '@/art/puck';
import { LessonDrawing } from '@/map/LessonDrawing';
import { ART_GAP, BELOW, TITLE_GAP, TITLE_H, drum, type Metrics } from '@/map/layout';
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
  /** Reduced motion: no drum, every row looks the same. */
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
    const d = drum(flat ? 0 : y - scroll.get() - line, row);
    return { opacity: d.fade, transform: [{ scale: d.scale }] };
  });
  const turn = useAnimatedStyle(() => {
    const tilt = flat ? 0 : drum(y - scroll.get() - line, row).tilt;
    return { transform: [{ perspective: 900 }, { rotateX: `${tilt}rad` }] };
  });
  return (
    <Animated.View pointerEvents="box-none" style={[styles.row, { top: y - face, height: face + BELOW, transformOrigin: `50% ${face}px` }, look]}>
      {/* a locked lesson's drawing is there too, only quieter */}
      <View pointerEvents="none" style={[styles.artSlot, { height: m.artH, opacity: lesson.state === 'locked' ? 0.5 : 1 }]}>
        {drawn && <LessonDrawing lessonId={lesson.id} width={m.artW} height={m.artH} focused={focused} />}
      </View>
      <Animated.View pointerEvents="box-none" style={[styles.turning, { top: face - PUCK_FACE }, turn]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${lesson.title}, ${STATE_WORDS[lesson.state]}`}
          accessibilityState={{ selected: focused }}
          onPress={() => {
            feedback.pick();
            onPick(index);
          }}
          style={({ pressed }) => [styles.puck, { transform: [{ translateY: pressed ? 4 : 0 }] }]}
        >
          <MapPuck levelId={lesson.levelId} state={lesson.state} chaptersDone={chaptersDone} chapters={chapters} />
        </Pressable>
        <View style={styles.titleBox} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Text style={[styles.title, { color: focused ? p.ink : p.muted }]} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.1}>
            {lesson.title}
          </Text>
        </View>
      </Animated.View>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  row: { position: 'absolute', left: 0, right: 0 },
  artSlot: { position: 'absolute', left: 0, right: 0, top: 0, alignItems: 'center', justifyContent: 'flex-end' },
  // turned about the puck's centre line, as the drum does
  turning: { position: 'absolute', left: 0, right: 0, alignItems: 'center', transformOrigin: `50% ${PUCK_FACE}px` },
  puck: { width: PUCK_W, height: PUCK_H },
  titleBox: { marginTop: TITLE_GAP, height: TITLE_H, alignSelf: 'stretch', paddingHorizontal: 12 },
  title: { fontFamily: font.display, fontSize: 21, lineHeight: 26, textAlign: 'center' },
});
