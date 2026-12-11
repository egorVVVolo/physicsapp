// The illustration shares the page with the title, not a separate card. Its
// measured space flexes first, leaving room for a long title and the action.
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { illustration } from '@/art/illustrations';
import { lessonArt } from '@/art/lessons';
import { course, levelIdOf } from '@/content/course';
import { lessons } from '@/content/lessons';
import type { Saved } from '@/session/progress';
import { useTheme } from '@/theme/ThemeContext';
import { courseBlue, font, levelColors, reward } from '@/theme/tokens';
import { Art } from '@/ui/Art';
import { useLeafSize } from '@/ui/Folio';
import { MainButton } from '@/ui/parts';
import { lessonPosition } from './plan';

function Drawing({ lessonId }: { lessonId: string | undefined }) {
  const { dark, palette: p } = useTheme();
  const [room, setRoom] = useState({ width: 0, height: 0 });
  const art = lessonId ? lessonArt(lessonId, dark, 'home') : {
    xml: illustration('allDone', { ...courseBlue, soft: dark ? p.selectBg : courseBlue.soft }, reward),
    width: 320, height: 220,
  };
  const zoom = art ? Math.min(room.width / art.width, room.height / art.height, 1.5) : 0;
  return (
    <View
      style={styles.art}
      onLayout={({ nativeEvent: { layout } }) => setRoom({ width: layout.width, height: layout.height })}
      pointerEvents="none"
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={styles.stand}>
        {art && zoom > 0 && <Art xml={art.xml} width={Math.floor(art.width * zoom)} />}
      </View>
    </View>
  );
}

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
      <Drawing lessonId={props.lessonId} />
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
  art: { flexGrow: 1, minHeight: 88 },
  stand: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  words: { alignItems: 'center', gap: 6 },
  level: { fontFamily: font.bodySemi, fontSize: 17, lineHeight: 23, textAlign: 'center' },
  title: { fontFamily: font.display, fontSize: 32, lineHeight: 38, textAlign: 'center' },
  shortTitle: { fontSize: 28, lineHeight: 33 },
  line: { fontFamily: font.bodyMedium, fontSize: 17, lineHeight: 23, textAlign: 'center' },
});
