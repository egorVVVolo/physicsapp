// Text styles of the lesson: reading text is large and calm, titles are Space Grotesk.
import { StyleSheet, Text, View, type TextProps } from 'react-native';
import { readingUnits } from '@/content/units';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { splitFormula } from './formula';
import { fraction, variable } from './math';
import { useLessonType } from './reading';
import { MathDisplay } from './MathDisplay';

export { splitFormula };

export function Title({ children }: { children: string }) {
  const { palette: p } = useTheme();
  const desk = useLessonType();
  return <Text accessibilityRole="header" style={[t.title, desk?.title, { color: p.ink }]}>{readingUnits(children)}</Text>;
}

/** Reading text. Words wrapped in **double stars** are the key words of the screen and are set in bold. */
export function Body({ children, style, ...rest }: TextProps & { children: string }) {
  const { palette: p } = useTheme();
  const desk = useLessonType();
  return (
    <Text {...rest} style={[t.body, desk?.body, { color: p.ink }, style]}>
      {readingUnits(children).split('**').map((part, i) => (i % 2 === 1 ? <Text key={i} style={t.key}>{part}</Text> : part))}
    </Text>
  );
}

/** The question itself: the first thing to read on a question screen. */
export function Prompt({ children, compact, live }: {
  children: string; compact?: boolean; live?: TextProps['accessibilityLiveRegion'];
}) {
  const { palette: p } = useTheme();
  const desk = useLessonType();
  return <Text accessibilityRole="header" accessibilityLiveRegion={live} style={[t.prompt, desk?.prompt, compact && t.promptCompact, { color: p.ink }]}>{readingUnits(children)}</Text>;
}

/** How to answer ("Tap …", "Drag …"): one quiet line. */
export function Instruction({ children }: { children: string }) {
  const { palette: p } = useTheme();
  const desk = useLessonType();
  return <Text style={[t.instruction, desk?.cue, { color: p.muted }]}>{readingUnits(children)}</Text>;
}

/** The key term is the heading. Keep it with its meaning and the formula it introduces.
 * A formula at the start of the text gets a line of its own. */
export function TermCard({ term, text }: { term: string; text: string }) {
  const { palette: p } = useTheme();
  const desk = useLessonType();
  const { formula, rest } = splitFormula(text);
  // Only this authored card has opted in; other definition prefixes still use their original typography.
  const fieldStrength = term === 'Gravitational field strength' && formula === 'g = F / m';
  return (
    <View style={t.card}>
      <Text accessibilityRole="header" accessibilityLabel={`Definition: ${term}`} style={[t.term, desk?.term, { color: p.ink }]}>{term}</Text>
      {fieldStrength ? <MathDisplay compact
        expression={[[variable('g'), '=', fraction([variable('F')], [variable('m')])]]}
        spoken="Gravitational field strength equals gravitational force divided by mass."/>
        : formula && <Text style={[t.formula, desk?.term, { color: p.ink }]}>{formula}</Text>}
      {rest !== '' && <Text style={[t.cardText, desk?.body, { color: p.ink }]}>{rest}</Text>}
    </View>
  );
}

const t = StyleSheet.create({
  title: { fontFamily: font.display, fontSize: 32, lineHeight: 38, letterSpacing: -0.4 },
  body: { fontFamily: font.body, fontSize: 19, lineHeight: 28 },
  prompt: { fontFamily: font.displaySemi, fontSize: 22, lineHeight: 29, letterSpacing: -0.1 },
  promptCompact: { fontSize: 20, lineHeight: 24 },
  key: { fontFamily: font.bodyBold },
  instruction: { fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 23, marginTop: -4 },
  card: { paddingVertical: 10, gap: 8 },
  term: { fontFamily: font.display, fontSize: 24, lineHeight: 29, letterSpacing: -0.3 },
  formula: { fontFamily: font.display, fontSize: 24, lineHeight: 32 },
  cardText: { fontFamily: font.body, fontSize: 18, lineHeight: 26 },
});
