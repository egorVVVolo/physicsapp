import { useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { evaluateGateFormula, gateEquations, type FormulaValues, type GateEquation, type Quantity } from '@/physics/braking-formula';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { LessonRadio } from '@/ui/LessonRadio';
import { MathDisplay } from '../MathDisplay';
import { fraction, power, root, type MathExpression } from '../math';
import { Body, Instruction } from '../text';
import { ToolButton } from './Controls';

export const brakingEquationDisplay: Record<GateEquation, { spoken: string; expression: MathExpression }> = {
  acceleration: { spoken: 'v equals u plus a times t', expression: [['v = u + at']] },
  distance: { spoken: 'v equals square root of u squared plus two a times displacement',
    expression: [['v = ', root([power('u', '2'), ' + 2aΔx'])]] },
  mean: { spoken: 'v equals twice displacement over time minus u',
    expression: [['v = ', fraction('2Δx', 't'), ' − u']] },
};
const quantities: Record<Quantity, { label: string; symbol: string; unit: string }> = {
  u: { label: 'Initial velocity', symbol: 'u', unit: 'm/s' },
  a: { label: 'Acceleration', symbol: 'a', unit: 'm/s²' },
  s: { label: 'Displacement', symbol: 'Δx', unit: 'm' },
  t: { label: 'Time', symbol: 't', unit: 's' },
};

type Draft = { equation?: GateEquation; values: FormulaValues };
export type BrakingFormulaDraft = Draft;

export function BrakingFormula({ draft, onChange, onCalculate }: {
  draft: Draft; onChange: (draft: Draft) => void; onCalculate: (value: string) => void;
}) {
  const { palette: p } = useTheme();
  const { equation: selected, values } = draft;
  const [message, setMessage] = useState('');
  function edit(key: Quantity, text: string) {
    onChange({ ...draft, values: { ...values, [key]: text } });
    setMessage('');
  }
  function calculate() {
    if (!selected) return;
    Keyboard.dismiss();
    const evaluation = evaluateGateFormula(selected, values);
    if (evaluation.kind !== 'result') {
      setMessage(evaluation.kind === 'incomplete' ? 'Enter a number in every field.' : evaluation.kind === 'zero-denominator'
        ? 'This expression divides by zero.' : 'This expression does not give a real number. Check your entries.');
      return;
    }
    onCalculate(evaluation.rounded);

  }

  return <View style={[styles.paper, { backgroundColor: p.paper, borderColor: p.line }]} testID="braking-formula">
      {!selected ? <>
        <Instruction>Choose an equation</Instruction>
        <View accessibilityRole="radiogroup" style={styles.stack}>
          {gateEquations.map(({ id }) => <LessonRadio key={id}
            accessibilityLabel={brakingEquationDisplay[id].spoken} accessibilityState={{ checked: false }}
            onPress={() => { onChange({ ...draft, equation: id }); setMessage(''); }}
            style={({ pressed }) => [styles.choice, { borderColor: p.lineStrong, backgroundColor: pressed ? p.selectBg : p.page }]}>
            <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <MathDisplay {...brakingEquationDisplay[id]} compact />
            </View>
          </LessonRadio>)}
        </View>
      </> : <>
        <MathDisplay {...brakingEquationDisplay[selected]} compact />
        <View style={styles.stack}>
          {gateEquations.find(e => e.id === selected)!.needs.map(key => {
            const { label, symbol, unit } = quantities[key];
            const value = values[key] ?? '';
            return <View key={key} style={[styles.row, { borderColor: p.lineStrong, backgroundColor: p.page }]}>
              <Text style={[styles.symbol, { color: p.ink }]}>{symbol}</Text>
              <TextInput value={value} onChangeText={text => edit(key, text.slice(0, 14))}
                accessibilityLabel={label + ' in ' + unit} keyboardType="decimal-pad" maxLength={14}
                autoCorrect={false} selectTextOnFocus style={[styles.input, { color: p.ink }]} />
              <Text style={[styles.unit, { color: p.muted }]}>{unit}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={'Toggle sign for ' + label.toLowerCase()}
                onPress={() => edit(key, /^[-−]/.test(value) ? value.slice(1) : '-' + value.replace(/^\+/, ''))}
                style={({ pressed }) => [styles.sign, { backgroundColor: pressed ? p.selectBg : p.paper, borderLeftColor: p.lineStrong }]}>
                <Text style={[styles.symbol, { color: p.ink }]}>±</Text>
              </Pressable>
            </View>;
          })}
        </View>
        <View style={styles.actions}>
          <ToolButton label="Calculate" onPress={calculate} />
          <ToolButton label="Change equation" onPress={() => { onChange({ values }); setMessage(''); }} />
        </View>
        {!!message && <Body style={[styles.message, { color: p.ink }]} accessibilityLiveRegion="polite">{message}</Body>}
      </>}
  </View>;
}

const styles = StyleSheet.create({
  stack: { gap: 8 },
  paper: { gap: 10, padding: 10, borderWidth: 1, borderRadius: 16 },
  choice: { minHeight: 50, borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 46, borderWidth: 1, borderRadius: 9, paddingLeft: 10, gap: 8 },
  symbol: { fontFamily: font.bodySemi, fontSize: 19 },
  unit: { fontFamily: font.bodyMedium, fontSize: 16 },
  input: { flex: 1, minWidth: 0, minHeight: 44, paddingVertical: 8, fontFamily: font.bodySemi, fontSize: 18 },
  sign: { minWidth: 44, minHeight: 44, alignSelf: 'stretch', borderTopRightRadius: 8, borderBottomRightRadius: 8, borderLeftWidth: 1, justifyContent: 'center', alignItems: 'center' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  message: { fontSize: 16, lineHeight: 22 },
});
