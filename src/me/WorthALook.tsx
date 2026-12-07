import { useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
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

import { PageTurn } from '@/ui/Folio';
const ART = { width: 210, height: 145 };

export function WorthALook({ topics }: { topics: Focus[] }) {
  const width = Math.min(useWindowDimensions().width - 40, CONTENT_MAX);
  const [offset, setOffset] = useState(0);
  const shown = Math.min(offset, topics.length - 1);
  if (!topics[shown]) return null;
  return (
    <View style={{ gap: 16 }}>
      <Card focus={topics[shown]} width={width} />
      <PageTurn index={shown} count={topics.length} noun="Topic" onChange={setOffset} />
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
        <View>
          <Text style={[styles.title, { color: p.ink }]}>{lessons[focus.lessonId].title}</Text>
          <Text style={[styles.why, { color: p.muted }]}>{focus.reason}</Text>
        </View>
      </View>
      <MainButton
        label={n === 1 ? 'Practise 1 question' : `Practise ${n} questions`}
        onPress={() => router.push(`/practice/topic-${focus.lessonId}`)}
        tone="level"
        color={color}
        shape="soft"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 24, padding: 16, gap: 14, justifyContent: 'space-between' },
  row: { gap: 12 },
  art: { alignSelf: 'center', alignItems: 'center' },
  title: { fontFamily: font.display, fontSize: 24, lineHeight: 29 },
  why: { fontFamily: font.body, fontSize: 17, lineHeight: 23, marginTop: 4 },
});
