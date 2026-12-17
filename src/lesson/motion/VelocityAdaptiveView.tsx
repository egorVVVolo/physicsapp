import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { GraphFig } from '@/content/types';
import { Sheet } from '@/figures/Sheet';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius } from '@/theme/tokens';
import { MainButton } from '@/ui/parts';
import type { ResultStatus } from '@/ui/verdict-copy';
import { Frame } from '../Frame';
import { Body, Prompt, Title } from '../text';
import { ToolButton } from './Controls';

export type PilotField = 'positive' | 'negative' | 'net';
export type PilotDraft = Record<PilotField, string>;
export type AreaChallengeCard = {
  title: string;
  prompt: string;
  graph: GraphFig;
  fields: Record<PilotField, string>;
  hint?: string;
};

export function AdaptiveFrame({ label, onAction, onFull, disabled, children, centered, figure, shownNote, resultStatus }: {
  label: string; onAction: () => void; onFull: () => void; disabled?: boolean; shownNote?: number; resultStatus?: ResultStatus;
  children: ReactNode; centered?: boolean; figure?: GraphFig;
}) {
  const { palette: p } = useTheme();
  const { top, bottom } = useSafeAreaInsets();

  return (
    <View style={[styles.root, { paddingTop: top + 2, paddingBottom: bottom, backgroundColor: p.page }]}>
      <View style={styles.rail}>
        <Text style={[styles.railType, { color: p.muted }]}>Motion practice</Text>
        <Pressable accessibilityRole="button" onPress={onFull} style={({ pressed }) => [styles.exit, { opacity: pressed ? 0.65 : 1 }]}>
          <Text style={[styles.exitType, { color: p.ink }]}>Back to full lesson</Text>
        </Pressable>
      </View>
      <Frame center={centered} fig={figure ? <Sheet fig={figure} n={1} still /> : undefined} stillContent endInView={shownNote}
        footer={<MainButton label={label} onPress={onAction} resultStatus={resultStatus} disabled={disabled} />}>
        {children}
      </Frame>
    </View>
  );
}

const fieldOrder: readonly PilotField[] = ['positive', 'negative', 'net'];

export function AdaptiveQuestion({ card, draft, change, hintUsed, onHint, feedback, onFull, onCheck, disabled }: {
  card: AreaChallengeCard; draft: PilotDraft; change: (field: PilotField, value: string) => void;
  hintUsed: boolean; onHint?: () => void; feedback?: string;
  onFull: () => void; onCheck: () => void; disabled: boolean;
}) {
  const { palette: p } = useTheme();

  return (
    <AdaptiveFrame onFull={onFull} label="Check answers" onAction={onCheck} disabled={disabled}
      figure={card.graph} resultStatus={feedback ? 'invalid' : undefined} shownNote={feedback ? 2 : hintUsed ? 3 : undefined}>
      {/* Give Frame real reading blocks: a narrow phone can separate the graph,
          question and response without shrinking the plot or scrolling a tall form. */}
      <View key="prompt" style={styles.section}>
        <Title>{card.title}</Title>
        <Body style={styles.copy}>{card.prompt}</Body>
      </View>
      <View key="response" style={styles.section}>
        <View style={styles.fields}>
          {fieldOrder.map(field => {
            const label = card.fields[field].replace(/\s*\(m\)$/, '');
            return <View key={field} style={[styles.field, field === 'net' && styles.net]}>
              <Text style={[styles.fieldLabel, { color: p.ink }]}>{label}</Text>
              <View style={[styles.input, { borderColor: p.lineStrong, backgroundColor: p.paper }]}>
                <TextInput value={draft[field]} onChangeText={value => change(field, value)} maxLength={18}
                  accessibilityLabel={`${label} in metres`} autoCapitalize="none" autoCorrect={false} autoComplete="off"
                  style={[styles.entry, { color: p.ink }]} />
                <Text aria-hidden style={[styles.unit, { color: p.muted }]}>m</Text>
              </View>
            </View>;
          })}
        </View>
        {feedback && <Body key="invalid" accessibilityLiveRegion="polite" style={styles.copy}>{feedback}</Body>}
        {!feedback && card.hint && (hintUsed ? <PilotNote key="hint" note={card.hint} /> : onHint && <View key="hint-action" style={styles.alternate}>
          <ToolButton label="Show a hint" onPress={onHint} />
        </View>)}
      </View>
    </AdaptiveFrame>
  );
}

export function PilotNote({ note }: { note: string }) {
  const { palette: p } = useTheme();
  return (
    <View accessibilityLiveRegion="polite" style={[styles.note, { borderColor: p.paperLine, backgroundColor: p.paper }]}>
      <Body style={styles.copy}>{note}</Body>
    </View>
  );
}

export function PilotText({ title, body, alternate }: { title: string; body: readonly string[]; alternate?: { label: string; press: () => void } }) {
  return (
    <View style={styles.section}>
      <Title>{title}</Title>
      {body.map((text, i) => <Body key={i}>{text}</Body>)}
      {alternate && <View style={styles.alternate}><ToolButton label={alternate.label} onPress={alternate.press} /></View>}
    </View>
  );
}

export function PilotOutcome({ title, result, graph, workings, onFinish, matches }: { onFinish: () => void; matches: boolean; title: string; result: string; graph: GraphFig; workings: readonly { title: string; line: string }[] }) {
  const [detail, setDetail] = useState<number>();
  const step = detail === undefined ? undefined : workings[detail];

  return (
    <AdaptiveFrame key={detail ?? 'result'} onFull={onFinish} label="Finish practice" onAction={onFinish} resultStatus={matches ? 'correct' : 'incorrect'}>
      <View accessibilityLiveRegion="polite"><Title>{step?.title ?? title}</Title></View>
      {step ? <>
        <Sheet fig={graph} n={1} still />
        <PilotNote note={step.line} />
      </> : <Prompt>{result}</Prompt>}
      {workings.length > 0 && <View style={styles.alternate}>
        <ToolButton label={detail === undefined ? 'Show the calculation' : detail + 1 < workings.length ? `Next: ${workings[detail + 1].title}` : 'Back to the result'}
          onPress={() => setDetail(value => value === undefined ? 0 : value + 1 < workings.length ? value + 1 : undefined)} />
      </View>}
    </AdaptiveFrame>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  rail: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12,
    alignSelf: 'center', width: '100%', maxWidth: 560, paddingHorizontal: 16 },
  railType: { fontFamily: font.bodyMedium, fontSize: 14 },
  exit: { minHeight: 44, justifyContent: 'center' },
  exitType: { fontFamily: font.bodyMedium, fontSize: 15, textDecorationLine: 'underline' },
  section: { gap: 12 },
  copy: { fontSize: 17, lineHeight: 24 },
  fields: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  field: { flexGrow: 1, flexBasis: 105, gap: 5 },
  net: { flexBasis: '100%' },
  fieldLabel: { fontFamily: font.bodyMedium, fontSize: 15 },
  input: { flexDirection: 'row', alignItems: 'center', minHeight: 46, borderWidth: 1, borderRadius: radius.m },
  entry: { flex: 1, minWidth: 40, minHeight: 46, paddingHorizontal: 12, fontFamily: font.mono, fontSize: 19 },
  unit: { paddingRight: 12, fontFamily: font.bodyMedium, fontSize: 15 },
  alternate: { alignItems: 'flex-start' },
  note: { padding: 12, borderWidth: 1, borderRadius: radius.m },
});
