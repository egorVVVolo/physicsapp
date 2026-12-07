import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Text as SvgText } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius } from '@/theme/tokens';

export function EvidencePanel({ title, description, height, children }: {
  title: string; description: string; height: number; children: ReactNode;
}) {
  const { palette: p } = useTheme();
  return <View style={[styles.paper, { borderColor: p.paperLine, backgroundColor: p.paper }]}
    accessible accessibilityRole="image" accessibilityLabel={description}>
    <Text accessible={false} aria-hidden style={[styles.caption, { color: p.ink }]}>{title}</Text>
    <View aria-hidden style={{ width: '100%', aspectRatio: 312 / height }}>
      <Svg width="100%" height="100%" viewBox={`0 0 312 ${height}`} aria-hidden>{children}</Svg>
    </View>
  </View>;
}

export function EvidenceLabel({ x, y, children, align = 'middle', size = 15 }: {
  x: number; y: number; children: ReactNode; align?: 'start' | 'middle' | 'end'; size?: number;
}) {
  const { palette: p } = useTheme();
  return <SvgText x={x} y={y} textAnchor={align} fontSize={size} fontFamily={font.bodySemi} fill={p.ink}>{children}</SvgText>;
}

const styles = StyleSheet.create({
  paper: { borderWidth: 1, borderRadius: radius.m, paddingHorizontal: 6, paddingVertical: 8, gap: 5, maxWidth: 490, width: '100%', alignSelf: 'center' },
  caption: { paddingHorizontal: 4, fontFamily: font.bodySemi, fontSize: 16, lineHeight: 22 },
});
