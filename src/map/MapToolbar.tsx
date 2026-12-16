import { useState, type ComponentRef, type Ref } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { svg } from '@/art/svg';
import { uiIcon } from '@/art/uiIcons';
import { CONTENT_MAX } from '@/lesson/Frame';
import { useTheme } from '@/theme/ThemeContext';
import { font, touch } from '@/theme/tokens';
import { Art } from '@/ui/Art';

const search = svg(24, 24, '<g stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.2 15.2 21 21"/></g>');

type Props = {
  wide: boolean;
  doneCount: number;
  total: number;
  onBack: () => void;
  onTopics?: () => void;
  topicsRef?: Ref<ComponentRef<typeof Pressable>>;
  onCountHeight: (height: number) => void;
};

export function MapToolbar({ wide, doneCount, total, onBack, onTopics, topicsRef, onCountHeight }: Props) {
  const { palette: p } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const [height, setHeight] = useState(0);
  // Reserve the fixed icons and gaps first. Shorten labels, not type, when
  // the browser enlarges text without changing the reported font scale.
  const scale = Math.max(1, fontScale, height / (wide ? 24 : 22));
  const room = (Math.min(width - 40, CONTENT_MAX) - 64) / scale;
  const compact = !!onTopics && room < (wide ? 324 : 278);
  const backOnly = compact && room < 208;
  const label = [styles.link, wide && styles.wideLink, { color: p.ink }];

  // Reserve the toolbar while measuring, just as the drum reserves its
  // viewport. Keep the actual controls mounted for keyboard focus restoration.
  const measuring = !!onTopics && !height;
  return (
    <View style={[styles.bar, measuring && styles.measuring]} pointerEvents={measuring ? 'none' : 'auto'}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back to all courses" onPress={onBack}
        style={({ pressed }) => [styles.action, backOnly && styles.iconOnly, { opacity: pressed ? 0.6 : 1 }]}>
        <Art xml={uiIcon('back')} width={22} color={p.ink} />
        {!backOnly && <Text style={label} maxFontSizeMultiplier={1.5}>Courses</Text>}
      </Pressable>
      <View accessible accessibilityLabel={`${doneCount} of ${total} lessons done`}>
        <Text style={[styles.count, wide && styles.wideCount, { color: p.muted }]}
          maxFontSizeMultiplier={1.5} numberOfLines={1}
          onLayout={e => {
            const h = e.nativeEvent.layout.height;
            if (h > 0) { setHeight(h); onCountHeight(h); }
          }}>
          {compact ? `${doneCount}/${total} done` : `${doneCount} of ${total} done`}
        </Text>
      </View>
      {onTopics && (
        <Pressable ref={topicsRef} accessibilityRole="button" accessibilityLabel="Find a topic" onPress={onTopics}
          style={({ pressed }) => [styles.action, styles.find, { opacity: pressed ? 0.6 : 1 }]}>
          <Art xml={search} width={22} color={p.ink} />
          <Text style={label} maxFontSizeMultiplier={1.5}>{compact ? 'Find' : 'Find a topic'}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  measuring: { opacity: 0 },
  bar: {
    width: '100%', maxWidth: CONTENT_MAX + 40, alignSelf: 'center', paddingHorizontal: 20,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingTop: 6, paddingBottom: 8,
  },
  action: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: touch },
  iconOnly: { width: touch, justifyContent: 'center', marginLeft: -10 },
  find: { gap: 5 },
  link: { fontFamily: font.displaySemi, fontSize: 17, lineHeight: 22 },
  wideLink: { fontSize: 20, lineHeight: 25 },
  count: { fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 22, fontVariant: ['tabular-nums'] },
  wideCount: { fontSize: 19, lineHeight: 24 },
});
