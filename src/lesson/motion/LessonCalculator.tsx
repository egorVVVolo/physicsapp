import { useId, useRef, useState, type ComponentRef } from 'react';
import { Keyboard, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { uiIcon } from '@/art/uiIcons';
import { useTheme } from '@/theme/ThemeContext';
import { courseBlue, font, radius, touch } from '@/theme/tokens';
import { Art } from '@/ui/Art';
import { immediatePress, useReducedMotionPref } from '@/ui/motion';
import { MainButton } from '@/ui/parts';
import { calculatorStart, pressCalculator } from '../calculator';
import { CalculatorModal } from './CalculatorModal';

const top = ['AC', '(', ')', '⌫'];
const digits = [
  ['7', '8', '9', '÷'],
  ['4', '5', '6', '×'],
  ['1', '2', '3', '−'],
  ['0', '.', '=', '+'],
];
const names: Record<string, string> = {
  AC: 'Clear', '(': 'Open bracket', ')': 'Close bracket', '⌫': 'Delete last character',
  '√(': 'Square root', Ans: 'Previous result',
  '÷': 'Divide', '×': 'Multiply', '−': 'Subtract', '+': 'Add', '.': 'Decimal point', '=': 'Equals',
};

export function LessonCalculator({ onUseResult }: { onUseResult?: (numberText: string) => void }) {
  const { palette: p } = useTheme();
  const reduced = useReducedMotionPref();
  const insets = useSafeAreaInsets();
  const { height, width, fontScale } = useWindowDimensions();
  const titleId = useId();
  const tight = height - insets.top - insets.bottom < 670 || width < 360 || fontScale > 1.3;
  const gap = tight ? 4 : 7;
  const minKeyHeight = tight ? touch : 48;
  const [open, setOpen] = useState(false);
  const [state, setState] = useState(calculatorStart);
  const { expression, result, failed } = state;
  const expressionScroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const trigger = useRef<ComponentRef<typeof Pressable>>(null);
  const press = (key: string) => setState(current => pressCalculator(current, key));
  const show = () => {
    Keyboard.dismiss();
    setOpen(true);
  };
  const close = () => {
    setOpen(false);
    // Returning focus after <dialog> exits also covers touch-triggered open,
    // which does not always focus the opener itself on mobile browsers.
    requestAnimationFrame(() => { trigger.current?.focus(); });
  };

  function keyButton(key: string) {
    const disabled = key === 'Ans' && !state.canUseAns;
    const operation = ['÷', '×', '−', '+', '√(', 'Ans'].includes(key);
    return <Pressable key={key} {...immediatePress} accessibilityRole="button"
      accessibilityLabel={names[key] ?? key} accessibilityState={{ disabled }} disabled={disabled}
      onPress={() => press(key)} style={({ pressed }) => [styles.key, { minHeight: minKeyHeight,
        opacity: disabled ? 0.6 : pressed ? 0.73 : 1,
        backgroundColor: key === '=' ? courseBlue.main : pressed || (operation && !disabled) ? p.selectBg : p.paper }]}>
      <Text style={[styles.glyph, key === 'Ans' && styles.ansGlyph, { color: disabled ? p.muted : key === '=' ? '#FFFFFF' : p.ink }]}>{key}</Text>
    </Pressable>;
  }

  return <>
    {onUseResult ? <View style={styles.legacy}>
      <Pressable {...immediatePress} ref={trigger} accessibilityRole="button" accessibilityLabel="Calculator" onPress={show}
        style={({ pressed }) => [styles.legacyButton, { backgroundColor: pressed ? p.selectBg : p.page,
          borderColor: p.lineStrong }]}>
        <Text style={{ color: p.ink, fontFamily: font.bodyMedium, fontSize: 15 }}>Calculator</Text>
      </Pressable>
    </View> : <Pressable {...immediatePress} ref={trigger} accessibilityRole="button" accessibilityLabel="Calculator"
      accessibilityHint="Use scratch work without filling in your answer."
      testID="lesson-calculator-trigger" onPress={show}
      style={({ pressed }) => [styles.trigger, { backgroundColor: pressed ? p.selectBg : p.paper, borderColor: p.lineStrong }]}>
      <Svg width={23} height={23} viewBox="0 0 24 24" aria-hidden>
        <Path d="M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM8 7h8M8 11h2m4 0h2m-8 3.5h2m4 0h2m-8 3.5h2m4 0h2"
          fill="none" stroke={p.ink} strokeWidth={1.8} strokeLinecap="round" />
      </Svg>
    </Pressable>}
    {open && <CalculatorModal titleId={titleId} reduced={reduced} onClose={close} onKey={press}>
      <ScrollView style={[StyleSheet.absoluteFill, { backgroundColor: p.scrim }]} bounces={false}
        keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.dock, { paddingTop: insets.top + 4 }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} focusable={false} accessible={false}
          aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
        <View testID="lesson-calculator-sheet" style={[styles.sheet, { backgroundColor: p.page,
          paddingBottom: insets.bottom + (tight ? 7 : 16), paddingTop: tight ? 5 : 10,
          paddingLeft: 12 + insets.left, paddingRight: 12 + insets.right, gap: tight ? 5 : 10 }]}>
          <View style={styles.header}>
            <Text nativeID={titleId} accessibilityRole="header" style={[styles.title, { color: p.ink }]}>Calculator</Text>
            <Pressable {...immediatePress} accessibilityRole="button" accessibilityLabel="Close calculator" onPress={close}
              style={({ pressed }) => [styles.close, { backgroundColor: pressed ? p.selectBg : p.paper }]}>
              <Art xml={uiIcon('close')} width={21} color={p.ink} />
            </Pressable>
          </View>
          <View style={[styles.display, { backgroundColor: p.paper }]}>
            <ScrollView ref={expressionScroll} horizontal bounces={false} testID="lesson-calculator-expression-scroll"
              accessibilityLabel="Expression"
              showsHorizontalScrollIndicator keyboardShouldPersistTaps="handled" contentContainerStyle={styles.expressionStrip}
              tabIndex={Platform.OS === 'web' ? 0 : undefined}
              onContentSizeChange={() => expressionScroll.current?.scrollToEnd({ animated: false })}>
              <Text testID="calculator-expression" style={[styles.expression, { color: p.ink }]}>{expression || '0'}</Text>
            </ScrollView>
            {result !== null && <Text testID="calculator-result" accessibilityLiveRegion="polite"
              style={[styles.result, { color: p.ink }]}>{result}</Text>}
            {failed && <Text accessibilityLiveRegion="polite" style={[styles.error, { color: p.badText }]}>
              Check the expression.
            </Text>}
          </View>
          <View style={{ gap }}>
            <View style={[styles.row, { gap }]}>{top.map(keyButton)}</View>
            <View style={[styles.row, { gap }]}>{['√(', 'Ans'].map(keyButton)}</View>
            {digits.map(row => <View key={row[0]} style={[styles.row, { gap }]}>{row.map(keyButton)}</View>)}
          </View>
          {!!onUseResult && <MainButton label="Use result" disabled={result === null} onPress={() => {
            if (result === null) return;
            onUseResult(result);
            close();
          }} />}
        </View>
      </ScrollView>
    </CalculatorModal>}
  </>;
}

const styles = StyleSheet.create({
  legacy: { alignSelf: 'flex-start' },
  legacyButton: { minHeight: touch, paddingHorizontal: 13, justifyContent: 'center', alignItems: 'center',
    borderRadius: 12, borderWidth: 1 },
  trigger: { width: 48, height: 48, alignSelf: 'center', justifyContent: 'center', alignItems: 'center',
    borderRadius: radius.m, borderWidth: 1.5 },
  dock: { flexGrow: 1, justifyContent: 'flex-end' },
  sheet: { alignSelf: 'center', width: '100%', maxWidth: 450, borderTopLeftRadius: 22, borderTopRightRadius: 22 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  title: { fontFamily: font.displaySemi, fontSize: 24, lineHeight: 30, flexShrink: 1 },
  close: { width: touch, minHeight: touch, borderRadius: radius.m, justifyContent: 'center', alignItems: 'center' },
  display: { minHeight: 72, borderRadius: radius.m, paddingHorizontal: 10, paddingVertical: 6, justifyContent: 'center' },
  expressionStrip: { flexGrow: 1, justifyContent: 'flex-end', alignItems: 'center' },
  expression: { fontFamily: font.mono, fontSize: 19, lineHeight: 26, textAlign: 'right' },
  result: { fontFamily: font.monoBold, fontSize: 25, lineHeight: 32, textAlign: 'right' },
  error: { fontFamily: font.bodySemi, fontSize: 16, lineHeight: 22, textAlign: 'right' },
  row: { flexDirection: 'row' },
  key: { flex: 1, justifyContent: 'center', alignItems: 'center', borderRadius: radius.s, paddingVertical: 3 },
  glyph: { fontFamily: font.bodySemi, fontSize: 22, lineHeight: 27 },
  ansGlyph: { fontSize: 18 },
});
