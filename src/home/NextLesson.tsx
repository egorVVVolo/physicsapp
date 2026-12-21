// The illustration shares the page with the title, not a separate card. Its
// measured space flexes first, leaving room for a long title and the action.
import { useState, type ReactNode, type ComponentRef, type RefObject } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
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

type Props = { onStart: () => void; wide?: boolean; desktopGuide?: ReactNode; primary?: RefObject<ComponentRef<typeof Pressable> | null> } & (
  | { lessonId: string; saved: Saved | undefined }
  | { lessonId: undefined; practiceAvailable: boolean }
);

export function NextLesson(props: Props) {
  const { palette: p, level } = useTheme();
  const { short } = useLeafSize();
  const { height, width, fontScale } = useWindowDimensions();
  const [cueHeight, setCueHeight] = useState(0);
  const wide = props.wide;
  const cueLine = wide ? 24 : 22;
  // Browser text enlargement may not reach fontScale. Prioritise the
  // chapter, start button and guide over the decorative art on short phones.
  const hideArt = height < 455 || (width < 520 && height < 695 &&
    Math.max(fontScale, cueHeight / cueLine) > 1.25);
  const levelId = props.lessonId === undefined ? undefined : levelIdOf(props.lessonId);
  const color = levelId ? levelColors[levelId] : courseBlue;
  const section = levelId ? course.levels.find(l => l.id === levelId)?.title : course.title;
  const { title, action, line } = props.lessonId === undefined
    ? { title: 'Course complete', action: props.practiceAvailable ? 'Open practice' : 'Open course map', line: null }
    : { title: lessons[props.lessonId].title, ...lessonPosition(lessons[props.lessonId], props.saved) };
  const illustration = !hideArt && <View style={[styles.illustration, wide && styles.wideArt]}>
    <LessonArtwork lessonId={props.lessonId} minHeight={wide ? 220 : 82} />
    <Launch />
  </View>;
  return (
    <View style={[styles.open, short && styles.compact, wide && styles.wide, hideArt && styles.noArt]}>
      {!wide && illustration}
      <View style={[styles.content, wide && styles.wideContent]}>
        <View style={[styles.words, wide && styles.wideWords]}>
          <Text onLayout={e => setCueHeight(e.nativeEvent.layout.height)}
            style={[styles.level, { color: level(color).text, fontSize: wide ? 18 : 16, lineHeight: cueLine },
              wide && styles.left]}>{section}</Text>
          <Text accessibilityRole="header" style={[styles.title, short && styles.shortTitle, wide && styles.wideTitle,
            { color: p.ink }]}>{title}</Text>
          {line && <Text style={[styles.line, wide && styles.wideLine, { color: p.muted }]}>{line}</Text>}
        </View>
        <MainButton buttonRef={props.primary} label={action} onPress={props.onStart} tone="level" color={color} />
        {wide && props.desktopGuide}
      </View>
      {wide && illustration}
    </View>
  );
}

const styles = StyleSheet.create({
  open: { flexGrow: 1, gap: 20 },
  compact: { gap: 12 },
  noArt: { justifyContent: 'center' },
  wide: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', columnGap: 44 },
  content: { gap: 16 },
  wideContent: { flex: 1, minWidth: 0, maxWidth: 420, gap: 22 },
  illustration: { flexGrow: 1, justifyContent: 'center' },
  wideArt: { flex: 1, minWidth: 0, minHeight: 240, alignSelf: 'stretch' },
  words: { alignItems: 'center', gap: 4 },
  wideWords: { alignItems: 'stretch', gap: 6 },
  left: { textAlign: 'left' },
  level: { fontFamily: font.bodySemi, textAlign: 'center' },
  title: { fontFamily: font.display, fontSize: 34, lineHeight: 41, textAlign: 'center' },
  shortTitle: { fontSize: 30, lineHeight: 36 },
  wideTitle: { fontSize: 40, lineHeight: 47, textAlign: 'left' },
  line: { fontFamily: font.bodyMedium, fontSize: 18, lineHeight: 24, textAlign: 'center' },
  wideLine: { fontSize: 20, lineHeight: 26, textAlign: 'left' },
});
