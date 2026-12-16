import { StyleSheet, Text, View } from 'react-native';
import type { ComponentRef, RefObject } from 'react';
import type { Pressable } from 'react-native';
import { levelIdOf } from '@/content/course';
import { quickCheckDiagram } from '@/me/QuickCheckDiagram';
import { useTheme } from '@/theme/ThemeContext';
import { courseBlue, font, levelColors } from '@/theme/tokens';
import { MainButton } from '@/ui/parts';
import type { Repair } from './second-look';

export function SecondLookAssignment({ repair, lesson, roomy, wide, onOpen, buttonRef }: {
  repair: Repair;
  lesson: string;
  roomy: boolean;
  wide: boolean;
  onOpen: () => void;
  buttonRef: RefObject<ComponentRef<typeof Pressable> | null>;
}) {
  const { palette: p, level } = useTheme();
  const tone = level(levelColors[levelIdOf(repair.lessonId)] ?? courseBlue);
  // Only the unsolved drawing, at a readable size. The smallest viewport
  // gives this space to the lesson name and the two available actions.
  const diagram = roomy ? quickCheckDiagram(repair.check.id, false, p) : null;
  return (
    <View testID="second-look-assignment" style={[styles.assignment, wide && styles.wide]}>
      <View style={[styles.words, wide && styles.wideWords]}>
        <View style={styles.copy}>
          <Text accessibilityRole="header" style={[styles.title, wide && styles.wideTitle, { color: p.ink }]}>{repair.check.action}</Text>
          <Text style={[styles.source, { color: p.muted }]}>Second look · {lesson}</Text>
        </View>
        {!wide && diagram?.(144)}
        <MainButton testID="second-look-entry" label="Try a similar question" tone="level" color={tone} onPress={onOpen} buttonRef={buttonRef} />
      </View>
      {!!wide && diagram && <View style={styles.figure}>{diagram(164)}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  assignment: { flexGrow: 1, justifyContent: 'flex-end' },
  wide: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 30, paddingVertical: 18 },
  words: { gap: 16 },
  wideWords: { flex: 1, minWidth: 0, maxWidth: 530 },
  figure: { flex: 1.15, minWidth: 0 },
  copy: { gap: 6 },
  title: { fontFamily: font.display, fontSize: 32, lineHeight: 36 },
  wideTitle: { fontSize: 42, lineHeight: 46, letterSpacing: -0.8 },
  source: { fontFamily: font.body, fontSize: 17, lineHeight: 23 },
});
