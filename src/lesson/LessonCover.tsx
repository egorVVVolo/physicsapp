// A direct link is a chance to see the experiment before starting it.
// An explicit launch from the app skips this surface altogether.
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import type { Lesson } from '@/content/types';
import { useTheme } from '@/theme/ThemeContext';
import { readingType } from '@/theme/reading';
import { useDesktopAnswer } from '@/ui/desktop-answer';
import { colorOfLesson } from '@/theme/levelColor';
import { font, touch } from '@/theme/tokens';
import { CloseIcon, MainButton } from '@/ui/parts';
import { CONTENT_MAX, Frame } from './Frame';
import { IntroDrawing } from './IntroDrawing';
import { coverFor } from './cover/cover';
import { CoverPlate } from './cover/CoverPlate';

type Props = { lesson: Lesson; index: number; onStart: () => void; onClose: () => void };

export function LessonCover({ lesson, index, onStart, onClose }: Props) {
  const { palette: p, level } = useTheme();
  const desk = useDesktopAnswer();
  const color = level(colorOfLesson(lesson.id));
  const safe = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const room = height - safe.top - safe.bottom;
  const compact = width < 360 || room < 650;
  const cover = coverFor(lesson, index);
  // Keep the experiment in the same frame as the question on a short phone.
  // Frame measures real text wrapping and paginates at accessibility sizes.
  const artHeight = Math.min((Math.min(width - 32, CONTENT_MAX)) * 0.7,
    Math.max(130, room - (compact ? 394 : 440) * Math.max(1, fontScale)));
  const start = <MainButton label={cover.action} onPress={onStart} tone="level" color={color} />;
  return <View testID={'lesson-cover-' + lesson.id} style={[styles.root, {
    paddingTop: safe.top + 6, paddingBottom: safe.bottom, backgroundColor: p.page,
  }]}>
    <View style={styles.bar}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close the lesson" onPress={onClose} hitSlop={8}
        style={({ pressed }) => [styles.close, pressed && { backgroundColor: p.paper }]}>
        <CloseIcon color={p.muted} size={20} />
      </Pressable>
      <Text style={[styles.section, desk && readingType.wide.context, { color: color.text }]}>{cover.section}</Text>
    </View>
    <Frame center footer={start}>
      <Text accessibilityRole="header" style={[styles.title, desk ? readingType.wide.heading : compact && readingType.compact.heading, { color: p.ink }]}>
        {lesson.title}
      </Text>
      {cover.scene
        ? <View testID={'lesson-scene-' + lesson.id} accessible accessibilityRole="image" accessibilityLabel={cover.alt}
            style={{ paddingVertical: room > 720 ? 22 : 0 }}>
            <CoverPlate scene={cover.scene} color={color} height={artHeight} />
          </View>
        : <IntroDrawing id={lesson.id} />}
      <View style={[styles.focus, compact && { gap: 8 }]}>
        {cover.checkpoint && <Text style={[styles.checkpoint, { color: p.ink }]}>{cover.checkpoint}</Text>}
        {index <= 0 && <Text style={[styles.question, desk ? readingType.wide.subsection : compact && readingType.compact.answer, { color: p.ink }]}>
          {cover.caption}
        </Text>}
        <View style={styles.timing}>
          {index <= 0 && <Svg width={18} height={18} viewBox="0 0 20 20" aria-hidden>
            <Circle cx={10} cy={10} r={8} stroke={p.muted} strokeWidth={1.7} fill="none" />
            <Path d="M10 5.5V10L13.5 12" stroke={p.muted} strokeLinecap="round" strokeWidth={1.7} fill="none" />
          </Svg>}
          <Text style={[styles.time, desk && readingType.wide.context, { color: p.muted }]}>
            {index > 0 ? cover.caption + ' · ' + cover.time : cover.time}
          </Text>
        </View>
      </View>
    </Frame>
  </View>;
}

const styles = StyleSheet.create({
  root: { flex: 1, minHeight: 0 },
  bar: { minHeight: touch, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingLeft: 12, paddingRight: 20, width: '100%', maxWidth: CONTENT_MAX + 40, alignSelf: 'center' },
  close: { width: touch, height: touch, alignItems: 'center', justifyContent: 'center', borderRadius: touch / 2 },
  section: { fontFamily: font.bodySemi, fontSize: 16, lineHeight: 22, textAlign: 'right', flexShrink: 1 },
  title: { fontFamily: font.display, fontSize: 42, lineHeight: 46, letterSpacing: -1.3, textAlign: 'center' },
  focus: { gap: 14, alignItems: 'center' },
  question: { fontFamily: font.bodyMedium, fontSize: 22, lineHeight: 29, textAlign: 'center', maxWidth: 510 },
  checkpoint: { fontFamily: font.displaySemi, fontSize: 24, lineHeight: 30, textAlign: 'center' },
  timing: { flexDirection: 'row', gap: 7, alignItems: 'center' },
  time: { fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 22, textAlign: 'center', flexShrink: 1 },
});
