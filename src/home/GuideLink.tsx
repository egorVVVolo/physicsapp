import { Pressable, StyleSheet, Text } from 'react-native';
import { uiIcon } from '@/art/uiIcons';
import { useTheme } from '@/theme/ThemeContext';
import { font, touch } from '@/theme/tokens';
import { Art } from '@/ui/Art';

export function GuideLink({ wide, onPress, compact, onTextHeight, announced }: {
  wide?: boolean; announced?: boolean; onPress: () => void; compact?: boolean; onTextHeight?: (height: number) => void;
}) {
  const { palette: p } = useTheme();
  const label = announced ? 'New app tour' : 'App guide';
  return <Pressable testID="app-guide-replay" accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
    style={({ pressed }) => [s.link, { alignSelf: wide ? 'flex-start' : 'center', opacity: pressed ? .65 : 1 }]}>
    {!compact && <Art xml={uiIcon('why')} width={22} color={p.forceText} />}
    <Text onLayout={onTextHeight ? e => onTextHeight(e.nativeEvent.layout.height) : undefined}
      style={[s.action, wide && s.wide, { color: p.forceText }]}>{label}</Text>
  </Pressable>;
}

const s = StyleSheet.create({
  link: { minHeight: touch, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 2 },
  action: { fontFamily: font.bodySemi, fontSize: 18, lineHeight: 23 },
  wide: { fontSize: 19, lineHeight: 25 },
});
