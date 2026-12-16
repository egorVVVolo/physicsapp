// A short index, not six extra course cards. A locked topic is still a valid
// destination: the map, not this list, decides whether a lesson can start.
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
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
import { searchLessons } from './lessonSearch';
import { courseTopics } from './courseTopics';

type Props = {
  state: CourseState;
  selected?: string;
  fromMap?: boolean;
  onLesson?: (id: string) => void;
  onBrowse: (id: string) => void;
  onSelect: (id: string) => void;
  onBack: () => void;
};

export function TopicIndex({ state, selected, fromMap, onLesson, onBrowse, onSelect, onBack }: Props) {
  const { palette: p, level } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const compact = !!onLesson && height - insets.top < 435;
  const wide = Platform.OS === 'web' && width >= 880;
  const { finished, started, loaded } = state;
  const field = useRef<ComponentRef<typeof TextInput>>(null);
  const first = useRef<ComponentRef<typeof Pressable>>(null);
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<string>();
  const [focused, setFocused] = useState(false);
  const searching = !!query.trim();
  const rows = searching ? searchLessons(query, finished, started)
    : courseTopics(finished, started).rows.map(row => ({ ...row, levelId: row.id }));
  const edit = (value: string) => { setQuery(value); setResult(undefined); };
  useEffect(() => {
    // Don't cover the topic list with a software keyboard on entry.
    if (Platform.OS === 'web' && window.matchMedia('(pointer: fine)').matches) field.current?.focus();
  }, []);
  const [space, setSpace] = useState(0);
  const [sizes, setSizes] = useState<Record<string, number>>({});
  // Size real rows (including wrapped text), then only charge for page
  // controls when necessary. Retain an ID, not a stale page after a resize.
  const pages = fitPhonePages(rows.map(row => ({ height: sizes[row.id] ?? 0 })), compact ? Infinity : space, 0, 56);
  const index = pageOfBlock(pages, rows.findIndex(row => row.id === (searching ? result : selected)));
  const { from, to } = pages[index];
  const measured = space > 0 && rows.every(row => sizes[row.id] > 0);
  return (
    <View style={[styles.page, { paddingTop: insets.top + 8, backgroundColor: p.page }]}>
      <View style={styles.column}>
        <View style={compact && styles.compact}>
          <View style={styles.header}>
            <Pressable accessibilityRole="button" accessibilityLabel={fromMap ? 'Back to lesson map' : 'Back to Learn'} onPress={onBack}
              style={({ pressed }) => [styles.back, { opacity: pressed ? 0.6 : 1 }]}>
              <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                <Art xml={uiIcon('back')} width={24} color={p.ink} />
              </View>
            </Pressable>
            {!compact && <Text accessibilityRole="header" style={[styles.title, wide && styles.titleWide, { color: p.ink }]}>Topics</Text>}
          </View>
          {!!onLesson && (
            <View style={[styles.search, compact && styles.room, { backgroundColor: p.paper, borderColor: focused ? p.select : p.paper }]}>
              <TextInput ref={field} accessibilityLabel="Search lessons" placeholder={compact ? 'Search' : 'Search lessons'} placeholderTextColor={p.muted}
                value={query} onChangeText={edit} autoCorrect={false} autoCapitalize="none" autoComplete="off"
                onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} returnKeyType="search"
                blurOnSubmit={rows.length > 0}
                onKeyPress={e => {
                  // RN Web text fields stop propagation before Learn's window handler.
                  if (Platform.OS !== 'web' || e.nativeEvent.key !== 'Escape') return;
                  if (e.nativeEvent instanceof KeyboardEvent && (e.nativeEvent.isComposing || e.nativeEvent.repeat)) return;
                  e.preventDefault();
                  onBack();
                }}
                onSubmitEditing={() => {
                  if (searching && rows.length === 1) onLesson(rows[0].id);
                  else if (rows.length) first.current?.focus();
                }}
                style={[styles.input, wide && styles.inputWide, { color: p.ink }]} />
              {!!query && <Pressable accessibilityRole="button" accessibilityLabel="Clear search"
                onPress={() => { edit(''); field.current?.focus(); }}
                style={({ pressed }) => [styles.clear, { opacity: pressed ? 0.6 : 1 }]}>
                <Art xml={uiIcon('close')} width={20} color={p.ink} />
              </Pressable>}
            </View>
          )}
        </View>
        <Text accessibilityLiveRegion="polite" style={styles.announce}>
          {searching && (rows.length === 1 ? '1 lesson found' : rows.length + ' lessons found')}
        </Text>
        <View style={styles.room} onLayout={e => setSpace(e.nativeEvent.layout.height)}>
          {loaded && (
            <ScrollView keyboardShouldPersistTaps="handled" bounces={false} alwaysBounceVertical={false} style={styles.room}>
              {!rows.length && <View style={styles.empty}>
                <Text style={[styles.topic, wide && styles.topicWide, { color: p.ink }]}>No lessons found</Text>
                <Text style={[styles.meta, wide && styles.metaWide, { color: p.muted }]}>Try a shorter word, like “graph”.</Text>
              </View>}
              {rows.map(({ id, levelId, title, status, unlockBy }, i) => {
                const active = measured && i >= from && i < to;
                const tone = level(levelColors[levelId]);
                return (
                  <View key={id} style={!active && styles.hidden} aria-hidden={!active}
                    accessibilityElementsHidden={!active} importantForAccessibility={active ? 'auto' : 'no-hide-descendants'}>
                    <Pressable
                      ref={active && i === from ? first : undefined}
                      disabled={!active}
                      tabIndex={active ? 0 : -1}
                      accessibilityRole="button"
                      accessibilityLabel={`${title}, ${status}`}
                      accessibilityHint={unlockBy ? `Preview on the map. Finish ${unlockBy} to unlock.` : 'View on the course map.'}
                      onPress={() => searching ? onLesson?.(id) : onSelect(id)}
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
                            <Text style={[styles.meta, wide && styles.metaWide, { color: p.muted }]}>{!searching && unlockBy ? `Finish ${unlockBy} first` : status}</Text>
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
          {measured && <PageTurn index={index} count={pages.length} onChange={next => (searching ? setResult : onBrowse)(rows[pages[next].from].id)} />}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, paddingHorizontal: 20, paddingBottom: 8 },
  column: { flex: 1, width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center' },
  compact: { flexDirection: 'row', alignItems: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 8 },
  back: { width: touch, height: touch, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontFamily: font.display, fontSize: 32, lineHeight: 38 },
  search: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, borderWidth: 2, marginBottom: 10 },
  input: { outlineWidth: 0, flex: 1, minWidth: 0, minHeight: touch, paddingHorizontal: 12, paddingVertical: 6, fontFamily: font.bodyMedium, fontSize: 18 },
  inputWide: { fontSize: 20 },
  clear: { width: touch, height: touch, justifyContent: 'center', alignItems: 'center' },
  announce: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', opacity: 0 },
  empty: { gap: 6, paddingVertical: 14 },
  room: { flex: 1 },
  hidden: { height: 0, overflow: 'hidden' },
  row: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, borderTopWidth: StyleSheet.hairlineWidth },
  details: { flex: 1, gap: 2 },
  topic: { fontFamily: font.displaySemi, fontSize: 20, lineHeight: 25 },
  titleWide: { fontSize: 40, lineHeight: 52 },
  topicWide: { fontSize: 24, lineHeight: 30 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  meta: { flexShrink: 1, fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 21 },
  metaWide: { fontSize: 18, lineHeight: 24 },
});
