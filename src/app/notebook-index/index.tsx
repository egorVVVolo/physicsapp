// Keep the nested index: a flat notebook-index.tsx makes the Expo static
// exporter remove "index" from the actual route and pre-render /notebook-.
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { uiIcon } from '@/art/uiIcons';
import { lessons } from '@/content/lessons';
import { TopicDisc } from '@/map/TopicDisc';
import { EmptyNotebook } from '@/notebook/EmptyNotebook';
import { useNotebook } from '@/notebook/useNotebook';
import { useTheme } from '@/theme/ThemeContext';
import { font, levelColors } from '@/theme/tokens';
import { Art } from '@/ui/Art';
import { Folio, PageTurn, useLeafSize } from '@/ui/Folio';
import { MainButton } from '@/ui/parts';

export default function NotebookIndex() {
  const { loaded, cards } = useNotebook();
  const { palette: p, level } = useTheme();
  const { rows: size } = useLeafSize();
  const [offset, setOffset] = useState(0);
  const pages = Math.ceil(cards.length / size);
  const page = Math.max(0, Math.min(pages - 1, Math.floor(offset / size)));
  const back = () => (router.canGoBack() ? router.back() : router.replace('/notebook'));
  const empty = loaded && !cards.length;
  const footer = empty ? <MainButton label="Go to Learn" onPress={() => router.replace('/learn')} />
    : pages > 1 ? <PageTurn index={page} count={pages} onChange={i => setOffset(i * size)} /> : undefined;
  return (
    <Folio title="Contents" back={back} footer={footer}>
      {empty && <EmptyNotebook />}
      {cards.slice(page * size, (page + 1) * size).map(({ r, levelId }) => {
        const formula = lessons[r.id].card.formula;
        return (
          <Pressable key={r.id} accessibilityRole="button" accessibilityLabel={r.title} accessibilityHint={formula}
            onPress={() => router.dismissTo({ pathname: '/notebook', params: { card: r.id } })}
            style={({ pressed }) => [styles.row, { borderTopColor: p.line, opacity: pressed ? 0.65 : 1 }]}>
            <TopicDisc tone={level(levelColors[levelId])} />
            <View style={styles.copy}>
              <Text style={[styles.title, { color: p.ink }]}>{r.title}</Text>
              <Text style={[styles.formula, { color: p.muted }]}>{formula}</Text>
            </View>
            <Art xml={uiIcon('forward')} width={18} color={p.muted} />
          </Pressable>
        );
      })}
    </Folio>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: 12 },
  copy: { flex: 1, minWidth: 0, gap: 3 },
  title: { fontFamily: font.bodySemi, fontSize: 17, lineHeight: 22 },
  formula: { fontFamily: font.body, fontSize: 15, lineHeight: 20 },
});
