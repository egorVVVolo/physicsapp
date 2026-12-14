// One formula per spread. Turn the card to read its idea, or use the contents
// to go directly to any card. The next unearned card stays behind the collection.
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { object } from '@/art/objects';
import { lessons } from '@/content/lessons';
import { lessonStartHref } from '@/content/lesson-routes';
import { EmptyNotebook } from '@/notebook/EmptyNotebook';
import { NoteCard } from '@/notebook/NoteCard';
import { useNotebook } from '@/notebook/useNotebook';
import { useTheme } from '@/theme/ThemeContext';
import { courseBlue, font, levelColors, reward, soonGrey } from '@/theme/tokens';
import { Art } from '@/ui/Art';
import { Folio, PageTurn } from '@/ui/Folio';
import { MainButton } from '@/ui/parts';

export default function Notebook() {
  const { card: jump } = useLocalSearchParams<{ card?: string }>();
  const { palette: p } = useTheme();
  const { loaded, cards, next, total, started } = useNotebook();
  const [turned, setTurned] = useState(false);
  const count = cards.length + (next ? 1 : 0);
  // One source of truth for page turns, Contents and bookmarked cards. A local
  // index can otherwise win over a second jump to the same original card.
  const at = next && jump === next.r.id ? cards.length : Math.max(0, cards.findIndex(c => c.r.id === jump));
  const turn = (index: number) => {
    const card = (cards[index] ?? next)?.r.id;
    if (card) router.setParams({ card });
  };
  const item = cards[at];
  const back = () => (router.canGoBack() ? router.back() : router.replace('/revise'));
  const map = () => router.replace({ pathname: '/learn', params: { level: next?.levelId ?? 'motion' } });
  const footer =
    loaded &&
    (!cards.length ? (
      <MainButton label="Go to Learn" onPress={map} />
    ) : (
      <PageTurn index={at} count={count} onChange={turn} />
    ));
  return (
    <Folio title="Notebook" back={back} footer={footer}>
      {loaded && (
        <>
          <View style={styles.tabs}>
            <Text style={[styles.count, { color: p.muted }]}>
              {cards.length} of {total} cards
            </Text>
            {cards.length > 1 && (
              <Pressable accessibilityRole="button" onPress={() => router.push('/notebook-index')} style={styles.link}>
                <Text style={[styles.count, { color: p.forceText }]}>Contents</Text>
              </Pressable>
            )}
            <Pressable accessibilityRole="button" accessibilityLabel="Formulas"
              accessibilityHint="Browse Unit 1 formulas and worked examples"
              onPress={() => router.push({ pathname: '/formulas', params: jump ? { card: jump } : {} })}
              style={styles.link}>
              <Text style={[styles.count, { color: p.forceText }]}>Formulas</Text>
            </Pressable>
          </View>
          {!cards.length ? <EmptyNotebook /> : item ? (
            <View style={styles.spread}>
              <NoteCard
                key={item.r.id}
                lessonId={item.r.id}
                levelId={item.levelId}
                title={item.r.title}
                card={lessons[item.r.id].card}
                color={levelColors[item.levelId] ?? courseBlue}
                onFlip={() => setTurned(true)}
                resume={started?.has(item.r.id)}
                onReplay={() => router.push(lessonStartHref(item.r.id, 'notebook'))}
              />
              {!turned && <Text style={[styles.hint, { color: p.muted }]}>Tap the card to turn it over.</Text>}
            </View>
          ) : (
            next && (
              <View style={[styles.spread, styles.locked, { backgroundColor: p.paper }]}>
                <Art xml={object('lock', soonGrey, reward)} width={64} />
                <Text style={[styles.emptyText, { color: p.ink }]}>Your next card</Text>
                <Text style={[styles.hint, { color: p.muted }]}>Finish {next.r.title} to add it to your notebook.</Text>
              </View>
            )
          )}
        </>
      )}
    </Folio>
  );
}
const styles = StyleSheet.create({
  emptyText: { fontFamily: font.display, fontSize: 23, lineHeight: 29, textAlign: 'center' },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 6 },
  link: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  count: { fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 22 },
  spread: { gap: 18 },
  hint: { fontFamily: font.body, fontSize: 16, lineHeight: 23, textAlign: 'center' },
  locked: {
    borderRadius: 18,
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 24,
  },
});
