// One formula per spread. Turn the card to read its idea, or use the contents
// to go directly to any card. The next unearned card stays behind the collection.
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { darkNeutral, illustration, lightNeutral } from '@/art/illustrations';
import { object } from '@/art/objects';
import { lessons } from '@/content/lessons';
import { lessonStartHref } from '@/content/lesson-routes';
import { NoteCard } from '@/notebook/NoteCard';
import { useNotebook } from '@/notebook/useNotebook';
import { useTheme } from '@/theme/ThemeContext';
import { courseBlue, font, levelColors, reward, soonGrey } from '@/theme/tokens';
import { Art } from '@/ui/Art';
import { Folio, PageTurn } from '@/ui/Folio';
import { MainButton } from '@/ui/parts';

export default function Notebook() {
  const { card: jump } = useLocalSearchParams<{ card?: string }>();
  const { palette: p, dark } = useTheme();
  const { loaded, cards, next, total } = useNotebook();
  const [choice, setChoice] = useState<{ key?: string; at: number }>();
  const [turned, setTurned] = useState(false);
  const count = cards.length + (next ? 1 : 0);
  const at = Math.max(0, Math.min(count - 1, choice?.key === jump && choice ? choice.at : cards.findIndex((c) => c.r.id === jump)));
  const item = cards[at];
  const back = () => (router.canGoBack() ? router.back() : router.replace('/revise'));
  const map = () => router.replace({ pathname: '/learn', params: { level: next?.levelId ?? 'motion' } });
  const footer =
    loaded &&
    (!cards.length ? (
      <MainButton label="Go to Learn" onPress={map} />
    ) : (
      <PageTurn index={at} count={count} onChange={(i) => setChoice({ at: i, key: jump })} />
    ));
  return (
    <Folio title="Notebook" back={back} footer={footer}>
      {loaded &&
        (!cards.length ? (
          <View style={styles.empty}>
            <Art
              xml={illustration(
                'notebookEmpty',
                { ...courseBlue, soft: dark ? p.selectBg : courseBlue.soft },
                reward,
                dark ? darkNeutral : lightNeutral,
              )}
              width={248}
            />
            <Text style={[styles.emptyText, { color: p.ink }]}>Finish a lesson to save its formula card here.</Text>
          </View>
        ) : (
          <>
            <View style={styles.tabs}>
              <Text style={[styles.count, { color: p.muted }]}>
                {cards.length} of {total} cards
              </Text>
              {cards.length > 1 && (
                <Pressable accessibilityRole="button" onPress={() => router.push('/notebook-index')} style={styles.contents}>
                  <Text style={[styles.count, { color: p.forceText }]}>Contents</Text>
                </Pressable>
              )}
            </View>
            {item ? (
              <View style={styles.spread}>
                <NoteCard
                  key={item.r.id}
                  lessonId={item.r.id}
                  levelId={item.levelId}
                  title={item.r.title}
                  card={lessons[item.r.id].card}
                  color={levelColors[item.levelId] ?? courseBlue}
                  onFlip={() => setTurned(true)}
                  onReplay={() => router.push(lessonStartHref(item.r.id, 'notebook'))}
                />
                {!turned && <Text style={[styles.hint, { color: p.muted }]}>Tap the card to turn it over.</Text>}
              </View>
            ) : (
              next && (
                <View style={[styles.spread, styles.locked, { borderColor: p.lineStrong }]}>
                  <Art xml={object('lock', soonGrey, reward)} width={64} />
                  <Text style={[styles.emptyText, { color: p.ink }]}>Your next card</Text>
                  <Text style={[styles.hint, { color: p.muted }]}>Finish {next.r.title} to add it to your notebook.</Text>
                </View>
              )
            )}
          </>
        ))}
    </Folio>
  );
}
const styles = StyleSheet.create({
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 18 },
  emptyText: { fontFamily: font.display, fontSize: 23, lineHeight: 29, textAlign: 'center' },
  tabs: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  contents: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  count: { fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 22 },
  spread: { gap: 18 },
  hint: { fontFamily: font.body, fontSize: 16, lineHeight: 23, textAlign: 'center' },
  locked: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 18,
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 24,
  },
});
