// Orbits: the six levels merge into the logo. This lives in the Home illustration,
// never over Start, navigation, a saved lesson or a shared link.
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { AppState, Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { BODIES, LAUNCH_END, LOGO, TIMES, discAt, easeInOut, easeOut, launchGeom, progress, ringPath, ringShare, starRadius, trailOpacity, trailPath, type LaunchGeom } from '@/art/orbit';
import { APP_NAME } from '@/config';
import { course } from '@/content/course';
import { usePreferences } from '@/session/Preferences';
import { useTheme } from '@/theme/ThemeContext';
import { darkPalette, font, levelPalette, reward } from '@/theme/tokens';
import { useReducedMotionPref } from '@/ui/motion';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const FADE = 160; // ms from the finished logo to the lesson art
/** The colours of the bodies: one per level, in course order. */
const COLOURS = course.levels.slice(0, BODIES).map((l) => levelPalette[l.id].main);
const BACK_TO_FRONT = [5, 4, 3, 2, 1, 0]; // the leader is drawn last, on top

const WEB = Platform.OS === 'web';
const WEB_RULES = `
  @media (prefers-reduced-motion: reduce) { #orbit-launch { display: none !important; } }
  @media (prefers-color-scheme: dark) { #orbit-prepaint { background-color: ${darkPalette.page}; } }
`;

// Static HTML has no saved theme. Match the OS until hydration, without waiting
// for any device read or presenting a focusable control before JS is ready.
function WebPrepaint() {
  const { prefs, readError } = usePreferences();
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => { setHydrated(true); }, []);
  return <>
    <style href="orbit-launch-media" precedence="default">{WEB_RULES}</style>
    {!hydrated && !prefs && !readError && <View nativeID="orbit-prepaint" pointerEvents="none" style={StyleSheet.absoluteFill} />}
  </>;
}

function restoringPage() {
  if (!WEB || typeof window === 'undefined') return false;
  const entry = window.performance?.getEntriesByType?.('navigation')[0] as PerformanceNavigationTiming | undefined;
  return entry?.type === 'reload' || entry?.type === 'back_forward';
}

// The root stack owns this single opportunity, even across a Home remount.
// Returning from a lesson, changing tabs or backgrounding ends it for good.
const Opening = createContext<(() => void) | null>(null);
export function LaunchProvider({ home, children }: { home: boolean; children: ReactNode }) {
  const reduced = useReducedMotionPref();
  const [active, setActive] = useState(() => home && !reduced && !restoringPage() && AppState.currentState !== 'background');
  const finish = useCallback(() => setActive(false), []);
  useEffect(() => {
    if (!active) return;
    if (!home || reduced) { finish(); return; }
    const sub = AppState.addEventListener('change', state => { if (state !== 'active') finish(); });
    // Do not play a late intro after a slow device read, or leave art hidden if the clock stalls.
    const id = setTimeout(finish, LAUNCH_END * 1000 + FADE + 600);
    return () => { clearTimeout(id); sub?.remove(); };
  }, [active, home, reduced, finish]);
  return (
    <Opening.Provider value={active && home && !reduced ? finish : null}>
      <View style={styles.root}>
        {children}
        {WEB && <WebPrepaint />}
      </View>
    </Opening.Provider>
  );
}

// The first experiment is itself the opening. Skipping it shouldn't start
// a second animation just because the ordinary Home illustration now mounts.
export function useSkipLaunch(skip: boolean) {
  const finish = useContext(Opening);
  useEffect(() => { if (skip) finish?.(); }, [skip, finish]);
}

export function Launch() {
  const finish = useContext(Opening);
  return finish ? <Orbits onDone={finish} /> : null;
}

type Area = { width: number; height: number };

function Orbits({ onDone }: { onDone: () => void }) {
  const { palette: p } = useTheme();
  // Static web has a zero-size window. Measure the real illustration instead
  // of hydrating an SVG whose width and height are both stuck at zero.
  const [area, setArea] = useState<Area | null>(null);
  const measured = !!area;
  const t = useSharedValue(0); // s since the start
  const cover = useSharedValue(1);

  useEffect(() => {
    if (!measured) return;
    t.set(withTiming(LAUNCH_END, { duration: LAUNCH_END * 1000, easing: Easing.linear }));
    cover.set(withDelay(LAUNCH_END * 1000,
      withTiming(0, { duration: FADE, easing: Easing.inOut(Easing.quad) }, (finished) => {
        if (finished) scheduleOnRN(onDone);
      }),
    ));
    return () => { cancelAnimation(t); cancelAnimation(cover); };
  }, [measured, t, cover, onDone]);

  const coverStyle = useAnimatedStyle(() => ({ opacity: cover.get() }));
  return (
    <Animated.View nativeID={WEB ? 'orbit-launch' : undefined} style={[StyleSheet.absoluteFill, coverStyle]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Skip the opening animation" onPress={onDone}
        onLayout={({ nativeEvent: { layout: { width, height } } }) => {
          if (width > 0 && height > 0) setArea({ width, height });
        }}
        style={[StyleSheet.absoluteFill, { backgroundColor: p.page }]}>
        {area && <OrbitArt {...area} t={t} />}
      </Pressable>
    </Animated.View>
  );
}

function OrbitArt({ width, height, t }: Area & { t: SharedValue<number> }) {
  const { palette: p } = useTheme();
  const G = launchGeom(width, height);
  const nameSize = Math.round(Math.min(width * 0.095, height * 0.13, 38));
  const nameStyle = useAnimatedStyle(() => {
    const k = easeOut(progress(t.get(), TIMES.name[0], TIMES.name[1]));
    return { opacity: k, transform: [{ translateY: (1 - k) * nameSize * 0.35 }] };
  });
  return (
    <>
      <Svg width={width} height={height} pointerEvents="none">
        {BACK_TO_FRONT.map((i) => (
          <Trail key={i} i={i} t={t} G={G} />
        ))}
        <Ring t={t} G={G} color={p.ink} />
        <Star t={t} G={G} />
        {BACK_TO_FRONT.slice(0, -1).map((i) => (
          <Body key={i} i={i} t={t} G={G} color={COLOURS[i]} />
        ))}
        <Leader t={t} G={G} page={p.page} from={COLOURS[0]} to={p.force} />
      </Svg>
      {nameSize >= 18 && <Animated.Text maxFontSizeMultiplier={1.2}
        style={[styles.name, { top: height * 0.43 + G.a * 0.79, color: p.ink, fontSize: nameSize, lineHeight: nameSize * 1.25 }, nameStyle]}>
        {APP_NAME}
      </Animated.Text>}
    </>
  );
}

type Part = { t: SharedValue<number>; G: LaunchGeom };

function Trail({ i, t, G }: Part & { i: number }) {
  const props = useAnimatedProps(() => ({ d: trailPath(i, t.get(), G), opacity: trailOpacity(i, t.get()) }));
  return <AnimatedPath fill={COLOURS[i]} animatedProps={props} />;
}

function Ring({ t, G, color }: Part & { color: string }) {
  const props = useAnimatedProps(() => ({ d: ringPath(t.get(), G), opacity: ringShare(t.get()) > 0 ? 1 : 0 }));
  return <AnimatedPath fill="none" stroke={color} strokeWidth={LOGO.ring * G.u} strokeLinecap="round" strokeLinejoin="round" animatedProps={props} />;
}

function Star({ t, G }: Part) {
  const props = useAnimatedProps(() => ({ r: starRadius(t.get(), G) }));
  return <AnimatedCircle cx={G.fx} cy={G.fy} fill={reward.face} animatedProps={props} />;
}

function Body({ i, t, G, color }: Part & { i: number; color: string }) {
  const props = useAnimatedProps(() => discAt(i, t.get(), G));
  return <AnimatedCircle fill={color} animatedProps={props} />;
}

/** The leader: with it goes the clear space round the planet, and its colour turns to the course blue. */
function Leader({ t, G, page, from, to }: Part & { page: string; from: string; to: string }) {
  const gapProps = useAnimatedProps(() => {
    const disc = discAt(0, t.get(), G);
    const share = ringShare(t.get());
    return { cx: disc.cx, cy: disc.cy, r: share > 0.4 ? disc.r + LOGO.gap * G.u * share : 0 };
  });
  const props = useAnimatedProps(() => discAt(0, t.get(), G));
  // the second colour lies on the first and fades in: one fill each, so nothing animates a colour
  const turnedProps = useAnimatedProps(() => {
    const disc = discAt(0, t.get(), G);
    return { cx: disc.cx, cy: disc.cy, r: disc.r, opacity: easeInOut(progress(t.get(), TIMES.turn[0], TIMES.turn[1])) };
  });
  return (
    <>
      <AnimatedCircle fill={page} animatedProps={gapProps} />
      <AnimatedCircle fill={from} animatedProps={props} />
      <AnimatedCircle fill={to} animatedProps={turnedProps} />
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  name: { position: 'absolute', left: 0, right: 0, fontFamily: font.display, textAlign: 'center' },
});
