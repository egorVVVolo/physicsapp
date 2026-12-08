// The launch animation, once per app launch (not when coming back from a lesson): "Orbits"
// (prototypes/archive/v5-launch.html, approved 30 Nov). Six bodies in the colours of the six levels fly in on their own
// orbits, the orbits merge into one, the leader draws the ring and brakes into the planet of the logo; the star
// appears at the focus, then the name. Every place is a formula of the time (src/art/orbit.ts).
// One linear clock on the UI thread. A tap anywhere skips it. With reduced motion it is not shown at all.
import { useCallback, useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { BODIES, LAUNCH_END, LOGO, TIMES, discAt, easeInOut, easeOut, launchGeom, progress, ringPath, ringShare, starRadius, trailOpacity, trailPath, type LaunchGeom } from '@/art/orbit';
import { APP_NAME } from '@/config';
import { course } from '@/content/course';
import { useTheme } from '@/theme/ThemeContext';
import { font, levelPalette, reward } from '@/theme/tokens';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const HOLD = 0.15; // s, the finished picture stands still
const FADE = 0.25; // s, it clears to the app
/** The colours of the bodies: one per level, in course order. */
const COLOURS = course.levels.slice(0, BODIES).map((l) => levelPalette[l.id].main);
const BACK_TO_FRONT = [5, 4, 3, 2, 1, 0]; // the leader is drawn last, on top

// The exported web page has no user's motion preference. The same overlay tree hydrates;
// CSS hides it from rendering, hit testing and the accessibility tree BEFORE JavaScript runs.
const WEB = Platform.OS === 'web';
const WEB_MOTION_RULE = '@media (prefers-reduced-motion: reduce) { #orbit-launch { display: none !important; } }';

let played = false; // module state: survives navigation, resets when the app starts again

export function Launch({ skip = false }: { skip?: boolean }) {
  const reduced = useReducedMotion();
  const [show, setShow] = useState(() => !played && (WEB || !reduced));
  useEffect(() => {
    played = true;
    if (skip || (WEB && reduced)) setShow(false);
  }, [reduced, skip]);
  const finish = useCallback(() => setShow(false), []);
  if (!show || skip) return null;
  return <>
    {WEB && <style href="orbit-launch-media" precedence="default">{WEB_MOTION_RULE}</style>}
    <Orbits onDone={finish} animate={!reduced} />
  </>;
}

function Orbits({ onDone, animate }: { onDone: () => void; animate: boolean }) {
  const { palette: p } = useTheme();
  const { width, height } = useWindowDimensions();
  const G = launchGeom(width, height);
  const t = useSharedValue(0); // s since the start
  const cover = useSharedValue(1);

  useEffect(() => {
    if (!animate) return;
    t.set(withTiming(LAUNCH_END, { duration: LAUNCH_END * 1000, easing: Easing.linear }));
    cover.set(
      withDelay(
        (LAUNCH_END + HOLD) * 1000,
        withTiming(0, { duration: FADE * 1000, easing: Easing.inOut(Easing.quad) }, (finished) => {
          if (finished) scheduleOnRN(onDone);
        }),
      ),
    );
    // if the animation is never drawn (a hidden tab), the app must not stay covered
    const id = setTimeout(onDone, (LAUNCH_END + HOLD + FADE) * 1000 + 600);
    return () => clearTimeout(id);
  }, [animate, t, cover, onDone]);

  const coverStyle = useAnimatedStyle(() => ({ opacity: cover.get() }));

  // the name rises once, then the line under it
  const nameSize = Math.round(Math.min(width, 430) * 0.098);
  const lineSize = Math.round(Math.min(width, 430) * 0.043);
  const nameStyle = useAnimatedStyle(() => {
    const k = easeOut(progress(t.get(), TIMES.name[0], TIMES.name[1]));
    return { opacity: k, transform: [{ translateY: (1 - k) * nameSize * 0.35 }] };
  });
  const lineStyle = useAnimatedStyle(() => {
    const k = easeOut(progress(t.get(), TIMES.line[0], TIMES.line[1]));
    return { opacity: k, transform: [{ translateY: (1 - k) * 5 }] };
  });

  return (
    <Animated.View nativeID={WEB ? 'orbit-launch' : undefined} style={[StyleSheet.absoluteFill, coverStyle]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Skip the opening animation" onPress={onDone} style={[StyleSheet.absoluteFill, { backgroundColor: p.page }]}>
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
        <View pointerEvents="none" style={[styles.words, { top: height * 0.68 - nameSize }]}>
          <Animated.Text style={[styles.name, { color: p.ink, fontSize: nameSize, lineHeight: nameSize * 1.25 }, nameStyle]}>{APP_NAME}</Animated.Text>
          <Animated.View style={lineStyle}>
            <Text style={[styles.line, { color: p.muted, fontSize: lineSize }]}>A Level Physics you can move</Text>
          </Animated.View>
        </View>
      </Pressable>
    </Animated.View>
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
  words: { position: 'absolute', left: 0, right: 0, alignItems: 'center', gap: 6 },
  name: { fontFamily: font.display, textAlign: 'center' },
  line: { fontFamily: font.bodyMedium, textAlign: 'center' },
});
