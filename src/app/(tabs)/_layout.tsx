// The primary tabs. The lesson, the notebook, Settings and the galleries are in the root stack above them.
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { Tabs } from 'expo-router/js-tabs';
import { useTheme } from '@/theme/ThemeContext';
import { TabBar } from '@/ui/TabBar';
import { useReducedMotionPref } from '@/ui/motion';

export default function TabsLayout() {
  const { palette: p } = useTheme();
  const reduced = useReducedMotionPref();
  // A cold web route can sit in Suspense for ~300 ms even on localhost. Warm
  // only its code: mounting the screen would start the lesson clock or read a
  // draft too early. If offline, let the actual navigation handle the retry.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    void import('./learn').catch(() => undefined);
    void import('../lesson/[id]').catch(() => undefined);
  }, []);
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{
      headerShown: false, sceneStyle: { backgroundColor: p.page },
      animation: reduced ? 'none' : 'fade',
      transitionSpec: reduced ? undefined : { animation: 'timing', config: { duration: 180 } },
    }}>
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="learn" options={{ title: 'Learn' }} />
      <Tabs.Screen name="revise" options={{ title: 'Practice' }} />
      <Tabs.Screen name="me" options={{ title: 'Me' }} />
    </Tabs>
  );
}
