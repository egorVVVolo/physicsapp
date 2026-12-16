// Home remains a tab: this is an optional shortcut into real screens, not a
// blocking modal or a second profile setup. Navigation always stays available.
import { useCallback, useEffect, useState } from 'react';
import { BackHandler, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { mark } from '@/art/brand';
import { uiIcon } from '@/art/uiIcons';
import { APP_NAME } from '@/config';
import { APP_GUIDE_KEY } from '@/session/first-flight';
import { appGuide } from '@/session/storage';
import { useTheme } from '@/theme/ThemeContext';
import { font, reward, touch } from '@/theme/tokens';
import { Art } from '@/ui/Art';
import { MainButton } from '@/ui/parts';
import { TAB_BAR_HEIGHT } from '@/ui/TabBar';

const destinations = [
  { title: 'Learn', icon: 'learn', path: '/learn', note: 'Pick a lesson by topic.', short: 'Pick a lesson.' },
  { title: 'Practice', icon: 'practice', path: '/revise', note: 'Try questions or revisit mistakes.', short: 'Try more questions.' },
  { title: 'Me', icon: 'user', path: '/me', note: 'See your marks by topic.', short: 'See your marks.' },
] as const;

export function useAppGuide() {
  const [page, setPage] = useState<'home' | 'menu' | 'sample'>();
  useEffect(() => {
    let live = true;
    appGuide.open().then(show => {
      if (live) setPage(old => old ?? (show ? 'menu' : 'home'));
    });
    const closeElsewhere = (event: StorageEvent) => {
      if (event.key === APP_GUIDE_KEY && event.newValue === 'done') {
        setPage(old => old === 'sample' ? old : 'home');
      }
    };
    if (Platform.OS === 'web') window.addEventListener('storage', closeElsewhere);
    return () => {
      live = false;
      if (Platform.OS === 'web') window.removeEventListener('storage', closeElsewhere);
    };
  }, []);
  const close = useCallback(() => {
    setPage('home');
    appGuide.dismiss();
  }, []);
  useFocusEffect(useCallback(() => {
    if (page !== 'menu') return;
    if (Platform.OS === 'web') {
      const key = (event: KeyboardEvent) => {
        if (event.key !== 'Escape' || event.defaultPrevented || event.repeat || event.isComposing) return;
        event.preventDefault();
        close();
      };
      window.addEventListener('keydown', key);
      return () => window.removeEventListener('keydown', key);
    }
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { close(); return true; });
    return () => sub.remove();
  }, [page, close]));
  return { page, close, show: () => setPage('menu'), sample: () => setPage('sample') };
}

export function GuideLink({ wide, onPress, compact, onTextHeight }: {
  wide?: boolean; onPress: () => void; compact?: boolean; onTextHeight?: (height: number) => void;
}) {
  const { palette: p } = useTheme();
  return <Pressable testID="app-guide-replay" accessibilityRole="button" accessibilityLabel="App guide" onPress={onPress}
    style={({ pressed }) => [s.link, { alignSelf: wide ? 'flex-start' : 'center', opacity: pressed ? .65 : 1 }]}>
    {!compact && <Art xml={uiIcon('why')} width={22} color={p.forceText} />}
    <Text onLayout={onTextHeight ? e => onTextHeight(e.nativeEvent.layout.height) : undefined} style={[s.action, wide && s.wideAction, { color: p.forceText }]}>App guide</Text>
  </Pressable>;
}

export function AppGuide({ onSkip, onSample, resume }: { onSkip: () => void; onSample: () => void; resume: boolean }) {
  const { palette: p } = useTheme();
  const { height, width, fontScale } = useWindowDimensions();
  const safe = useSafeAreaInsets();
  const room = height - TAB_BAR_HEIGHT - safe.top - safe.bottom;
  const [linkHeight, setLinkHeight] = useState(0);
  const wide = width >= 800 && room >= 490 && fontScale <= 1.15;
  const linkLine = wide ? 25 : 23;
  const scale = Math.max(fontScale, linkHeight / linkLine);
  const compact = !wide && (room / Math.max(1, scale) < 585 || width < 375);
  const condensed = compact && scale >= 1.25;
  const icons = !condensed;
  const title = 'How to use ' + APP_NAME;
  const horizontal = wide ? 24 : 16;
  const padding = { paddingLeft: safe.left + horizontal, paddingRight: safe.right + horizontal };
  const top = room >= 580 ? 16 : 4;
  return <View testID="app-guide" style={[s.page, { paddingTop: safe.top + top, backgroundColor: p.page }]}>
    <View style={[s.column, s.top, padding]}>
      {icons && <Art xml={mark({ ring: p.ink, planet: p.force, star: reward.face })} width={30} />}
      <Pressable accessibilityRole="button" testID="app-guide-skip" onPress={onSkip}
        style={({ pressed }) => [s.link, s.skip, { opacity: pressed ? .6 : 1 }]}>
        <Text onLayout={e => setLinkHeight(e.nativeEvent.layout.height)}
          style={[s.action, wide && s.wideAction, { color: p.forceText }]}>Skip to Home</Text>
      </Pressable>
    </View>
    <ScrollView testID="app-guide-reading" style={s.reading} bounces={false} alwaysBounceVertical={false}
      contentContainerStyle={[s.outer, { paddingVertical: compact ? 4 : 12 }]}>
      <View style={[s.column, padding, { gap: compact ? 6 : 16 }]}>
        <View style={{ gap: compact ? 3 : 6 }}>
          <Text accessibilityRole="header" accessibilityLabel={title} style={[s.title, wide && s.wideTitle, { color: p.ink }]}>{condensed ? 'App guide' : title}</Text>
          <Text style={[s.copy, wide && s.wideCopy, { color: p.muted }]}>{condensed ? 'Next lesson on Home.' : 'Home shows your next lesson.'}</Text>
        </View>
        <View>
          {destinations.map(({ title, path, note, icon, short }, i) => <Pressable key={title} accessibilityRole="button"
            accessibilityLabel={'Open ' + title} accessibilityHint={note} onPress={() => { onSkip(); router.navigate(path); }}
            style={({ pressed }) => [s.destination, { paddingVertical: compact ? 5 : wide ? 13 : 10,
              borderColor: p.line, borderTopWidth: i ? 1 : 0, backgroundColor: pressed ? p.selectBg : p.page }]}>
            {icons && <Art xml={uiIcon(icon)} width={wide ? 30 : 24} color={p.forceText} />}
            <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
              <Text style={[s.destinationTitle, wide && s.wideDestinationTitle, { color: p.ink }]}>{title}</Text>
              <Text style={[s.copy, wide && s.wideCopy, { color: p.muted }]}>{condensed ? short : note}</Text>
            </View>
            {icons && <Art xml={uiIcon('forward')} width={18} color={p.muted} />}
          </Pressable>)}
        </View>
      </View>
    </ScrollView>
    <View style={[s.column, padding, { paddingTop: 6, paddingBottom: room >= 580 ? 24 : 10 }]}>
      <MainButton testID="app-guide-sample" label={resume ? 'Resume experiment' : 'Try a question'} onPress={onSample} />
    </View>
  </View>;
}

const s = StyleSheet.create({
  page: { flex: 1 },
  reading: { flex: 1 },
  outer: { flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
  column: { width: '100%', maxWidth: 572, alignSelf: 'center' },
  top: { flexDirection: 'row', alignItems: 'center' },
  skip: { marginLeft: 'auto' },
  title: { fontFamily: font.display, fontSize: 30, lineHeight: 36 },
  wideTitle: { fontSize: 42, lineHeight: 50 },
  copy: { fontFamily: font.body, fontSize: 18, lineHeight: 23 },
  wideCopy: { fontSize: 20, lineHeight: 26 },
  destination: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: touch },
  destinationTitle: { fontFamily: font.bodySemi, fontSize: 19, lineHeight: 24 },
  wideDestinationTitle: { fontSize: 22, lineHeight: 28 },
  link: { minHeight: touch, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 2 },
  action: { fontFamily: font.bodySemi, fontSize: 18, lineHeight: 23 },
  wideAction: { fontSize: 19, lineHeight: 25 },
});
