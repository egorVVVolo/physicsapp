import { useState, useSyncExternalStore } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { uiIcon } from '@/art/uiIcons';
import { keepUnits } from '@/content/units';
import { MathDisplay } from '@/lesson/MathDisplay';
import { fraction } from '@/lesson/math';
import { TopicDisc } from '@/map/TopicDisc';
import { findExample, formulaTopics, type FormulaEntry } from '@/notebook/formulas';
import { useTheme } from '@/theme/ThemeContext';
import { font, levelColors } from '@/theme/tokens';
import { Art } from '@/ui/Art';
import { FeedbackAnnouncement } from '@/ui/AnswerFeedbackPanel';
import { feedback } from '@/ui/feedback';
import { Folio, PageTurn, useLeafSize } from '@/ui/Folio';
import { MainButton, Mark, OptionCard, OptionList, useVerdictLock } from '@/ui/parts';

// Expo serves the same static HTML for every query. Match it during hydration;
// subsequent client-side visits can show the requested page immediately.
const noUpdates = () => () => {};

// Each depth has its own Back destination, even when opened from a bookmark.
// Turning pages within a topic replaces only the example, not the parent list.
export default function Formulas() {
  const { card, topic, example } = useLocalSearchParams<{ card?: string; topic?: string; example?: string }>();
  const { palette: p } = useTheme();
  const hydrated = useSyncExternalStore(noUpdates, () => true, () => false);
  const origin = typeof card === 'string' ? { card } : {};
  const link = (params: { topic?: string; example?: string } = {}) =>
    ({ pathname: '/formulas', params: { ...origin, ...params } }) as const;
  const found = hydrated && findExample(example);
  if (found) {
    const { entry, index, topic: section } = found;
    return (
      <Folio title={entry.name} back={() => router.canGoBack() ? router.back() : router.replace(link({ topic: section.id }))}
        footer={<PageTurn index={index} count={section.entries.length} noun="Formula"
          onChange={i => router.setParams({ example: section.entries[i].id })} />}>
        <Example key={entry.id} entry={entry} levelId={section.id} />
      </Folio>
    );
  }
  const section = hydrated && formulaTopics.find(item => item.id === topic);
  if (section) {
    return (
      <Folio title={section.title} back={() => router.canGoBack() ? router.back() : router.replace(link())}>
        <View>
          {section.entries.map(item => (
            <GuideLink key={item.id} title={item.name} entry={item}
              onPress={() => router.push(link({ example: item.id }))} />
          ))}
        </View>
      </Folio>
    );
  }
  return (
    <Folio title="Unit 1 formulas" back={() => router.canGoBack() ? router.back() : router.replace({ pathname: '/notebook', params: origin })}>
      <Text style={[s.rule, { color: p.muted }]}>Try a question or see the working. Your marks stay the same.</Text>
      <View>
        {formulaTopics.map(item => (
          <GuideLink key={item.id} title={item.title} levelId={item.id}
            onPress={() => router.push(link({ topic: item.id }))} />
        ))}
      </View>
    </Folio>
  );
}

function GuideLink({ title, levelId, entry, onPress }: {
  title: string; levelId?: string; entry?: FormulaEntry; onPress: () => void;
}) {
  const { palette: p, level } = useTheme();
  const { short } = useLeafSize();
  const [lhs, top, bottom] = entry?.equation ?? [];
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityHint={entry?.spoken}
      onPress={onPress} style={({ pressed }) => [s.row, {
        borderTopColor: p.line, minHeight: short ? 60 : 80, opacity: pressed ? 0.6 : 1,
      }]}>
      {levelId && <TopicDisc tone={level(levelColors[levelId])} />}
      <View style={s.label}>
        <Text style={[s.name, { color: p.ink }]}>{title}</Text>
        {entry && <Text style={[s.inline, { color: p.muted }]}>{lhs} = {top}{bottom ? ' ÷ ' + bottom : ''}</Text>}
      </View>
      <Art xml={uiIcon('forward')} width={18} color={p.muted} />
    </Pressable>
  );
}

// Keep prefixes and litres with their values as well as the base SI units.
function withUnits(text: string) {
  return keepUnits(text).replace(/(\d) (?=(?:[MG]Pa|L)\b)/g, '$1\u00a0');
}

function Example({ entry, levelId }: { entry: FormulaEntry; levelId: string }) {
  const { palette: p, level } = useTheme();
  const { short } = useLeafSize();
  const tone = level(levelColors[levelId]);
  const [selected, setSelected] = useState<number>();
  const [shown, setShown] = useState(false);
  // A second tap must neither erase a fresh verdict nor reveal the answer on retry.
  const checking = useVerdictLock(shown);
  const resetting = useVerdictLock(!shown && selected === undefined);
  const correct = selected === entry.correct;
  const result = selected === undefined ? 'Worked example' : correct ? 'Correct' : 'Not quite';
  const [lhs, top, bottom] = entry.equation;
  const action = () => {
    if (shown) {
      setSelected(undefined);
      setShown(false);
      return;
    }
    if (selected === undefined) feedback.reveal();
    else if (correct) feedback.right();
    else feedback.wrong();
    setShown(true);
  };
  return (
    <View style={[s.example, { gap: short ? 9 : 22 }]}>
      <View style={[s.math, { backgroundColor: tone.soft, paddingVertical: short ? 8 : 24 }]}>
        <MathDisplay spoken={entry.spoken} expression={[[lhs, '=', bottom ? fraction(top, bottom) : top]]} />
      </View>
      <Text style={[s.rule, { color: p.muted }]}>{withUnits(entry.rule)}</Text>
      <View style={[s.problem, { gap: short ? 9 : 18, borderTopColor: p.line, paddingTop: short ? 9 : 20 }]}>
        <Text style={[s.question, { color: p.ink }]}>{withUnits(entry.question)}</Text>
        {shown ? (
          <View style={s.solution}>
            <FeedbackAnnouncement message={result + '. ' + entry.working + '. ' + entry.trap} />
            <View style={s.result}>
              {selected !== undefined && <Mark kind={correct ? 'ok' : 'bad'} size={18} color={correct ? p.okText : p.badText} />}
              <Text accessibilityRole="header" style={[s.name, { color: p.ink }]}>{result}</Text>
            </View>
            <Text style={[s.working, { color: p.ink }]}>{withUnits(entry.working)}</Text>
            <Text style={[s.rule, { color: p.muted }]}>{withUnits(entry.trap)}</Text>
          </View>
        ) : (
          <OptionList grid>
            {entry.options.map((option, i) => <OptionCard key={option} compact label={option}
              state={selected === i ? 'selected' : 'idle'} onPress={() => { feedback.pick(); setSelected(i); }} />)}
          </OptionList>
        )}
      </View>
      <MainButton label={shown ? 'Try again' : selected === undefined ? 'Show working' : 'Check answer'}
        disabled={checking || resetting} keepToneWhenDisabled onPress={action} />
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', borderTopWidth: StyleSheet.hairlineWidth, gap: 12, paddingVertical: 9 },
  label: { flex: 1, gap: 2 },
  name: { fontFamily: font.bodySemi, fontSize: 18, lineHeight: 23 },
  inline: { fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 22 },
  example: { flexGrow: 1 },
  math: { alignItems: 'center', justifyContent: 'center', borderRadius: 16, paddingHorizontal: 10 },
  rule: { fontFamily: font.body, fontSize: 17, lineHeight: 23 },
  problem: { flexGrow: 1, borderTopWidth: StyleSheet.hairlineWidth },
  question: { fontFamily: font.bodySemi, fontSize: 19, lineHeight: 25 },
  solution: { gap: 4 },
  result: { flexDirection: 'row', gap: 7, alignItems: 'center' },
  working: { fontFamily: font.bodySemi, fontSize: 18, lineHeight: 24 },
});
