import { StyleSheet, Text, View } from 'react-native';
import { useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import type { Pressable } from 'react-native';
import { levelIdOf } from '@/content/course';
import { quickCheckDiagram } from '@/me/QuickCheckDiagram';
import { useTheme } from '@/theme/ThemeContext';
import { courseBlue, font, levelColors } from '@/theme/tokens';
import { LessonArtwork } from '@/ui/LessonArtwork';
import { MainButton } from '@/ui/parts';
import type { Repair } from './second-look';

export function SecondLookAssignment({ repair, lesson, wide, onOpen, buttonRef, alternatives }: {
  repair: Repair;
  lesson: string;
  wide: boolean;
  alternatives?: ReactNode;
  onOpen: () => void;
  buttonRef: RefObject<ComponentRef<typeof Pressable> | null>;
}) {
  const { palette: p, level } = useTheme();
  const tone = level(levelColors[levelIdOf(repair.lessonId)] ?? courseBlue);
  const [room, setRoom] = useState(0);
  // Only the unsolved drawing or its source apparatus. On a phone the
  // illustration borrows leftover space instead of moving the controls.
  const height = wide ? 164 : room >= 110 ? Math.min(154, room) : 0;
  const figure = height > 0 && (quickCheckDiagram(repair.check.id, false, p)?.(height)
    ?? <LessonArtwork lessonId={repair.lessonId} minHeight={height} testID="second-look-source-art" />);
  return (
    <View testID="second-look-assignment" style={[styles.assignment, wide && styles.wide]}>
      {!wide && <View style={styles.artRoom} onLayout={e => setRoom(e.nativeEvent.layout.height)}>
        {!!figure && <View pointerEvents="none" style={styles.artPlace}>{figure}</View>}
      </View>}
      <View style={[styles.words, wide && styles.wideWords]}>
        <View style={styles.copy}>
          <Text accessibilityRole="header" style={[styles.title, wide && styles.wideTitle, { color: p.ink }]}>{repair.check.action}</Text>
          <Text style={[styles.source, wide && styles.wideSource, { color: p.muted }]}>Second look · {lesson}</Text>
        </View>
        <MainButton testID="second-look-entry" label="Try a similar question" tone="level" color={tone} onPress={onOpen} buttonRef={buttonRef} />
        {alternatives}
      </View>
      {wide && <View style={styles.figure}>{figure}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  assignment: { flexGrow: 1, justifyContent: 'flex-end' },
  wide: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 30, paddingVertical: 10 },
  words: { gap: 16 },
  wideWords: { flex: 1, minWidth: 0, maxWidth: 530 },
  figure: { flex: 1.15, minWidth: 0 },
  artRoom: { flexGrow: 1 },
  artPlace: { ...StyleSheet.absoluteFill, justifyContent: 'center' },
  copy: { gap: 6 },
  title: { fontFamily: font.display, fontSize: 32, lineHeight: 36 },
  wideTitle: { fontSize: 42, lineHeight: 46, letterSpacing: -0.8 },
  source: { fontFamily: font.body, fontSize: 17, lineHeight: 23 },
  wideSource: { fontSize: 20, lineHeight: 27 },
});
