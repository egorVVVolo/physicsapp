// A quiet, compact evidence strip. Children own their physical geometry;
// the same neutral surface works for drawings, values and high-type fallback.
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { keepUnits } from '@/content/units';
import { useTheme } from '@/theme/ThemeContext';
import { font, levelPalette, motionTrace, radius } from '@/theme/tokens';

type Tone = 'blue' | 'mint' | 'amber' | 'neutral';
export type EvidenceRow = { label: string; value: string; tone?: Tone };

export function EvidencePlate({ summary, children }: { summary?: string; children: ReactNode }) {
  const { palette: p } = useTheme();
  return (
    <View testID="prediction-evidence" accessible={summary ? true : undefined}
      accessibilityRole={summary ? 'image' : undefined} accessibilityLabel={summary}
      style={[styles.plate, { backgroundColor: p.paper }]}>
      {children}
    </View>
  );
}

function keepMeasure(text: string) {
  // These rows are authored outside keepUnitsIn's lesson collection. Honor the
  // same line breaks, plus scaled pressure and compact per-second units.
  return keepUnits(text).replace(/(\d) (?=[MG]Pa\b)/g, '$1\u00A0').replace(/\/(?=[sh]\b)/g, '/\u2060');
}

export function EvidenceRows({ rows }: { rows: readonly EvidenceRow[] }) {
  const { palette: p, dark, level } = useTheme();
  const trace = dark ? motionTrace.dark : motionTrace.light;
  const colours = { blue: p.forceText, mint: trace.teal.edge, amber: level(levelPalette.energy).text, neutral: p.muted };
  return (
    <View style={styles.rows}>
      {rows.map(({ label, value, tone = 'neutral' }) => (
        <Text key={label + ':' + value} style={[styles.value, { color: p.ink }]}>
          {label ? <Text style={[styles.label, { color: colours[tone] }]}>{keepMeasure(label) + ': '}</Text> : null}
          {keepMeasure(value)}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  plate: { width: '100%', minWidth: 0, borderRadius: radius.m },
  rows: { paddingHorizontal: 12, paddingVertical: 7, gap: 2 },
  label: { fontFamily: font.bodySemi },
  value: { fontFamily: font.bodyMedium, fontSize: 17, lineHeight: 23 },
});
