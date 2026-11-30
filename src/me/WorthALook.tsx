// "Worth a look": one lesson at a time that deserves attention — its drawing, why in one line, and a button that practises
// exactly those questions. With two or three of them the cards swipe, and dots say which one is shown.
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { lessonArt } from '@/art/lessons';
import { levelIdOf } from '@/content/course';
import { lessons } from '@/content/lessons';
import { CONTENT_MAX } from '@/lesson/Frame';
import type { Focus } from '@/practice/focus';
import { useTheme } from '@/theme/ThemeContext';
import { darkSolidTones, font, levelColors, solidTones } from '@/theme/tokens';
import { Art } from '@/ui/Art';
import { MainButton } from '@/ui/parts';

const GAP = 12;
/** The drawing fits in this box, whatever its shape. */
const ART = { width: 120, height: 118 };

export function WorthALook({ topics }: { topics: Focus[] }) {
  const { palette: p } = useTheme();
  const width = Math.min(useWindowDimensions().width - 40, CONTENT_MAX);
  const [shown, setShown] = useState(0);
  return (
    <View style={{ gap: 12 }}>
      <Text accessibilityRole="header" style={[styles.label, { color: p.ink }]}>
        Worth a look
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        scrollEnabled={topics.length > 1}
        snapToInterval={width + GAP}
        decelerationRate="fast"
        scrollEventThrottle={32}
        onScroll={(e) => setShown(Math.max(0, Math.min(topics.length - 1, Math.round(e.nativeEvent.contentOffset.x / (width + GAP)))))}
        contentContainerStyle={{ gap: GAP }}
      >
        {topics.map((f) => (
          <Card key={f.lessonId} focus={f} width={width} />
        ))}
      </ScrollView>
      {topics.length > 1 && (
        <View style={styles.dots} accessible accessibilityLabel={`Topic ${shown + 1} of ${topics.length}`}>
          {topics.map((f, i) => (
            <View key={f.lessonId} style={[styles.dot, { backgroundColor: i === shown ? p.ink : p.lineStrong }]} />
          ))}
        </View>
      )}
    </View>
  );
}

function Card({ focus, width }: { focus: Focus; width: number }) {
  const { palette: p, dark } = useTheme();
  const levelId = levelIdOf(focus.lessonId);
  const color = levelColors[levelId];
  const n = focus.items.length;
  const art = lessonArt(focus.lessonId, dark);
  return (
    <View style={[styles.card, { width, backgroundColor: (dark ? darkSolidTones : solidTones).card }]}>
      <View style={styles.row}>
        {art && (
          <View style={styles.art}>
            <Art xml={art.xml} width={Math.round(Math.min(ART.width, (ART.height * art.width) / art.height))} />
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: p.ink }]}>{lessons[focus.lessonId].title}</Text>
          <Text style={[styles.why, { color: p.muted }]}>{focus.reason}</Text>
        </View>
      </View>
      <MainButton label={n === 1 ? 'Practise 1 question' : `Practise ${n} questions`} onPress={() => router.push(`/practice/topic-${focus.lessonId}`)} tone="level" color={color} shape="soft" />
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: font.display, fontSize: 18, lineHeight: 23 },
  card: { borderRadius: 24, padding: 16, gap: 14, justifyContent: 'space-between' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  art: { width: ART.width, alignItems: 'center' },
  title: { fontFamily: font.display, fontSize: 18, lineHeight: 23 },
  why: { fontFamily: font.body, fontSize: 14, lineHeight: 20, marginTop: 4 },
  dots: { flexDirection: 'row', gap: 6, justifyContent: 'center' },
  dot: { width: 7, height: 7, borderRadius: 4 },
});
