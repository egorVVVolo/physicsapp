// The illustration shares the page with the title, not a separate card. Its
// measured space flexes first, leaving room for a long title and the action.
import { StyleSheet, Text, View } from 'react-native';
import { course, levelIdOf } from '@/content/course';
import { lessons } from '@/content/lessons';
import type { Saved } from '@/session/progress';
import { Launch } from '@/map/Launch';
import { useTheme } from '@/theme/ThemeContext';
import { courseBlue, font, levelColors } from '@/theme/tokens';
import { LessonArtwork } from '@/ui/LessonArtwork';
import { useLeafSize } from '@/ui/Folio';
import { MainButton } from '@/ui/parts';
import { lessonPosition } from './plan';

type Props = { onStart: () => void } & (
  | { lessonId: string; saved: Saved | undefined }
  | { lessonId: undefined; practiceAvailable: boolean }
);

export function NextLesson(props: Props) {
  const { palette: p, level } = useTheme();
  const { short } = useLeafSize();
  const levelId = props.lessonId === undefined ? undefined : levelIdOf(props.lessonId);
  const color = levelId ? levelColors[levelId] : courseBlue;
  const section = levelId ? course.levels.find(l => l.id === levelId)?.title : course.title;
  const { title, action, line } = props.lessonId === undefined
    ? { title: 'Course complete', action: props.practiceAvailable ? 'Open practice' : 'Open course map', line: null }
    : { title: lessons[props.lessonId].title, ...lessonPosition(lessons[props.lessonId], props.saved) };
  return (
    <View style={[styles.open, short && styles.compact]}>
      <View style={styles.illustration}>
        <LessonArtwork lessonId={props.lessonId} minHeight={88} />
        <Launch />
      </View>
      <View style={styles.words}>
        <Text style={[styles.level, { color: level(color).text }]}>{section}</Text>
        <Text accessibilityRole="header" aria-level={2} style={[styles.title, short && styles.shortTitle, { color: p.ink }]}>
          {title}
        </Text>
        {line && <Text style={[styles.line, { color: p.muted }]}>{line}</Text>}
      </View>
      <MainButton label={action} onPress={props.onStart} tone="level" color={color} />
    </View>
  );
}

const styles = StyleSheet.create({
  open: { flexGrow: 1, gap: 24 },
  compact: { gap: 16 },
  illustration: { flexGrow: 1 },
  words: { alignItems: 'center', gap: 6 },
  level: { fontFamily: font.bodySemi, fontSize: 17, lineHeight: 23, textAlign: 'center' },
  title: { fontFamily: font.display, fontSize: 32, lineHeight: 38, textAlign: 'center' },
  shortTitle: { fontSize: 28, lineHeight: 33 },
  line: { fontFamily: font.bodyMedium, fontSize: 17, lineHeight: 23, textAlign: 'center' },
});
