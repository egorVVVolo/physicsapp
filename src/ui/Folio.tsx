// A small set of leaves, not a long feed. A scroll view is only a safety net for
// enlarged system type, split-screen and software keyboards; ordinary leaves fit.
import type { ComponentRef, ReactNode, Ref } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { uiIcon } from '@/art/uiIcons';
import { CONTENT_MAX } from '@/lesson/Frame';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { Art } from './Art';

export function useLeafSize() {
  const { height, width, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const room = (height - insets.top - insets.bottom) / Math.max(1, fontScale);
  return { short: room < 760 || width < 360, rows: room < 630 ? 3 : room < 790 ? 4 : 6 };
}

export function Folio({
  title,
  back,
  children,
  footer,
  insideTab = false,
}: {
  title: string;
  back: () => void;
  children: ReactNode;
  footer?: ReactNode;
  insideTab?: boolean;
}) {
  const { palette: p } = useTheme();
  const safe = useSafeAreaInsets();
  const bottom = insideTab ? 0 : safe.bottom;
  return (
    <View style={{ flex: 1, backgroundColor: p.page, paddingTop: safe.top }}>
      <View style={[styles.column, styles.header]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={back} style={styles.back}>
          <Art xml={uiIcon('back')} width={24} color={p.ink} />
        </Pressable>
        <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>
          {title}
        </Text>
      </View>
      <ScrollView
        key={title}
        bounces={false}
        alwaysBounceVertical={false}
        contentContainerStyle={[styles.column, styles.body, { paddingBottom: footer ? 12 : bottom + 16 }]}
      >
        {children}
      </ScrollView>
      {footer && <View style={[styles.column, { paddingBottom: bottom + 12 }]}>{footer}</View>}
    </View>
  );
}

export function LeafLink({ label, detail, artwork, onPress, buttonRef }: {
  label: string; detail?: string; artwork?: ReactNode; onPress: () => void; buttonRef?: Ref<ComponentRef<typeof Pressable>>;
}) {
  const { palette: p } = useTheme();
  return (
    <Pressable
      ref={buttonRef}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.link, { borderTopColor: p.line, opacity: pressed ? 0.65 : 1 }]}
    >
      {artwork}
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text style={[styles.linkLabel, { color: p.ink }]}>{label}</Text>
        {!!detail && <Text style={[styles.detail, { color: p.muted }]}>{detail}</Text>}
      </View>
      <Art xml={uiIcon('forward')} width={18} color={p.muted} />
    </Pressable>
  );
}

export function PageTurn({
  index,
  count,
  onChange,
  noun = 'Page',
}: {
  index: number;
  count: number;
  onChange: (page: number) => void;
  noun?: string;
}) {
  const { palette: p } = useTheme();
  if (count < 2) return null;
  const turn = (step: number) => {
    const next = index + step,
      disabled = next < 0 || next >= count,
      label = step < 0 ? 'Previous' : 'Next';
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label + ' ' + noun.toLowerCase()}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={() => onChange(next)}
        style={({ pressed }) => [styles.arrow, { borderColor: disabled ? p.line : p.lineStrong, opacity: pressed ? 0.55 : 1 }]}
      >
        <Art xml={uiIcon(step < 0 ? 'back' : 'forward')} width={19} color={disabled ? p.lineStrong : p.ink} />
      </Pressable>
    );
  };
  return (
    <View style={styles.pager}>
      {turn(-1)}
      <Text accessibilityLiveRegion="polite" style={[styles.detail, { color: p.muted }]}>
        {noun} {index + 1} of {count}
      </Text>
      {turn(1)}
    </View>
  );
}

const styles = StyleSheet.create({
  column: { width: '100%', maxWidth: CONTENT_MAX + 40, alignSelf: 'center', paddingHorizontal: 20 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 8 },
  back: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', marginLeft: -10 },
  title: { fontFamily: font.display, fontSize: 26, lineHeight: 32, flex: 1 },
  body: { flexGrow: 1, paddingTop: 12, gap: 16 },
  link: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 9,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  linkLabel: { fontFamily: font.bodySemi, fontSize: 17, lineHeight: 23 },
  detail: { fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 22 },
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 48 },
  arrow: { minHeight: 44, minWidth: 48, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
