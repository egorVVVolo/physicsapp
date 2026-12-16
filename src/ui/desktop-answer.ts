import { Platform, StyleSheet, useWindowDimensions } from 'react-native';
import type { Palette } from '@/theme/tokens';
import type { Verdict } from './verdict-copy';

// Keep phone, compact landscape and native pagination geometry intact.
export function isDesktopAnswer(width: number, height: number) {
  return Platform.OS === 'web' && width >= 880 && height >= 530;
}

export function useDesktopAnswer() {
  const { width, height } = useWindowDimensions();
  return isDesktopAnswer(width, height);
}

// A worked answer or partial mark is not a win. Only the grader supplies tone.
export function answerInk(p: Palette, tone: Verdict['tone']) {
  switch (tone) {
    case 'ok': return { ink: p.okText, paper: p.okBg, fill: p.ok, lip: p.okLip };
    case 'bad': return { ink: p.badText, paper: p.badBg, fill: p.bad, lip: p.badText };
    case 'neutral': return { ink: p.forceText, paper: p.selectBg, fill: p.primary, lip: p.primaryLip };
  }
}

export const desktopAnswer = StyleSheet.create({
  // Same horizontal inset as Mixed Review’s off-screen cue measurement.
  dock: { paddingHorizontal: 16, paddingVertical: 10, gap: 7, borderWidth: 1, borderRadius: 18 },
  mark: { width: 36, height: 36 },
  title: { fontSize: 28, lineHeight: 34 },
  cue: { fontSize: 19, lineHeight: 26 },
  button: { fontSize: 20, lineHeight: 26 },
  question: { fontSize: 25, lineHeight: 32 },
});
