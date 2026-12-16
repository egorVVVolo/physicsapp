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
  { title: 'Learn', icon: 'learn', path: '/learn', note: 'Pick a topic and start a lesson.' },
  { title: 'Practice', icon: 'practice', path: '/revise', note: 'Try new questions or revisit mistakes.' },
  { title: 'Me', icon: 'user', path: '/me', note: 'Choose a topic to see your marks.' },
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

export function GuideLink({ onPress }: { onPress: () => void }) {
  const { palette: p } = useTheme();
  return <Pressable testID="app-guide-replay" accessibilityRole="button" accessibilityLabel="App guide" onPress={onPress}
    style={({ pressed }) => [s.link, { alignSelf: 'center', opacity: pressed ? .65 : 1 }]}>
    <Art xml={uiIcon('why')} width={22} color={p.forceText} />
    <Text style={[s.action, { color: p.forceText }]}>App guide</Text>
  </Pressable>;
}

export function AppGuide({ onSkip, onSample, resume }: { onSkip: () => void; onSample: () => void; resume: boolean }) {
  const { palette: p } = useTheme();
  const { height, width, fontScale } = useWindowDimensions();
  const safe = useSafeAreaInsets();
  const space = (height - TAB_BAR_HEIGHT - safe.top - safe.bottom) / Math.max(1, fontScale);
  const compact = space < 630 || width < 375;
  const wide = width >= 800 && !compact;
  const unit = compact ? 4 : wide ? 18 : 12;
  return <ScrollView testID="app-guide" style={{ backgroundColor: p.page }} bounces={false} alwaysBounceVertical={false}
    contentContainerStyle={[s.outer, { paddingTop: safe.top + unit, paddingLeft: safe.left + 18, paddingRight: safe.right + 18,
      paddingBottom: unit * 2 }]}>
    <View style={[s.column, { gap: unit, maxHeight: fontScale > 1.15 ? undefined : 710 }]}>
      <View style={s.top}>
        <Art xml={mark({ ring: p.ink, planet: p.force, star: reward.face })} width={compact ? 30 : 36} />
        <Pressable accessibilityRole="button" testID="app-guide-skip" onPress={onSkip}
          style={({ pressed }) => [s.link, { opacity: pressed ? .6 : 1 }]}>
          <Text style={[s.action, { color: p.muted }]}>Skip to Home</Text>
        </Pressable>
      </View>
      <View style={{ gap: unit }}>
        <Text accessibilityRole="header" style={[s.title, { color: p.ink, fontSize: wide ? 40 : compact ? 26 : 32 }]}>How to use {APP_NAME}</Text>
        <Text style={[s.copy, { color: p.muted, fontSize: wide ? 21 : compact ? 16 : 18 }]}>Home brings you back to your next lesson.</Text>
      </View>
      <View>
        {destinations.map(({ title, path, note, icon }, i) => <Pressable key={title} accessibilityRole="button"
          accessibilityLabel={'Open ' + title} accessibilityHint={note} onPress={() => { onSkip(); router.navigate(path); }}
          style={({ pressed }) => [s.destination, { paddingVertical: unit + 4, borderColor: p.line,
            borderTopWidth: i ? 1 : 0, backgroundColor: pressed ? p.selectBg : p.page }]}>
          <Art xml={uiIcon(icon)} width={compact ? 26 : 32} color={p.forceText} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ color: p.ink, fontFamily: font.displaySemi, fontSize: wide ? 24 : compact ? 19 : 21 }}>{title}</Text>
            <Text style={[s.copy, { color: p.muted, fontSize: wide ? 19 : compact ? 16 : 17 }]}>{note}</Text>
          </View>
          <Art xml={uiIcon('forward')} width={20} color={p.muted} />
        </Pressable>)}
      </View>
      <MainButton testID="app-guide-sample" label={resume ? 'Resume experiment' : 'Try a question'} onPress={onSample} />
    </View>
  </ScrollView>;
}

const s = StyleSheet.create({
  outer: { flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
  column: { width: '100%', maxWidth: 560, justifyContent: 'space-between', flexGrow: 1 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontFamily: font.display },
  copy: { fontFamily: font.body },
  destination: { flexDirection: 'row', alignItems: 'center', gap: 13, minHeight: touch },
  link: { minHeight: touch, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 2 },
  action: { fontFamily: font.bodySemi, fontSize: 17 },
});
