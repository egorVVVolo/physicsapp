// The things standing on the drum: a lesson (its drawing when in focus, its puck, its title) and a level's name plate.
// A row is moved to where the drum draws it and fades there. The puck, the title and the plate also turn with the drum;
// the drawing only rides along and stays upright, since it is 3D already.
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { ArtRise, ART_BOX } from '@/map/ArtRise';
import { FOCUS_AT, drum } from '@/map/layout';
import { MapPuck, PUCK_FACE, PUCK_H, PUCK_W } from '@/map/MapPuck';
import { STATE_WORDS, type MapLesson } from '@/map/states';
import { CONTENT_MAX } from '@/lesson/Frame';
import { useTheme } from '@/theme/ThemeContext';
import { font, levelColors } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';

/** The row's box round the puck's centre: the drawing and its 10 pt gap above, the title below. */
const ABOVE = PUCK_FACE + 10 + ART_BOX.height;
const BELOW = 90;

export type Drum = { scroll: SharedValue<number>; visible: number; flat: boolean };

/** The two animated styles of a thing at map height `y`: where it rides and fades, and how it turns. */
function useDrum(y: number, { scroll, visible, flat }: Drum) {
  const ride = useAnimatedStyle(() => {
    if (flat) return { opacity: 1, transform: [{ translateY: 0 }] };
    const d = drum(y - scroll.get() - visible * FOCUS_AT);
    return { opacity: d.fade, transform: [{ translateY: d.shift }] };
  });
  const turn = useAnimatedStyle(() => {
    const tilt = flat ? 0 : drum(y - scroll.get() - visible * FOCUS_AT).tilt;
    return { transform: [{ perspective: 1000 }, { rotateX: `${tilt}rad` }] };
  });
  return { ride, turn };
}

export function LessonRow({ lesson, y, focused, raised, drum: d, onPick }: { lesson: MapLesson; y: number; focused: boolean; raised: boolean; drum: Drum; onPick: () => void }) {
  const { palette: p } = useTheme();
  const { ride, turn } = useDrum(y, d);
  return (
    <Animated.View pointerEvents="box-none" style={[styles.row, { top: y - ABOVE, height: ABOVE + BELOW }, ride]}>
      <View pointerEvents="none" style={styles.artSlot}>
        <ArtRise lessonId={lesson.id} shown={raised} />
      </View>
      <Animated.View pointerEvents="box-none" style={[styles.turning, { top: ABOVE - PUCK_FACE }, turn]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${lesson.title}, ${STATE_WORDS[lesson.state]}`}
          accessibilityState={{ selected: focused }}
          onPress={() => {
            feedback.pick();
            onPick();
          }}
          style={({ pressed }) => [styles.puck, { transform: [{ translateY: pressed ? 3 : 0 }] }]}
        >
          <MapPuck levelId={lesson.levelId} state={lesson.state} />
        </Pressable>
        {/* the page colour behind the words keeps the traces off them */}
        <View style={[styles.titleBox, { backgroundColor: p.page }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Text style={[styles.title, { color: focused ? p.ink : p.muted }, focused && styles.titleOn]} numberOfLines={2} maxFontSizeMultiplier={1.3}>
            {lesson.title}
          </Text>
        </View>
      </Animated.View>
    </Animated.View>
  );
}

export function PlateRow({ n, levelId, title, y, drum: d }: { n: number; levelId: string; title: string; y: number; drum: Drum }) {
  const { palette: p, level } = useTheme();
  const { ride, turn } = useDrum(y, d);
  return (
    <Animated.View pointerEvents="none" style={[styles.row, { top: y - PLATE_H / 2, height: PLATE_H }, ride]}>
      <Animated.View style={[styles.plate, { backgroundColor: p.page, borderColor: p.line }, turn]}>
        <View accessible accessibilityRole="header" accessibilityLabel={`Level ${n}, ${title}`} style={{ alignItems: 'center' }}>
          <Text style={[styles.plateNo, { color: level(levelColors[levelId]).text }]}>LEVEL {n}</Text>
          <Text style={[styles.plateTitle, { color: p.ink }]}>{title}</Text>
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const PLATE_H = 62;

const styles = StyleSheet.create({
  row: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  artSlot: { position: 'absolute', left: 0, right: 0, top: 0, height: ART_BOX.height, alignItems: 'center', justifyContent: 'flex-end' },
  // turned about the puck's centre line, as the drum does
  turning: { position: 'absolute', alignItems: 'center', width: 240, transformOrigin: `50% ${PUCK_FACE}px` },
  puck: { width: PUCK_W, height: PUCK_H },
  titleBox: { marginTop: 10, paddingHorizontal: 5, paddingVertical: 1, borderRadius: 6, maxWidth: 236 },
  title: { fontFamily: font.bodyMedium, fontSize: 15, lineHeight: 20, textAlign: 'center' },
  titleOn: { fontFamily: font.bodyBold },
  plate: { width: '100%', maxWidth: CONTENT_MAX - 32, height: PLATE_H, borderRadius: 18, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  plateNo: { fontFamily: font.bodySemi, fontSize: 12, lineHeight: 16, letterSpacing: 0.5 },
  plateTitle: { fontFamily: font.display, fontSize: 18, lineHeight: 23 },
});
