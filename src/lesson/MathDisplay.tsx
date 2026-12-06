import { Platform, StyleSheet, Text, View, useWindowDimensions, type TextStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { keepUnits } from '@/content/units';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import type { MathAtom, MathExpression, MathInline, MathTerm } from './math';

type Props = {
  expression: MathExpression;
  /** A natural reading of the whole expression, including grouping, signs and SI units. */
  spoken: string;
  compact?: boolean;
};

type Drawing = { ink: string; size: number; scale: number };

function glyph({ ink, size }: Drawing, italic = false, tight = false): TextStyle {
  return {
    color: ink,
    fontFamily: italic ? font.italic : font.bodySemi,
    fontSize: size,
    lineHeight: Math.ceil(size * (tight ? 1.04 : 1.28)),
    includeFontPadding: false,
  };
}

function Atom({ value, drawing }: { value: MathAtom; drawing: Drawing }) {
  if (typeof value === 'string') return <Text style={glyph(drawing)}>{keepUnits(value)}</Text>;
  if (value.kind === 'root') {
    const stem = Math.ceil(drawing.size * .67 * drawing.scale);
    return <View style={styles.radical} testID="math-radical">
      <View style={[styles.radicalStem, { width: stem }]}>
        <Svg width="100%" height="100%" viewBox="0 0 15 34" preserveAspectRatio="none">
          <Path d="M1 18L4 16.5 7.3 29.5 13.1 0.75H15" stroke={drawing.ink} fill="none" strokeWidth={1.5} strokeLinejoin="round" />
        </Svg>
      </View>
      <View style={[styles.radicand, { marginLeft: stem - 1, borderTopColor: drawing.ink }]} testID="math-radicand">
        <Inline value={value.radicand} drawing={drawing} />
      </View>
    </View>;
  }
  if (!value.below && !value.above) return <Text style={glyph(drawing, value.italic)}>{value.base}</Text>;

  const script = { ...drawing, size: drawing.size * 0.66 };
  const lower = value.above ? 'space-between' : 'flex-end';
  return (
    <View style={styles.script} testID="math-script">
      <Text style={glyph(drawing, value.italic)}>{value.base}</Text>
      <View style={{ minHeight: Math.ceil(drawing.size * 1.29 * drawing.scale), justifyContent: value.below ? lower : 'flex-start' }}>
        {value.above && <Text testID="math-superscript" style={glyph(script, false, true)}>{value.above}</Text>}
        {value.below && <Text testID="math-subscript" style={glyph(script, value.italic, true)}>{value.below}</Text>}
      </View>
    </View>
  );
}

function Inline({ value, drawing }: { value: MathInline; drawing: Drawing }) {
  if (typeof value === 'string') return <Atom value={value} drawing={drawing} />;
  return <View style={styles.inline}>{value.map((term, i) => <Atom key={i} value={term} drawing={drawing} />)}</View>;
}

function Term({ value, drawing }: { value: MathTerm; drawing: Drawing }) {
  if (typeof value === 'string' || value.kind !== 'fraction') return <Atom value={value} drawing={drawing} />;
  const part = { ...drawing, size: drawing.size * .85 };
  return <View style={styles.fraction} testID="math-fraction">
    <View style={styles.part} testID="math-numerator"><Inline value={value.numerator} drawing={part} /></View>
    <View style={[styles.rule, { backgroundColor: drawing.ink }]} testID="math-rule" />
    <View style={styles.part} testID="math-denominator"><Inline value={value.denominator} drawing={part} /></View>
  </View>;
}

/** Native layout and fonts: the same equation is selectable by assistive technology as one meaningful sentence. */
export function MathDisplay({ expression, spoken, compact }: Props) {
  const { palette: p } = useTheme();
  const { fontScale } = useWindowDimensions();
  const drawing = { ink: p.ink, size: compact ? 22 : 25, scale: fontScale };
  return (
    <View accessible role={Platform.OS === 'web' ? 'math' : undefined}
      accessibilityRole={Platform.OS === 'web' ? undefined : 'text'} accessibilityLabel={spoken}>
      <View style={styles.line} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {expression.map((group, i) => (
          <View key={i} style={styles.group}>
            {group.map((value, j) => <Term key={j} value={value} drawing={drawing} />)}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8, rowGap: 4, maxWidth: '100%' },
  group: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 5, maxWidth: '100%', flexShrink: 1 },
  inline: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', maxWidth: '100%' },
  script: { flexDirection: 'row', alignItems: 'center' },
  fraction: { alignItems: 'center', gap: 1, maxWidth: '100%', flexShrink: 1 },
  part: { alignItems: 'center', maxWidth: '100%', paddingHorizontal: 3 },
  rule: { height: 1.5, alignSelf: 'stretch' },
  radical: { maxWidth: '100%', flexShrink: 1 },
  radicalStem: { position: 'absolute', top: 0, bottom: 0, left: 0 },
  radicand: { borderTopWidth: 1.5, paddingLeft: 2, paddingRight: 1 },
});
