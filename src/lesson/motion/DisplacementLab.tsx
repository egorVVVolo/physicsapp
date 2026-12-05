import { useId, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedProps, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Line, Path, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import type { LabScreen } from '@/content/types';
import { detourRoute, directRoute, eastPositions, harbourTime, lineDisplacement, routeDistance, routePosition, type Route } from '@/physics/displacement';
import { rate } from '@/physics/motion-lab';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { useReducedMotionPref } from '@/ui/motion';
import { MainButton } from '@/ui/parts';
import { Frame } from '../Frame';
import { Body, Title } from '../text';
import { ToolButton } from './Controls';

const AnimatedGroup = Animated.createAnimatedComponent(G);
const web = Platform.OS === 'web';
const directDistance = routeDistance(directRoute);
const detourDistance = routeDistance(detourRoute);
const metresToPixels = 18.5;
const westDock = 67;
const dockY = 164;
const eastJetty = westDock + directDistance * metresToPixels;
const detourY = dockY - detourRoute[1][1] * metresToPixels;
const signed = (value: number) => value < 0 ? '−' + Math.abs(value) : '+' + value;

export function DisplacementLab({ screen, onNext }: { screen: LabScreen; onNext: () => void }) {
  if (screen.id === 'harbour-prediction') return <HarbourPrediction screen={screen} onNext={onNext} />;
  return (
    <Frame footer={<MainButton label={screen.action} onPress={onNext} />}>
      <LessonHeading screen={screen} />
      {screen.id === 'endpoint-vector' && <EndpointExample />}
      {screen.id === 'positive-axis' && <AxisExample />}
      {screen.id === 'compare-averages' && <Averages />}
    </Frame>
  );
}

function LessonHeading({ screen }: { screen: LabScreen }) {
  const { palette: p } = useTheme();
  return <View style={styles.heading}>
    <Title>{screen.title}</Title>
    <Body style={[styles.setup, { color: p.muted }]}>{screen.body}</Body>
  </View>;
}

function HarbourPrediction({ screen, onNext }: { screen: LabScreen; onNext: () => void }) {
  const { palette: p } = useTheme();
  const reduced = useReducedMotionPref();
  const clock = useSharedValue(0);
  const [picked, setPicked] = useState(false);
  const [running, setRunning] = useState(false);
  const finished = picked && !running;

  function reveal() {
    cancelAnimation(clock);
    clock.set(1);
    setRunning(false);
  }

  function play() {
    setPicked(true);
    if (reduced) {
      reveal();
      return;
    }
    clock.set(0);
    setRunning(true);
    clock.set(withTiming(1, { duration: 2800, easing: Easing.linear }, done => {
      if (done) scheduleOnRN(setRunning, false);
    }));
  }

  return (
    <Frame footer={picked ? <MainButton label={finished ? 'Continue' : 'Show result'} onPress={finished ? onNext : reveal} /> : (
      <View style={styles.options}>
        <ToolButton label="Same distance" onPress={play} />
        <ToolButton label="Different distances" onPress={play} />
      </View>
    )}>
      <LessonHeading screen={screen} />
      <Harbour clock={clock} showArrow={false} showResult={finished} />
      {finished ? (
        <View style={styles.result} accessibilityLiveRegion="polite">
          <View style={styles.resultText}>
            <Text style={[styles.resultTitle, { color: p.ink }]}>Different distances</Text>
            <Body style={styles.setup}>Direct: 12 m. Detour: 20 m.</Body>
          </View>
          {!reduced && <ToolButton label="Replay" onPress={play} />}
        </View>
      ) : null}
    </Frame>
  );
}

function EndpointExample() {
  const clock = useSharedValue(1);
  return (
    <>
      <Harbour clock={clock} showArrow showResult />
      <Body style={styles.setup}>Distance has size only. It is a **scalar**. Displacement has size and direction. It is a **vector**, shown here as bold **d**.</Body>
    </>
  );
}

function Harbour({ clock, showArrow, showResult }: { clock: SharedValue<number>; showArrow: boolean; showResult: boolean }) {
  const { dark } = useTheme();
  const uid = 'harbour-' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const ink = dark ? '#E1F7EE' : '#173E3D';
  const blue = dark ? '#91CAE5' : '#216C91';
  const orange = dark ? '#FFD39F' : '#94602E';
  const land = dark ? '#3A5047' : '#DDE8C7';
  const landmark = dark ? '#B9C9A8' : '#728763';
  const routeOpacity = showArrow ? 0.32 : 0.85;
  const alt = showArrow ? 'The displacement vector d points 12 metres east from the shared start to the shared finish.'
    : showResult ? 'The direct boat travels 12 metres. The detour boat travels 20 metres. They share the same endpoints.'
      : 'One boat takes a direct route and the other makes a three-leg detour. The routes start and end at the same two docks.';
  return (
    <View style={styles.harbour} accessible accessibilityRole="image" accessibilityLabel={alt}>
      <Svg width="100%" height="100%" viewBox="0 0 360 232" aria-hidden>
        <Defs>
          <LinearGradient id={uid + 'water'} x1="0%" y1="0%" x2="95%" y2="100%">
            <Stop offset="0" stopColor={dark ? '#27494C' : '#D6EEDC'} />
            <Stop offset="0.5" stopColor={dark ? '#214044' : '#BFE6DE'} />
            <Stop offset="1" stopColor={dark ? '#162F3B' : '#AED8E2'} />
          </LinearGradient>
          <RadialGradient id={uid + 'light'} cx="32%" cy="35%" r="66%">
            <Stop offset="0" stopColor={dark ? '#C3F0CB' : '#FAF9CF'} stopOpacity={dark ? 0.24 : 0.75} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width={360} height={232} fill={'url(#' + uid + 'water)'} />
        <Rect width={360} height={232} fill={'url(#' + uid + 'light)'} />
        <Path d="M0 0H142C111 17 110 35 79 44C55 51 24 48 0 74ZM360 232H250C272 215 302 219 317 189C328 174 344 171 360 160Z"
          fill={land} stroke={landmark} strokeWidth={0.75} />
        <Path d="M1 82C33 56 70 66 96 53C125 38 124 22 161 8M240 227C266 191 299 211 313 181C323 161 348 153 360 149"
          fill="none" stroke="#FFFFFF" opacity={0.46} strokeWidth={1.3} />
        <Path d="M113 116C140 112 146 117 168 115M122 121C139 119 144 123 161 121M224 53C245 50 253 54 273 51M247 207C268 199 284 205 293 195M23 198C44 194 47 197 68 194"
          fill="none" stroke="#FFFFFF" strokeWidth={1.1} strokeLinecap="round" opacity={0.57} />
        <Path d="M167 0C161 17 155 23 157 35C160 48 182 54 198 47C215 40 228 15 240 0Z" fill={land} stroke={landmark} strokeWidth={0.7} opacity={0.72} />
        <Path d="M166 32C177 30 180 43 192 38C207 35 208 21 222 13" fill="none" stroke={landmark} strokeWidth={1} opacity={0.55} />
        <Rect x={westDock - 45} y={dockY - 8} width={44} height={16} rx={2} fill={dark ? '#726E5D' : '#E5D8B5'} stroke={landmark} />
        <Rect x={eastJetty} y={dockY - 8} width={43} height={16} rx={2} fill={dark ? '#726E5D' : '#E5D8B5'} stroke={landmark} />
        <Path d={'M' + (westDock - 33) + ' 156v16m10 -16v16m10 -16v16M' + (eastJetty + 12) + ' 156v16m10 -16v16m10 -16v16'} stroke={landmark} opacity={0.55} />
        <Path d={'M' + westDock + ' ' + dockY + 'V' + detourY + 'H' + eastJetty + 'V' + dockY}
          stroke={orange} strokeWidth={showArrow ? 2 : 2.8} strokeDasharray="4 5" strokeLinecap="round" strokeLinejoin="round" fill="none" opacity={routeOpacity} />
        {!showArrow && <Line x1={westDock} x2={eastJetty} y1={dockY} y2={dockY} stroke={blue} strokeWidth={2.8} opacity={routeOpacity} />}
        {showArrow && <G>
          <Line x1={westDock + 4} x2={eastJetty - 8} y1={dockY} y2={dockY} stroke={ink} strokeWidth={3} />
          <Path d={'M' + (eastJetty - 13) + ' ' + (dockY - 6) + 'l10 6 -10 6'} stroke={ink} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <SvgText x={(westDock + eastJetty) / 2} y={dockY - 15} textAnchor="middle" fill={ink} fontFamily={font.bodyBold} fontSize={20}>d = 12 m east</SvgText>
        </G>}
        <Circle cx={westDock} cy={dockY} r={4} fill={ink} />
        <Circle cx={eastJetty} cy={dockY} r={4} fill={ink} />
        <SvgText x={westDock} y={dockY + 36} textAnchor="middle" fill={ink} fontFamily={font.bodySemi} fontSize={16}>Dock</SvgText>
        <SvgText x={eastJetty} y={dockY + 36} textAnchor="middle" fill={ink} fontFamily={font.bodySemi} fontSize={16}>Jetty</SvgText>
        {!showArrow && <>
          <RouteBoat route={directRoute} length={directDistance} clock={clock} hull="#3C91BE" edge="#195370" cabin="#E4F6F5" />
          <RouteBoat route={detourRoute} length={detourDistance} clock={clock} hull="#E0A14C" edge="#8B5727" cabin="#FFF1C9" />
        </>}
      </Svg>
    </View>
  );
}

function RouteBoat({ route, length, clock, hull, edge, cabin }: { route: Route; length: number; clock: SharedValue<number>; hull: string; edge: string; cabin: string }) {
  const props = useAnimatedProps<{ transform?: string; matrix?: number[]; opacity: number }>(() => {
    const t = clock.get();
    const distance = length * t;
    const point = routePosition(route, distance);
    const before = routePosition(route, distance - 0.24);
    const after = routePosition(route, distance + 0.24);
    const x = westDock + point.east * metresToPixels;
    const y = dockY - point.north * metresToPixels;
    const angle = Math.atan2(before.north - after.north, after.east - before.east);
    const opacity = length === directDistance ? Math.min(1, (1 - t) * 12) : Math.min(1, t * 12, (1 - t) * 12);
    // The browser consumes an SVG transform. Native animated updates target RNSVGGroup's matrix prop.
    return web
      ? { transform: 'translate(' + x + ' ' + y + ') rotate(' + angle * 180 / Math.PI + ')', opacity }
      : { matrix: [Math.cos(angle), Math.sin(angle), -Math.sin(angle), Math.cos(angle), x, y], opacity };
  });
  return (
    <AnimatedGroup animatedProps={props} transform={'translate(' + westDock + ' ' + dockY + ')'}>
      <Ellipse cx={-1} cy={2} rx={17} ry={9} fill="#204854" opacity={0.2} />
      <Path d="M-15 -4l-10 -3M-15 4l-10 3" stroke="#FFFFFF" strokeWidth={1.1} strokeLinecap="round" opacity={0.73} />
      <Path d="M-14 -7C-6 -9 7 -8 16 0C7 8 -6 9 -14 7Z" fill={hull} stroke={edge} strokeWidth={1.2} />
      <Rect x={-5} y={-4.8} width={11} height={9.6} rx={2.5} fill={cabin} />
      <Path d="M3 -3.2v6.4" stroke={edge} strokeWidth={1.3} />
      <Circle cx={-9.2} cy={0} r={2} fill={cabin} opacity={0.9} />
    </AnimatedGroup>
  );
}

function AxisExample() {
  const { palette: p } = useTheme();
  const [eastPositive, setEastPositive] = useState(true);
  const sign = eastPositive ? 1 : -1;
  const dx = lineDisplacement(eastPositions.start, eastPositions.finish, eastPositive);
  return (
    <>
      <View style={[styles.panel, { backgroundColor: p.paper }]}>
        <View style={styles.axisGraphic} accessible accessibilityRole="image" accessibilityLabel={'Displacement points east. Start ' + signed(sign * eastPositions.start) + ' metres, finish ' + signed(sign * eastPositions.finish) + ' metres.'}>
          <Svg width="100%" height="100%" viewBox="0 0 340 145" aria-hidden>
            <Line x1={26} x2={314} y1={75} y2={75} stroke={p.muted} strokeWidth={1.6} />
            <Path d={eastPositive ? 'M306 68l8 7-8 7' : 'M34 68l-8 7 8 7'} fill="none" stroke={p.ink} strokeWidth={2} />
            <Line x1={61} x2={61} y1={71} y2={80} stroke={p.muted} strokeWidth={1.5} />
            <SvgText x={61} y={98} textAnchor="middle" fill={p.muted} fontFamily={font.body} fontSize={15}>0</SvgText>
            <Path d="M92 37H260m-9 -6 9 6-9 6" fill="none" stroke={p.force} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" />
            <SvgText x={176} y={23} textAnchor="middle" fill={p.forceText} fontFamily={font.bodySemi} fontSize={16}>Displacement points east</SvgText>
            {[{ x: 90, name: 'Start', value: eastPositions.start }, { x: 263, name: 'Finish', value: eastPositions.finish }].map(point => (
              <G key={point.name}>
                <Circle cx={point.x} cy={75} r={4} fill={p.ink} />
                <SvgText x={point.x} y={104} textAnchor="middle" fill={p.muted} fontFamily={font.body} fontSize={17}>{point.name}</SvgText>
                <SvgText x={point.x} y={128} textAnchor="middle" fill={p.ink} fontFamily={font.bodyBold} fontSize={21}>{signed(sign * point.value) + ' m'}</SvgText>
              </G>
            ))}
          </Svg>
        </View>
        <View style={styles.measurement} accessibilityLiveRegion="polite">
          <Text style={[styles.caption, { color: p.muted }]}>Finish − start</Text>
          <Text style={[styles.value, { color: p.ink }]}>{signed(sign * eastPositions.finish)} − ({signed(sign * eastPositions.start)}) = {signed(dx)} m</Text>
        </View>
      </View>
      <View style={styles.options}>
        <ToolButton label="East is positive" selected={eastPositive} onPress={() => setEastPositive(true)} />
        <ToolButton label="West is positive" selected={!eastPositive} onPress={() => setEastPositive(false)} />
      </View>
    </>
  );
}

function Averages() {
  const { palette: p } = useTheme();
  return (
    <View style={[styles.panel, { backgroundColor: p.paper }]}>
      {[
        { title: 'Average speed', method: 'Distance ÷ time', amount: detourDistance, unit: 'm/s' },
        { title: 'Average velocity', method: 'Displacement ÷ time', amount: directDistance, unit: 'm/s east' },
      ].map(({ title, method, amount, unit }) => (
        <View key={title} style={[styles.average, { borderLeftColor: p.select }]}>
          <Text style={[styles.resultTitle, { color: p.ink }]}>{title}</Text>
          <Text style={[styles.caption, { color: p.muted }]}>{method}</Text>
          <Text style={[styles.value, { color: p.ink }]}>{amount} m ÷ {harbourTime} s = {rate(amount, harbourTime)} {unit}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { gap: 7 },
  setup: { fontSize: 17, lineHeight: 24 },
  options: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  harbour: { aspectRatio: 360 / 232, width: '100%', overflow: 'hidden', borderRadius: 22 },
  result: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  resultText: { flex: 1, gap: 4 },
  resultTitle: { fontFamily: font.bodyBold, fontSize: 20, lineHeight: 27 },
  caption: { fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 23 },
  value: { fontFamily: font.bodyBold, fontSize: 24, lineHeight: 31 },
  panel: { padding: 14, gap: 18, borderRadius: 20 },
  axisGraphic: { width: '100%', aspectRatio: 340 / 145 },
  measurement: { alignItems: 'center', gap: 4 },
  average: { gap: 4, paddingLeft: 12, borderLeftWidth: 3 },
});
