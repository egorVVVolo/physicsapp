import { useEffect } from 'react';
import { Stack, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
// The package barrels also pull every unused weight into Metro's asset manifest.
import { SpaceGrotesk_600SemiBold } from '@expo-google-fonts/space-grotesk/600SemiBold';
import { SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk/700Bold';
import { IBMPlexSans_400Regular } from '@expo-google-fonts/ibm-plex-sans/400Regular';
import { IBMPlexSans_500Medium } from '@expo-google-fonts/ibm-plex-sans/500Medium';
import { IBMPlexSans_600SemiBold } from '@expo-google-fonts/ibm-plex-sans/600SemiBold';
import { IBMPlexSans_600SemiBold_Italic } from '@expo-google-fonts/ibm-plex-sans/600SemiBold_Italic';
import { IBMPlexSans_700Bold } from '@expo-google-fonts/ibm-plex-sans/700Bold';
import { IBMPlexMono_500Medium } from '@expo-google-fonts/ibm-plex-mono/500Medium';
import { IBMPlexMono_600SemiBold } from '@expo-google-fonts/ibm-plex-mono/600SemiBold';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { TourProvider } from '@/home/TourContext';
import { LaunchProvider } from '@/map/Launch';
import { ThemeProvider, useTheme } from '@/theme/ThemeContext';
import { PreferencesProvider } from '@/session/Preferences';
import { MotionProvider, useReducedMotionPref } from '@/ui/motion';

import { TutorAttemptProvider } from '@/tutor/AttemptContext';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  // the names here are the font families used in tokens.ts (`font`)
  const [loaded, error] = useFonts({
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
    IBMPlexSans_400Regular,
    IBMPlexSans_500Medium,
    IBMPlexSans_600SemiBold,
    IBMPlexSans_600SemiBold_Italic,
    IBMPlexSans_700Bold,
    IBMPlexMono_500Medium,
    IBMPlexMono_600SemiBold,
  });
  const ready = loaded || error !== null; // if a font fails, show the app in the system font rather than nothing

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <PreferencesProvider>
          <ThemeProvider>
            <MotionProvider><TutorAttemptProvider><Screens /></TutorAttemptProvider></MotionProvider>
          </ThemeProvider>
        </PreferencesProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/** The status bar and the screens' background follow the theme. */
function Screens() {
  const { palette: p, dark } = useTheme();
  const reduced = useReducedMotionPref();
  const pathname = usePathname();
  const lessonTransition = reduced ? 'none' : 'slide_from_bottom';
  return (
    <LaunchProvider home={pathname === '/'}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <TourProvider>
        <Stack screenOptions={{ headerShown: false, animation: reduced ? 'none' : 'default', contentStyle: { backgroundColor: p.page } }}>
          <Stack.Screen name="(tabs)" />
          {/* a lesson rises over the map like a card and drops back down; no swipe-to-leave, only × (it asks first) */}
          <Stack.Screen name="lesson/[id]" options={{ animation: lessonTransition, gestureEnabled: false }} />
          <Stack.Screen name="daily-lab" options={{ animation: lessonTransition }} />
          <Stack.Screen name="tutor" options={{ animation: lessonTransition, gestureEnabled: false }} />
          <Stack.Screen name="tutor-attempt" options={{ animation: lessonTransition, gestureEnabled: false }} />
          <Stack.Screen name="pilot/acceleration-graph" options={{ animation: lessonTransition, gestureEnabled: false }} />
          <Stack.Screen name="mixed-review" options={{ animation: lessonTransition }} />
          <Stack.Screen name="practice/[mode]" options={{ animation: lessonTransition, gestureEnabled: false }} />
          <Stack.Screen name="welcome" options={{ animation: reduced ? 'none' : 'fade', gestureEnabled: false }} />
          <Stack.Screen name="pilot/velocity-adaptive" options={{ animation: lessonTransition, gestureEnabled: false }} />
          <Stack.Screen name="pilot/braking-lift" options={{ animation: lessonTransition, gestureEnabled: false }} />
        </Stack>
      </TourProvider>
    </LaunchProvider>
  );
}
