// The 32 points of the specification, level by level, with their honest state in words. A word shows only for points
// already begun: Learning, Secure or Fading (src/practice/memory.ts). Opened from Me; `level` scrolls to that level.
import { useRef, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { uiIcon } from '@/art/uiIcons';
import { course } from '@/content/course';
import { SPEC } from '@/content/spec';
import { CONTENT_MAX } from '@/lesson/Frame';
import type { TopicState } from '@/practice/memory';
import { pointState } from '@/practice/next';
import { levelOfPoint } from '@/session/progress';
import { dayKey } from '@/session/streak';
import { useCourseState } from '@/session/useCourseState';
import { useTheme } from '@/theme/ThemeContext';
import { font, levelColors, touch, type LevelColor } from '@/theme/tokens';
import { Art } from '@/ui/Art';
import { Mark } from '@/ui/parts';

const WORDS: Record<TopicState, string> = { 'not-started': 'Not started', learning: 'Learning', secure: 'Secure', fading: 'Fading' };

export default function Specification() {
  const { palette: p, level } = useTheme();
  const insets = useSafeAreaInsets();
  const s = useCourseState();
  const wanted = useLocalSearchParams<{ level?: string }>().level;
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const jumped = useRef(false);
  const today = dayKey(new Date());
  const back = () => (router.canGoBack() ? router.back() : router.replace('/me'));

  return (
    <View style={{ flex: 1, backgroundColor: p.page, paddingTop: insets.top }}>
      <View style={styles.column}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={back} hitSlop={4} style={styles.back}>
            <Art xml={uiIcon('back')} width={24} color={p.ink} />
          </Pressable>
          <Text accessibilityRole="header" style={[styles.heading, { color: p.ink }]}>
            Specification
          </Text>
        </View>
      </View>
      <ScrollView ref={scroll} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 32 }}>
        {s.loaded && (
          <View style={styles.list}>
            {course.levels.map((l, i) => (
              <View
                key={l.id}
                // jump to the level that was asked for, once, as soon as it has a place on the screen
                onLayout={(e) => {
                  if (l.id !== wanted || jumped.current || i === 0) return;
                  jumped.current = true;
                  scroll.current?.scrollTo({ y: e.nativeEvent.layout.y, animated: false });
                }}
              >
                <Text accessibilityRole="header" style={[styles.level, { color: level(levelColors[l.id]).text }]}>
                  {l.title}
                </Text>
                {SPEC.filter((pt) => levelOfPoint(pt.n) === l.id).map((pt) => (
                  <Point key={pt.n} n={pt.n} name={pt.name} state={pointState(pt.n, { mem: s.memory, finished: s.finished, started: s.started }, today)} color={levelColors[l.id]} />
                ))}
              </View>
            ))}
            <Text style={[styles.note, { color: p.muted }]}>Edexcel International A Level Physics, Unit 1. The names of the points are our own.</Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function Point({ n, name, state, color }: { n: number; name: string; state: TopicState; color: LevelColor }) {
  const { palette: p, level } = useTheme();
  const lc = level(color);
  const begun = state !== 'not-started';
  return (
    <View style={[styles.point, { borderBottomColor: p.line }]} accessible accessibilityLabel={`Point ${n}, ${name}: ${WORDS[state]}`}>
      <Text style={[styles.n, { color: p.muted }]}>{n}</Text>
      <Text style={[styles.name, { color: begun ? p.ink : p.muted }]}>{name}</Text>
      {begun && (
        <View style={styles.status}>
          {/* a shape for each state, so it never rests on colour alone: tick, full dot, empty ring */}
          {state === 'secure' ? <Mark kind="ok" color={p.ok} size={14} /> : <View style={[styles.dot, { borderColor: lc.main, backgroundColor: state === 'learning' ? lc.main : 'transparent' }]} />}
          <Text style={[styles.word, { color: state === 'secure' ? p.okText : lc.text }]}>{WORDS[state]}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  column: { width: '100%', maxWidth: CONTENT_MAX + 40, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, minHeight: 56 },
  back: { width: touch, height: touch, alignItems: 'center', justifyContent: 'center' },
  heading: { fontFamily: font.display, fontSize: 22, lineHeight: 28 },
  list: { width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center' },
  level: { fontFamily: font.display, fontSize: 18, lineHeight: 23, paddingTop: 20, paddingBottom: 4 },
  point: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, paddingVertical: 8, borderBottomWidth: 1 },
  n: { fontFamily: font.mono, fontSize: 12, width: 20 },
  name: { flex: 1, fontFamily: font.body, fontSize: 15, lineHeight: 20 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5, borderWidth: 2 },
  word: { fontFamily: font.bodySemi, fontSize: 14 },
  note: { fontFamily: font.body, fontSize: 13, lineHeight: 19, paddingTop: 20 },
});
