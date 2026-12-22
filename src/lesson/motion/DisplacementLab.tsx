import { useEffect, useId, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedProps, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { useActiveTiming } from './active-timing';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Line, Path, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import type { LabScreen } from '@/content/types';
import { detourRoute, directRoute, eastPositions, harbourTime, lineDisplacement, routeDistance, routePosition, shortDetour, type Route } from '@/physics/displacement';
import { rate } from '@/physics/motion-lab';
import { useTheme } from '@/theme/ThemeContext';
import { font, touch } from '@/theme/tokens';
import { useTween } from '@/figures/anim';
import { immediatePress, Rise, useReducedMotionPref } from '@/ui/motion';
import { MainButton, OptionCard, OptionList } from '@/ui/parts';
import { Frame } from '../Frame';
import { Body, Title } from '../text';
import { feedback } from '@/ui/feedback';
import { ToolButton } from './Controls';

const AnimatedGroup = Animated.createAnimatedComponent(G);
const AnimatedPath = Animated.createAnimatedComponent(Path);
const web = Platform.OS === 'web';
const directDistance = routeDistance(directRoute);
const detourDistance = routeDistance(detourRoute);
const jettyEast = lineDisplacement(eastPositions.start, eastPositions.finish);
const routeSpeed = rate(detourDistance, harbourTime);
const eastwardVelocity = rate(jettyEast, harbourTime);
const metresToPixels = 18.5;
const westDock = 67;
const dockY = 157;
const harbourWidth = 360;
const harbourHeight = 232;
const berthGap = 34;
const berthX = westDock - 25;
const eastJetty = westDock + directDistance * metresToPixels;
type Boat = 'direct' | 'detour';

const routes: Boat[] = ['direct', 'detour'];
const boats = {
  direct: { name: 'Direct boat', colour: '#3C91BE', length: directDistance, berth: -1 },
  detour: { name: 'Detour boat', colour: '#E0A14C', length: detourDistance, berth: 1 },
};
const signed = (value: number) => value < 0 ? '−' + Math.abs(value) : '+' + value;

export function DisplacementLab({ screen, onNext }: { screen: LabScreen; onNext: () => void }) {
  if (screen.id === 'harbour-routes') return <HarbourRoutes screen={screen} onNext={onNext} />;
  if (screen.id === 'endpoint-vector') return <EndpointExample screen={screen} onNext={onNext} />;
  if (screen.id === 'positive-axis') return <AxisExample screen={screen} onNext={onNext} />;
  return <Averages screen={screen} onNext={onNext} />;
}

function HarbourRoutes({ screen, onNext }: { screen: LabScreen; onNext: () => void }) {
  const { palette: p } = useTheme();
  const reduced = useReducedMotionPref();
  const direct = useSharedValue(0);
  const detour = useSharedValue(0);
  const clocks = { direct, detour };
  const playback = { direct: useActiveTiming(direct), detour: useActiveTiming(detour) };
  const [sailing, setSailing] = useState<Boat | null>(null);
  const [measured, setMeasured] = useState<Partial<Record<Boat, boolean>>>({});

  function arrive(boat: Boat) {
    setMeasured(current => current[boat] ? current : { ...current, [boat]: true });
    setSailing(current => current === boat ? null : current);
  }

  function showDistance(boat: Boat) {
    playback[boat].jump(1);
    arrive(boat);
  }

  function sail(boat: Boat) {
    feedback.pick();
    if (reduced) {
      showDistance(boat);
      return;
    }
    setSailing(boat);
    playback[boat].play(0,1,boat === 'direct' ? 1550 : 2250,() => arrive(boat));
  }

  useEffect(() => {
    if (reduced && sailing) showDistance(sailing);
  }, [reduced, sailing]);

  const ready = measured.direct && measured.detour;
  const footer = sailing
    ? <MainButton label="Show distance" onPress={() => showDistance(sailing)} />
    : ready ? <MainButton label={screen.action} onPress={onNext} /> : null;
  const lead = ready ? 'The detour adds **8 m**. Both boats still reach the same jetty.'
    : measured.direct || measured.detour ? 'Tap the boat still at the dock to compare its distance.' : screen.body;

  return (
    <Frame footer={footer}>
      <Title>{screen.title}</Title>
      <Harbour clocks={clocks} measured={measured} sailing={sailing} onLaunch={sailing ? undefined : sail} />
      <Body style={[styles.setup, { color: p.muted }]} accessibilityLiveRegion="polite">
        {sailing ? sailing === 'direct' ? 'Follow the blue trail straight to the jetty.' : 'Watch the orange trail around both turns.' : lead}
      </Body>
    </Frame>
  );
}

function EndpointExample({ screen, onNext }: { screen: LabScreen; onNext: () => void }) {
  const { palette: p } = useTheme();
  const [drawn, setDrawn] = useState(false);
  const [cut, setCut] = useState(false);
  return (
    <Frame footer={<MainButton label={drawn ? 'Predict a shortcut' : 'Draw the displacement'} onPress={drawn ? onNext : () => setDrawn(true)} />}>
      <Title>{screen.title}</Title>
      <Harbour showArrow={drawn} cut={cut} />
      {drawn ? (
        <Rise style={styles.definition}>
          <Body style={styles.setup} accessibilityLiveRegion="polite">
            {cut ? `Each side leg shrank by 2 m. The trip is ${routeDistance(shortDetour)} m, but neither endpoint moved. The arrow stays put.`
              : 'Distance is a **scalar**. The detour covers 20 m. Displacement is a **vector**. Both boats finish 12 m east of the dock.'}
          </Body>
          <ToolButton label={cut ? 'Original detour' : 'Shorten detour'}
            onPress={() => { feedback.pick(); setCut(value => !value); }} />
        </Rise>
      ) : <Body style={[styles.setup, { color: p.muted }]}>{screen.body}</Body>}
    </Frame>
  );
}

function Harbour({ clocks, measured, sailing, onLaunch, showArrow = false, cut = false }: {
  clocks?: Record<Boat, SharedValue<number>>;
  measured?: Partial<Record<Boat, boolean>>;
  sailing?: Boat | null;
  onLaunch?: (boat: Boat) => void;
  showArrow?: boolean;
  cut?: boolean;
}) {
  const { dark } = useTheme();
  const uid = 'harbour-' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const ink = dark ? '#E1F7EE' : '#173E3D';
  const blue = dark ? '#91CAE5' : '#145170';
  const orange = dark ? '#FFD39F' : '#743D14';
  const land = dark ? '#3A5047' : '#DDE8C7';
  const landmark = dark ? '#B9C9A8' : '#728763';
  const detour = cut ? shortDetour : detourRoute;
  const detourY = useTween(dockY - detour[1][1] * metresToPixels, undefined, 460);
  const detourPath = 'M' + westDock + ' ' + dockY + 'V' + detourY + 'H' + eastJetty + 'V' + dockY;
  const directPath = 'M' + westDock + ' ' + dockY + 'H' + eastJetty;
  const routeOpacity = clocks || showArrow ? 0.85 : 0.4;
  const alt = showArrow ? `The displacement points ${jettyEast} metres east from the dock to the jetty. The detour measures ${routeDistance(detour)} metres.`
    : 'A solid direct route and a dashed detour connect the dock to the jetty.'
      + (measured?.direct ? ` The direct route measures ${directDistance} metres.` : '')
      + (measured?.detour ? ` The detour measures ${detourDistance} metres.` : '');
  const midpoint = (westDock + eastJetty) / 2;
  return (
    <View style={styles.harbour}>
      <View style={StyleSheet.absoluteFill} accessible accessibilityRole="image" accessibilityLabel={alt}>
        <Svg width="100%" height="100%" viewBox={`0 0 ${harbourWidth} ${harbourHeight}`} aria-hidden>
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
          <Path d="M0 0H142C111 17 110 35 79 44C55 51 24 48 0 74ZM360 232H271C292 222 320 227 338 198C347 183 352 181 360 178Z"
            fill={land} stroke={landmark} strokeWidth={0.75} />
          <Path d="M1 82C33 56 70 66 96 53C125 38 124 22 161 8M260 228C277 213 310 224 331 195C343 177 351 173 360 170"
            fill="none" stroke="#FFFFFF" opacity={0.46} strokeWidth={1.3} />
          <Path d="M113 116C140 112 146 117 168 115M122 121C139 119 144 123 161 121M224 53C245 50 253 54 273 51M247 207C268 199 284 205 293 195M23 198C44 194 47 197 68 194"
            fill="none" stroke="#FFFFFF" strokeWidth={1.1} strokeLinecap="round" opacity={0.57} />
          <Path d="M167 0C161 17 155 23 157 35C160 48 182 54 198 47C215 40 228 15 240 0Z" fill={land} stroke={landmark} strokeWidth={0.7} opacity={0.72} />
          <Path d="M166 32C177 30 180 43 192 38C207 35 208 21 222 13" fill="none" stroke={landmark} strokeWidth={1} opacity={0.55} />
          <Rect x={westDock - 45} y={dockY - 8} width={44} height={16} rx={2} fill={dark ? '#726E5D' : '#E5D8B5'} stroke={landmark} />
          <Rect x={eastJetty} y={dockY - 8} width={43} height={16} rx={2} fill={dark ? '#726E5D' : '#E5D8B5'} stroke={landmark} />
          <Path d={`M${westDock - 33} ${dockY - 8}v16m10 -16v16m10 -16v16M${eastJetty + 12} ${dockY - 8}v16m10 -16v16m10 -16v16`} stroke={landmark} opacity={0.55} />
          {clocks && routes.map(boat => {
            const direct = boat === 'direct';
            const path = direct ? directPath : detourPath;
            const colour = boats[boat].colour;
            if (measured?.[boat]) return <Path key={boat} d={path} fill="none" stroke={colour}
              strokeWidth={8} strokeLinejoin="round" opacity={.55} />;
            return boat === sailing && <Wake key={boat} path={path} colour={colour}
              clock={clocks[boat]} length={boats[boat].length * metresToPixels} />;
          })}
          <Path d={detourPath}
            stroke={orange} strokeWidth={showArrow ? 3.2 : 2.8} strokeDasharray="4 5" strokeLinecap="round" strokeLinejoin="round" fill="none" opacity={routeOpacity} />
          {!showArrow && <Line x1={westDock} x2={eastJetty} y1={dockY} y2={dockY} stroke={blue} strokeWidth={2.8} opacity={routeOpacity} />}
          {showArrow && <EndpointArrow ink={ink} />}
          {measured?.direct && <SvgText x={midpoint} y={dockY - 13} textAnchor="middle" fill={blue} fontFamily={font.bodyBold} fontSize={23}>{directDistance + ' m'}</SvgText>}
          {(measured?.detour || showArrow) && <SvgText x={midpoint} y={detourY - 13} textAnchor="middle" fill={orange} fontFamily={font.bodyBold} fontSize={23}>{routeDistance(detour) + ' m'}</SvgText>}
          <Circle cx={westDock} cy={dockY} r={4} fill={ink} />
          <Circle cx={eastJetty} cy={dockY} r={4} fill={ink} />
          <SvgText x={westDock + 44} y={dockY + 36} textAnchor="middle" fill={ink} fontFamily={font.bodyBold} fontSize={23}>Dock</SvgText>
          <SvgText x={eastJetty - 39} y={dockY + 36} textAnchor="middle" fill={ink} fontFamily={font.bodyBold} fontSize={23}>Jetty</SvgText>
          {clocks && routes.map(boat => {
            const hull = boats[boat].colour;
            const edge = boat === 'direct' ? '#195370' : '#8B5727';
            const cabin = boat === 'direct' ? '#E4F6F5' : '#FFF1C9';
            const berth = measured?.[boat] ? eastJetty + 32 : berthX;
            if (sailing === boat) return <RouteBoat key={boat} route={boat === 'direct' ? directRoute : detourRoute}
              length={boats[boat].length} clock={clocks[boat]} hull={hull} edge={edge} cabin={cabin} />;
            return <G key={boat} transform={`translate(${berth} ${dockY + boats[boat].berth * berthGap})`}>
              <BoatHull hull={hull} edge={edge} cabin={cabin} />
            </G>;
          })}
          {measured?.detour && <Circle cx={eastJetty} cy={dockY} r={10} stroke={orange} strokeWidth={2} strokeDasharray="3 2" fill="none" />}
          {measured?.direct && <Circle cx={eastJetty} cy={dockY} r={7} stroke={blue} strokeWidth={2} fill="none" />}
        </Svg>
      </View>
      {onLaunch && routes.filter(boat => !measured?.[boat]).map(boat => (
        <Pressable {...immediatePress} key={boat} accessibilityRole="button" accessibilityLabel={boats[boat].name} accessibilityHint="Measure from the dock marker to the jetty marker" onPress={() => onLaunch(boat)}
          style={({ pressed }) => [styles.boatTarget, {
            left: `${100 * berthX / harbourWidth}%`,
            top: `${100 * (dockY + boats[boat].berth * berthGap) / harbourHeight}%`,
            borderColor: boat === 'direct' ? blue : orange,
            backgroundColor: pressed ? 'rgba(255,255,255,.3)' : 'transparent',
          }]} />
      ))}
    </View>
  );
}

// The wake and hull use the same distance clock. The dash travels along
// the whole polyline, including both corners, with no diagonal shortcut.
function Wake({ path, colour, length, clock }: {
  path: string; colour: string; length: number; clock: SharedValue<number>;
}) {
  const offset = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - clock.get()) }));
  return <AnimatedPath d={path} fill="none" stroke={colour} strokeWidth={8} strokeLinejoin="round"
    strokeDasharray={[length, length]} strokeDashoffset={length} animatedProps={offset} opacity={.7} />;
}

function EndpointArrow({ ink }: { ink: string }) {
  const reduced = useReducedMotionPref();
  const visibility = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    visibility.set(reduced ? 1 : withTiming(1, { duration: 520, easing: Easing.inOut(Easing.cubic) }));
    return () => cancelAnimation(visibility);
  }, [reduced, visibility]);
  const arrow = useAnimatedProps(() => {
    const span = (eastJetty - westDock - 7) * visibility.get();
    const h = Math.min(8, span / 2);
    return { d: 'M' + (westDock + 4) + ' ' + dockY + 'h' + span + 'm-' + (1.75 * h) + ' -' + h +
      'l' + (1.75 * h) + ' ' + h + 'l-' + (1.75 * h) + ' ' + h };
  });
  const label = useAnimatedProps(() => ({ opacity: Math.max(0, visibility.get() * 4 - 3) }));
  return <>
    <AnimatedPath animatedProps={arrow} stroke={ink} strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    <AnimatedGroup animatedProps={label}>
      <SvgText x={(westDock + eastJetty) / 2} y={dockY - 11} textAnchor="middle" fill={ink} fontFamily={font.bodyBold} fontSize={23}>{jettyEast + ' m east'}</SvgText>
    </AnimatedGroup>
  </>;
}

function boatPoint(route: Route, length: number, time: number) {
  'worklet';
  const point = routePosition(route, length * Math.max(0, Math.min(1, time)));
  return { x: westDock + point.east * metresToPixels, y: dockY - point.north * metresToPixels };
}

function RouteBoat({ route, length, clock, hull, edge, cabin }: {
  route: Route; length: number; clock: SharedValue<number>; hull: string; edge: string; cabin: string;
}) {
  const props = useAnimatedProps<{ transform?: string; matrix?: number[] }>(() => {
    const time = clock.get();
    const { x, y } = boatPoint(route, length, time);
    const before = boatPoint(route, length, time - 0.012);
    const after = boatPoint(route, length, time + 0.012);
    const angle = Math.atan2(after.y - before.y, after.x - before.x);
    return web
      ? { transform: 'translate(' + x + ' ' + y + ') rotate(' + angle * 180 / Math.PI + ')' }
      : { matrix: [Math.cos(angle), Math.sin(angle), -Math.sin(angle), Math.cos(angle), x, y] };
  });
  return (
    <AnimatedGroup animatedProps={props} transform={`translate(${westDock} ${dockY})`}>
      <Path d="M-11 -7Q-24 -14 -40 -15M-11 7Q-24 14 -40 15M-13 0H-32" stroke="#FFFFFF"
        strokeWidth={2.2} strokeLinecap="round" fill="none" opacity={.85} />
      <BoatHull hull={hull} edge={edge} cabin={cabin} />
    </AnimatedGroup>
  );
}

function BoatHull({ hull, edge, cabin }: { hull: string; edge: string; cabin: string }) {
  return (
      <G scale={1.32}>
        <Ellipse cx={-1} cy={2} rx={17} ry={9} fill="#204854" opacity={0.2} />
        <Path d="M-14 -7C-6 -9 7 -8 16 0C7 8 -6 9 -14 7Z" fill={hull} stroke={edge} strokeWidth={1.2} />
        <Path d="M-12 -5Q0 -7 11 0" fill="none" stroke="#FFFFFF" strokeWidth={1.5} opacity={.7} />
        <Rect x={-5} y={-4.8} width={11} height={9.6} rx={2.5} fill={cabin} />
        <Path d="M3 -3.2v6.4" stroke={edge} strokeWidth={1.3} />
        <Circle cx={-9.2} cy={0} r={2} fill={cabin} opacity={0.9} />
      </G>
  );
}

function AxisExample({ screen, onNext }: { screen: LabScreen; onNext: () => void }) {
  const { palette: p } = useTheme();
  const [eastPositive, setEastPositive] = useState(true);
  const [flipped, setFlipped] = useState(false);
  const sign = eastPositive ? 1 : -1;
  const dx = lineDisplacement(eastPositions.start, eastPositions.finish, eastPositive);
  const start = signed(sign * eastPositions.start);
  const finish = signed(sign * eastPositions.finish);

  function chooseDirection(east: boolean) {
    if (eastPositive === east) return;
    feedback.pick();
    setEastPositive(east);
    if (!east) setFlipped(true);
  }

  return (
    <Frame footer={<MainButton label={screen.action} disabled={!flipped} onPress={onNext} />}>
      <Title>Choose positive</Title>
      <View style={[styles.axisPanel, { backgroundColor: p.paper }]}>
        <View style={styles.axisGraphic} accessible accessibilityRole="image"
          accessibilityLabel={`Displacement points east. ${eastPositive ? 'East' : 'West'} is positive. Start ${start} metres. Finish ${finish} metres.`}>
          <Svg width="100%" height="100%" viewBox="0 0 340 145" aria-hidden>
            <Line x1={26} x2={314} y1={75} y2={75} stroke={p.muted} strokeWidth={1.6} />
            <Path d={eastPositive ? 'M306 68l8 7-8 7' : 'M34 68l-8 7 8 7'} fill="none" stroke={p.ink} strokeWidth={2} />
            <SvgText x={eastPositive ? 314 : 26} y={102} textAnchor="middle" fill={p.ink} fontFamily={font.bodyBold} fontSize={21}>+</SvgText>
            <Line x1={61} x2={61} y1={71} y2={80} stroke={p.muted} strokeWidth={1.5} />
            <SvgText x={61} y={59} textAnchor="middle" fill={p.muted} fontFamily={font.body} fontSize={20}>0</SvgText>
            <Path d="M92 37H260m-9 -6 9 6-9 6" fill="none" stroke={p.force} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" />
            <SvgText x={176} y={23} textAnchor="middle" fill={p.forceText} fontFamily={font.bodyBold} fontSize={24}>{Math.abs(dx) + ' m east'}</SvgText>
            {[{ x: 90, name: 'Start', value: start }, { x: 263, name: 'Finish', value: finish }].map(point => (
              <G key={point.name}>
                <Circle cx={point.x} cy={75} r={4} fill={p.ink} />
                <SvgText x={point.x} y={104} textAnchor="middle" fill={p.muted} fontFamily={font.body} fontSize={20}>{point.name}</SvgText>
                <SvgText x={point.x} y={131} textAnchor="middle" fill={p.ink} fontFamily={font.bodyBold} fontSize={25}>{point.value + ' m'}</SvgText>
              </G>
            ))}
          </Svg>
        </View>
        <View style={styles.measurement} accessibilityLiveRegion="polite">
          <Text style={[styles.caption, { color: p.muted }]}>Finish − start</Text>
          <Text style={[styles.value, { color: p.ink }]}>{finish} − ({start}) = {signed(dx)} m</Text>
        </View>
      </View>
      <View style={styles.axisChoice}>
        <View style={styles.options} accessibilityLabel="Positive direction">
          <ToolButton label="East is positive" selected={eastPositive} toggle onPress={() => chooseDirection(true)} />
          <ToolButton label="West is positive" selected={!eastPositive} toggle onPress={() => chooseDirection(false)} />
        </View>
        <Body style={[styles.setup, { color: p.muted }]} accessibilityLiveRegion="polite">
          {flipped ? 'The sign changes. The jetty is still east.' : 'Try west as positive.'}
        </Body>
      </View>
    </Frame>
  );
}

function VelocityTrial({ screen, onResult }: { screen: LabScreen; onResult: (result: 'solved' | 'shown') => void }) {
  const [choice, setChoice] = useState<number>();
  const [missed, setMissed] = useState(false);
  function check() {
    if (choice === eastwardVelocity) {
      feedback.right();
      onResult('solved');
    } else if (choice !== undefined) {
      feedback.wrong();
      setMissed(true);
    }
  }

  if (missed && choice !== undefined) return (
    <Frame center footer={<MainButton label="Try again" resultStatus="incorrect" onPress={() => { setChoice(undefined); setMissed(false); }} />}>
      <Title>{choice < 0 ? 'West of the dock' : 'Past the jetty'}</Title>
      <BoatLanding velocity={choice} />
      <Body style={styles.setup} accessibilityLiveRegion="polite">{choice < 0
        ? 'The length is right, but the jetty is east. Check the direction from the dock.'
        : routeSpeed + ' m/s is the average speed along the detour. Going straight east at that speed takes you ' + (detourDistance - jettyEast) + ' m too far.'}</Body>
      <View style={styles.axisChoice}><ToolButton label="Show calculation" onPress={() => onResult('shown')} /></View>
    </Frame>
  );

  return (
    <Frame center stillContent footer={<MainButton label="Check" disabled={choice === undefined} onPress={check} />}>
      <View style={styles.trialQuestion}>
        <Title>{screen.title}</Title>
        <Body style={styles.setup}>{screen.body}</Body>
      </View>
      <OptionList>
        {[routeSpeed, eastwardVelocity, -eastwardVelocity].map(v => (
          <OptionCard key={v} label={Math.abs(v) + (v > 0 ? ' m/s east' : ' m/s west')}
            state={choice === v ? 'selected' : 'idle'} onPress={() => { feedback.pick(); setChoice(v); }} />
        ))}
      </OptionList>
    </Frame>
  );
}

// A steady velocity gives one endpoint. Keep the dock and jetty fixed when the learner changes direction.
function BoatLanding({ velocity }: { velocity: number }) {
  const { dark } = useTheme();
  const landing = velocity * harbourTime;
  const x = (east: number) => 38 + 284 * (east + jettyEast) / (detourDistance + jettyEast);
  const position = Math.abs(landing) + (landing > 0 ? ' m east' : ' m west');
  const end = x(landing);
  const reduced = useReducedMotionPref();
  const boatX = useSharedValue(reduced ? end : x(0));
  useEffect(() => {
    boatX.set(reduced ? end : withTiming(end, { duration: 720, easing: Easing.linear }));
    return () => cancelAnimation(boatX);
  }, [boatX, end, reduced]);
  const movement = useAnimatedProps<{ transform?: string; matrix?: number[] }>(() => {
    const sign = landing < 0 ? -1 : 1;
    return web
      ? { transform: 'translate(' + boatX.get() + ' 66) rotate(' + (landing < 0 ? 180 : 0) + ')' }
      : { matrix: [sign, 0, 0, sign, boatX.get(), 66] };
  });
  const description = landing < 0 ? 'The jetty is ' + jettyEast + ' m east.' : (landing - jettyEast) + ' m past the jetty.';
  const ink = dark ? '#E1F7EE' : '#173E3D';
  return (
    <View style={[styles.landing, { backgroundColor: dark ? '#214044' : '#BFE6DE' }]} accessible accessibilityRole="image"
      accessibilityLabel={'After ' + harbourTime + ' s the boat is ' + position + ' of the dock. ' + description}>
      <Svg viewBox="0 0 360 136" width="100%" height="100%" aria-hidden>
        <SvgText x={180} y={27} textAnchor="middle" fill={ink} fontFamily={font.bodySemi} fontSize={19}>
          {Math.abs(velocity) + (landing < 0 ? ' m/s west' : ' m/s east') + ' × ' + harbourTime + ' s = ' + position}
        </SvgText>
        <Line x1={x(0)} x2={x(landing)} y1={66} y2={66} stroke={ink} strokeWidth={2} strokeDasharray="3 5" />
        {[{ east: 0, name: 'Dock' }, { east: jettyEast, name: 'Jetty' }].map(({ east, name }) => (
          <G key={name}>
            <Line x1={x(east)} x2={x(east)} y1={53} y2={87} stroke={ink} strokeWidth={3} />
            <SvgText x={x(east)} y={113} textAnchor="middle" fill={ink} fontFamily={font.bodyBold} fontSize={19}>{name}</SvgText>
          </G>
        ))}
        <AnimatedGroup testID="trial-landing-boat" animatedProps={movement} transform={'translate(' + x(0) + ' 66)'}>
          <BoatHull hull={boats.detour.colour} edge="#8B5320" cabin="#FFF5D9" />
        </AnimatedGroup>
      </Svg>
    </View>
  );
}

function Averages({ screen, onNext }: { screen: LabScreen; onNext: () => void }) {
  const { palette: p } = useTheme();
  const [result, setResult] = useState<'solved' | 'shown'>();
  const [predict, setPredict] = useState(false);
  if (!result) return <VelocityTrial screen={screen} onResult={setResult} />;
  if (predict) return <AverageSigns onBack={() => setPredict(false)} onNext={onNext} action={screen.action} />;
  return (
    <Frame footer={<MainButton label={screen.action} resultStatus={result === 'solved' ? 'correct' : 'shown'} onPress={onNext} />}>
      <Title>{result === 'solved' ? 'Correct' : screen.title}</Title>
      <View style={[styles.panel, { backgroundColor: p.paper }]}>
        <Average title="Average speed" method="Distance ÷ time" amount={detourDistance} unit="m/s" />
        <Rise style={[styles.secondAverage, { borderTopColor: p.line }]}>
          <Average title="Average velocity" method="Displacement ÷ time" amount={jettyEast} unit="m/s east" />
        </Rise>
      </View>
      <View style={styles.axisChoice}>
        <ToolButton label="Test the signs" onPress={() => setPredict(true)} />
      </View>
    </Frame>
  );
}

function AverageSigns({ onBack, onNext, action }: { onBack: () => void; onNext: () => void; action: string }) {
  const { palette: p } = useTheme();
  const [choice, setChoice] = useState<'Speed' | 'Velocity'>();
  const [missed, setMissed] = useState(false);
  const [checked, setChecked] = useState(false);
  const signedVelocity = rate(lineDisplacement(eastPositions.start, eastPositions.finish, false), harbourTime);
  function check() {
    if (choice === 'Velocity') {
      feedback.right();
      setChecked(true);
    } else if (choice && !missed) {
      feedback.wrong();
      setMissed(true);
    }
  }
  return <Frame center stillContent footer={<MainButton label={checked ? action : 'Check'}
    resultStatus={checked ? 'correct' : missed ? 'incorrect' : undefined}
    disabled={!checked && (!choice || missed)} onPress={checked ? onNext : check} />}>
    <Title>{checked ? 'Only the sign changes' : 'Which sign changes?'}</Title>
    {checked ? <>
      <View style={[styles.signReadout, { backgroundColor: p.paper }]} accessibilityLiveRegion="polite">
        <View style={styles.signRow}><Text style={[styles.caption, { color: p.muted }]}>Average speed</Text>
          <Text style={[styles.value, { color: p.ink }]}>{routeSpeed} m/s</Text></View>
        <View style={styles.signRow}><Text style={[styles.caption, { color: p.muted }]}>Average velocity</Text>
          <Text style={[styles.value, { color: p.ink }]}>{signed(signedVelocity)} m/s</Text></View>
      </View>
      <Body>{`Still ${eastwardVelocity} m/s east. With west positive, east gets a minus sign.`}</Body>
    </> : <>
      <Body>Same journey. Now take west as positive.</Body>
      <OptionList grid>
        {(['Speed', 'Velocity'] as const).map(label => (
          <OptionCard compact key={label} label={label} checked={choice === label}
            state={choice === label ? missed ? 'wrong' : 'selected' : 'idle'}
            onPress={() => { if (label !== choice) { setChoice(label); setMissed(false); feedback.pick(); } }} />
        ))}
      </OptionList>
      {missed && <Body accessibilityLiveRegion="polite">Which average depends on a direction?</Body>}
    </>}
    <View style={styles.axisChoice}><ToolButton label="Back to the averages" onPress={onBack} /></View>
  </Frame>;
}

function Average({ title, method, amount, unit }: { title: string; method: string; amount: number; unit: string }) {
  const { palette: p } = useTheme();
  return (
    <View style={styles.average}>
      <Text style={[styles.resultTitle, { color: p.ink }]}>{title}</Text>
      <Text style={[styles.caption, { color: p.muted }]}>{method}</Text>
      <Text style={[styles.value, { color: p.ink }]}>{amount} m ÷ {harbourTime} s = {rate(amount, harbourTime)} {unit}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  definition: { gap: 8 },
  setup: { fontSize: 17, lineHeight: 24 },
  trialQuestion: { gap: 7 },
  landing: { width: '100%', aspectRatio: 360 / 136, borderRadius: 20 },
  options: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  harbour: { aspectRatio: harbourWidth / harbourHeight, width: '100%', overflow: 'hidden', borderRadius: 22 },
  boatTarget: { position: 'absolute', width: touch + 6, height: touch + 6, marginLeft: -(touch + 6) / 2,
    marginTop: -(touch + 6) / 2, borderWidth: 1, borderStyle: 'dashed', borderRadius: 15 },
  resultTitle: { fontFamily: font.bodyBold, fontSize: 20, lineHeight: 27 },
  caption: { fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 23 },
  value: { fontFamily: font.bodyBold, fontSize: 24, lineHeight: 31 },
  panel: { padding: 14, gap: 18, borderRadius: 20 },
  axisPanel: { padding: 10, gap: 5, borderRadius: 20 },
  axisGraphic: { width: '100%', aspectRatio: 340 / 145, maxHeight: 195 },
  axisChoice: { gap: 9, alignItems: 'center' },
  measurement: { alignItems: 'center', gap: 4 },
  average: { gap: 4 },
  secondAverage: { borderTopWidth: 1, paddingTop: 16 },
  signReadout: { borderRadius: 16, padding: 14, gap: 8 },
  signRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 },
});
