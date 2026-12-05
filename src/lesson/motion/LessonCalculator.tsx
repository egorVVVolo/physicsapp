import { useState } from 'react';
import { Keyboard, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { useReducedMotionPref } from '@/ui/motion';
import { MainButton } from '@/ui/parts';
import { calculate } from '../calculator';
import { ToolButton } from './Controls';

const keypad = [
  ['AC', '(', ')', '⌫'],
  ['7', '8', '9', '÷'],
  ['4', '5', '6', '×'],
  ['1', '2', '3', '−'],
  ['0', '.', '=', '+'],
];
const names: Record<string, string> = {
  AC: 'Clear', '(': 'Open bracket', ')': 'Close bracket', '⌫': 'Delete last character',
  '÷': 'Divide', '×': 'Multiply', '−': 'Subtract', '+': 'Add', '.': 'Decimal point', '=': 'Equals',
};

export function LessonCalculator({ onUseResult }: { onUseResult: (value: string) => void }) {
  const { palette: p } = useTheme();
  const reduced = useReducedMotionPref();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [expression, setExpression] = useState('');
  const [result, setResult] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  function press(key: string) {
    if (key === '=') {
      const value = calculate(expression);
      setResult(value);
      setFailed(value === null);
      return;
    }
    setFailed(false);
    setResult(null);
    if (key === 'AC') setExpression('');
    else if (key === '⌫') setExpression(expression.slice(0, -1));
    else if (result !== null) setExpression(['+', '−', '×', '÷'].includes(key) ? result + key : key);
    else if (expression.length < 80) setExpression(expression + key);
  }

  return (
    <>
      <View style={styles.trigger}>
        <ToolButton label="Calculator" onPress={() => { Keyboard.dismiss(); setOpen(true); }} />
      </View>
      <Modal visible={open} transparent animationType={reduced ? 'none' : 'fade'} onRequestClose={() => setOpen(false)}>
        <View style={[styles.scrim, { backgroundColor: p.scrim }]}>
          <View style={[styles.sheet, { backgroundColor: p.page, paddingBottom: 14 + insets.bottom }]} accessibilityViewIsModal>
            <View style={styles.header}>
              <Text accessibilityRole="header" style={[styles.heading, { color: p.ink }]}>Calculator</Text>
              <ToolButton label="Close calculator" onPress={() => setOpen(false)} />
            </View>
            <View style={[styles.display, { backgroundColor: p.paper }]} accessibilityLiveRegion="polite">
              <Text style={[styles.expression, { color: p.ink }]}>{expression || '0'}</Text>
              {result !== null && <Text style={[styles.value, { color: p.ink }]}>{result}</Text>}
              {failed && <Text style={[styles.expression, { color: p.badText }]}>Check the expression.</Text>}
            </View>
            <View style={styles.keys}>
              {keypad.map((row, i) => <View key={i} style={styles.row}>
                {row.map(key => <Pressable key={key} accessibilityRole="button" accessibilityLabel={names[key] ?? key}
                  onPress={() => press(key)} style={({ pressed }) => [styles.key, { backgroundColor: pressed || key === '=' ? p.selectBg : p.paper }]}>
                  <Text style={[styles.keyText, { color: p.ink }]}>{key}</Text>
                </Pressable>)}
              </View>)}
            </View>
            <MainButton label="Use result" disabled={result === null} onPress={() => {
              if (result === null) return;
              onUseResult(result);
              setOpen(false);
            }} />
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: { alignSelf: 'flex-start' },
  scrim: { flex: 1, justifyContent: 'flex-end' },
  sheet: { alignSelf: 'center', width: '100%', maxWidth: 450, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 16, paddingTop: 12, gap: 10 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  heading: { fontFamily: font.bodyBold, fontSize: 24, lineHeight: 30, flexShrink: 1 },
  display: { minHeight: 60, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 12 },
  expression: { fontFamily: font.bodyMedium, fontSize: 18, lineHeight: 24, textAlign: 'right' },
  value: { fontFamily: font.bodyBold, fontSize: 25, lineHeight: 31, textAlign: 'right' },
  keys: { gap: 6 },
  row: { flexDirection: 'row', gap: 6 },
  key: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 10, paddingVertical: 4 },
  keyText: { fontFamily: font.bodySemi, fontSize: 21, lineHeight: 27 },
});
