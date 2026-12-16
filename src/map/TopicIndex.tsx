// A short index, not six extra course cards. A locked topic is still a valid
// destination: the map, not this list, decides whether a lesson can start.
import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { uiIcon } from '@/art/uiIcons';
import { CONTENT_MAX } from '@/lesson/Frame';
import { fitPhonePages, pageOfBlock } from '@/lesson/page-fit';
import type { CourseState } from '@/session/useCourseState';
import { useTheme } from '@/theme/ThemeContext';
import { font, levelColors, touch } from '@/theme/tokens';
import { Art } from '@/ui/Art';
import { PageTurn } from '@/ui/Folio';
import { TopicDisc } from './TopicDisc';
import { courseTopics } from './courseTopics';

type Props = {
  state: CourseState;
  selected?: string;
  onBrowse: (id: string) => void;
  onSelect: (id: string) => void;
  onBack: () => void;
};

export function TopicIndex({ state, selected, onBrowse, onSelect, onBack }: Props) {
  const { palette: p, level } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const wide = Platform.OS === 'web' && width >= 880;
  const { finished, started, loaded } = state;
  const { rows } = courseTopics(finished, started);
  const [space, setSpace] = useState(0);
  const [sizes, setSizes] = useState<Record<string, number>>({});
  // Size real rows (including wrapped text), then only charge for page
  // controls when necessary. Retain an ID, not a stale page after a resize.
  const pages = fitPhonePages(rows.map(row => ({ height: sizes[row.id] ?? 0 })), space, 0, 56);
  const index = pageOfBlock(pages, rows.findIndex(row => row.id === selected));
  const { from, to } = pages[index];
  const measured = space > 0 && rows.every(row => sizes[row.id] > 0);
  return (
    <View style={[styles.page, { paddingTop: insets.top + 8, backgroundColor: p.page }]}>
      <View style={styles.column}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" accessibilityLabel="Back to Learn" onPress={onBack}
            style={({ pressed }) => [styles.back, { opacity: pressed ? 0.6 : 1 }]}>
            <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <Art xml={uiIcon('back')} width={24} color={p.ink} />
            </View>
          </Pressable>
          <Text accessibilityRole="header" style={[styles.title, wide && styles.titleWide, { color: p.ink }]}>Topics</Text>
        </View>
        <View style={styles.room} onLayout={e => setSpace(e.nativeEvent.layout.height)}>
          {loaded && (
            <ScrollView bounces={false} alwaysBounceVertical={false} style={styles.room}>
              {rows.map(({ id, title, status, unlockBy }, i) => {
                const active = measured && i >= from && i < to;
                const tone = level(levelColors[id]);
                return (
                  <View key={id} style={!active && styles.hidden} aria-hidden={!active}
                    accessibilityElementsHidden={!active} importantForAccessibility={active ? 'auto' : 'no-hide-descendants'}>
                    <Pressable
                      disabled={!active}
                      tabIndex={active ? 0 : -1}
                      accessibilityRole="button"
                      accessibilityLabel={`${title}, ${status}`}
                      accessibilityHint={unlockBy ? `Preview on the map. Finish ${unlockBy} to unlock.` : 'View on the course map.'}
                      onPress={() => onSelect(id)}
                      onLayout={({ nativeEvent: { layout: { height } } }) => {
                        if (height > 0) setSizes(s => s[id] === height ? s : { ...s, [id]: height });
                      }}
                      style={({ pressed }) => ({ backgroundColor: pressed ? tone.soft : p.page })}
                    >
                      <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
                        style={[styles.row, { borderTopColor: p.line }]}>
                        <TopicDisc tone={tone} />
                        <View style={styles.details}>
                          <Text style={[styles.topic, wide && styles.topicWide, { color: p.ink }]}>{title}</Text>
                          <View style={styles.status}>
                            {!!unlockBy && <Art xml={uiIcon('lock')} width={15} color={p.muted} />}
                            <Text style={[styles.meta, wide && styles.metaWide, { color: p.muted }]}>{unlockBy ? `Finish ${unlockBy} first` : status}</Text>
                          </View>
                        </View>
                        <Art xml={uiIcon('forward')} width={18} color={p.muted} />
                      </View>
                    </Pressable>
                  </View>
                );
              })}
            </ScrollView>
          )}
          {measured && <PageTurn index={index} count={pages.length} onChange={next => onBrowse(rows[pages[next].from].id)} />}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, paddingHorizontal: 20, paddingBottom: 8 },
  column: { flex: 1, width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 14 },
  back: { width: touch, height: touch, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontFamily: font.display, fontSize: 32, lineHeight: 38 },
  room: { flex: 1 },
  hidden: { height: 0, overflow: 'hidden' },
  row: { minHeight: 82, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, borderTopWidth: StyleSheet.hairlineWidth },
  details: { flex: 1, gap: 2 },
  topic: { fontFamily: font.displaySemi, fontSize: 20, lineHeight: 25 },
  titleWide: { fontSize: 40, lineHeight: 46 },
  topicWide: { fontSize: 24, lineHeight: 30 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  meta: { flexShrink: 1, fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 21 },
  metaWide: { fontSize: 18, lineHeight: 24 },
});
