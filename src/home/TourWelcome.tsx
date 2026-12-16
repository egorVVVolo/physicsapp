import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { mark } from '@/art/brand';
import { uiIcon } from '@/art/uiIcons';
import { useTheme } from '@/theme/ThemeContext';
import { courseBlue, font, levelColors, reward, touch } from '@/theme/tokens';
import { Art } from '@/ui/Art';
import { MainButton } from '@/ui/parts';
import { TAB_BAR_HEIGHT } from '@/ui/TabBar';

const nodes = [
  { icon: 'learn', color: courseBlue },
  { icon: 'practice', color: levelColors.forces },
  { icon: 'user', color: levelColors.fluids },
] as const;
const stations = ['Learn', 'Practice', 'Me'];
type Props = { onStart: () => void; onSkip: () => void; onExperiment?: () => void };

/** A single illustrated invitation; the steps themselves take place in the real tabs. */
export function TourWelcome({ onStart, onSkip, onExperiment }: Props) {
  const { palette: p } = useTheme();
  const safe = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const short = width <= 360 || (height - safe.top - safe.bottom - TAB_BAR_HEIGHT) / Math.max(1, fontScale) < 595;
  const [skipHeight, setSkipHeight] = useState(0);
  // A large browser font may not be reflected in native fontScale.
  const condensed = short && Math.max(fontScale, skipHeight / 23) > 1.25;
  const title = 'See how Physicsapp works';
  const wide = width >= 980 && height >= 590 && fontScale <= 1.15;
  const pad = { paddingLeft: safe.left + 18, paddingRight: safe.right + 18 };
  const actions = <>
    <MainButton testID="app-tour-start" label="Start tour" onPress={onStart} />
    {onExperiment && <Pressable accessibilityRole="button" testID="app-tour-experiment"
      onPress={onExperiment} style={({ pressed }) => [s.link, { alignSelf: 'center', opacity: pressed ? .65 : 1 }]}>
      <Text style={[s.linkText, { color: p.muted }]}>Ball-drop demo</Text>
    </Pressable>}
  </>;
  return <View testID="app-tour-welcome" style={[s.page, { backgroundColor: p.page, paddingTop: safe.top + (short ? 4 : 14) }]}>
    <View style={[s.column, s.top, wide && s.wideTop, pad]}>
      <Art xml={mark({ ring: p.ink, planet: p.force, star: reward.face })} width={34} />
      <Pressable testID="app-tour-skip" accessibilityRole="button" onPress={onSkip}
        style={({ pressed }) => [s.link, { opacity: pressed ? .65 : 1 }]}>
        <Text onLayout={e => setSkipHeight(e.nativeEvent.layout.height)}
          style={[s.linkText, { color: p.forceText }]}>Skip to Home</Text>
      </Pressable>
    </View>
    <ScrollView style={s.reading} contentContainerStyle={[s.outer, pad]} bounces={false} alwaysBounceVertical={false}>
      <View style={[s.column, s.body, wide && s.wide, short && s.tight]}>
        <View style={[s.copy, wide && s.wideCopy]}>
          <Text testID="app-tour-title" accessibilityRole="header" accessibilityLabel={title}
            style={[s.title, wide && s.wideTitle, { color: p.ink }]}>
            {condensed ? 'App tour' : title}
          </Text>
          <Text style={[s.note, wide && s.wideNote, { color: p.muted }]}>
            {condensed ? 'Try the app without changing your progress.'
              : 'Find a lesson, check an answer, and see where your marks go. The tour won’t change your progress.'}
          </Text>
          {wide && <View style={s.wideActions}>{actions}</View>}
        </View>
        <TourRoute short={short} wide={wide} />
      </View>
    </ScrollView>
    {!wide && <View style={[s.column, pad, s.footer, { paddingBottom: short ? 10 : 24 }]}>{actions}</View>}
  </View>;
}

function TourRoute({ short, wide }: { short: boolean; wide: boolean }) {
  const { palette: p, level } = useTheme();
  return <View style={[s.route, short && s.shortRoute, wide && s.wideRoute]} aria-hidden accessibilityElementsHidden
    importantForAccessibility="no-hide-descendants" pointerEvents="none">
    <View style={[s.plate, { backgroundColor: p.paper, borderColor: p.line }]}>
      <Svg width="100%" height="100%" viewBox="0 0 300 88" preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
        <Path d="M49 44 H250" stroke={p.lineStrong} strokeWidth={2} strokeDasharray="5 6" />
        <Path d="m97 37 8 7-8 7 m100-14 8 7-8 7" stroke={p.forceText} strokeWidth={1.8}
          fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <Path d="M12 15v-3h3 M284 12h4v4 M288 72v4h-4 M16 76h-4v-4" stroke={p.lineStrong} strokeWidth={2} fill="none" />
        <Circle r={2} cx={14} cy={43} fill={p.lineStrong} />
        <Rect width={3} height={3} x={285} y={42} rx={1} fill={p.lineStrong} />
      </Svg>
      {nodes.map(({ icon, color }) => {
        const c = level(color ?? courseBlue);
        return <View key={icon} style={[s.node, { backgroundColor: c.soft, borderColor: c.face }]}>
          <Art xml={uiIcon(icon)} width={short ? 24 : 28} color={c.text} />
        </View>;
      })}
    </View>
    <View style={s.labels}>
      {stations.map(name => <Text key={name} style={[s.station, { color: p.ink }]}>{name}</Text>)}
    </View>
  </View>;
}

const s = StyleSheet.create({
  page: { flex: 1 },
  column: { width: '100%', maxWidth: 700, alignSelf: 'center' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  wideTop: { maxWidth: 916 },
  reading: { flex: 1 },
  outer: { flexGrow: 1, justifyContent: 'center', paddingVertical: 8 },
  body: { gap: 26 },
  tight: { gap: 12 },
  wide: { flexDirection: 'row', alignItems: 'center', gap: 32, maxWidth: 880 },
  copy: { gap: 7 },
  wideCopy: { flex: 1, minWidth: 0 },
  title: { fontFamily: font.display, fontSize: 32, lineHeight: 38 },
  wideTitle: { fontSize: 44, lineHeight: 51 },
  note: { fontFamily: font.body, fontSize: 18, lineHeight: 23 },
  wideNote: { fontSize: 20, lineHeight: 26, maxWidth: 400 },
  wideActions: { width: '100%', maxWidth: 360, marginTop: 16 },
  route: { flexGrow: 1, flexShrink: 1, minWidth: 0, gap: 5 },
  shortRoute: { gap: 3 },
  wideRoute: { flex: 1 },
  plate: { minHeight: 76, flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center',
    borderWidth: 1, borderRadius: 16 },
  node: { width: 43, height: 43, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  labels: { flexDirection: 'row', alignItems: 'flex-start' },
  station: { flex: 1, minWidth: 0, textAlign: 'center', fontFamily: font.bodySemi, fontSize: 16, lineHeight: 21 },
  footer: { paddingTop: 6, maxWidth: 560 },
  link: { minHeight: touch, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 2 },
  linkText: { fontFamily: font.bodySemi, fontSize: 17, lineHeight: 23 },
});
