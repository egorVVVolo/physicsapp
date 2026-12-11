import { useEffect, useId, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedProps, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import type { LabScreen } from '@/content/types';
import { frameInterval, frameSample, trainExample, type MotionFrame, type TrainSetup } from '@/physics/relative-motion';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { useReducedMotionPref } from '@/ui/motion';
import { MainButton } from '@/ui/parts';
import { Frame } from '../Frame';
import { Body, Title } from '../text';
import { ToolButton } from './Controls';

type Viewpoint = 0 | 1;
const platform: MotionFrame = 'platform';
const carriage: MotionFrame = 'carriage';
const walkingChoices = [2, 4, 5] as const;
const origin = 112;
const scale = 12;
const AnimatedGroup = Animated.createAnimatedComponent(G);
const web = Platform.OS === 'web';

function signed(value: number) {
  return value === 0 ? '0' : value < 0 ? '−' + Math.abs(value) : '+' + value;
}

export function RelativeMotionLab({ screen, onNext }: { screen: LabScreen; onNext: () => void }) {
  const challenge = screen.id === 'replay';
  const reduced = useReducedMotionPref();
  const { palette: p } = useTheme();
  const [camera, setCamera] = useState<Viewpoint>(0);
  const [compared, setCompared] = useState(false);
  const [solvedReplay, setSolvedReplay] = useState(false);
  const [walking, setWalking] = useState<number>();
  const [played, setPlayed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const time = useSharedValue(0);
  const viewpoint = useSharedValue<Viewpoint>(0);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; cancelAnimation(time); };
  }, [time]);

  const setup = challenge ? {
    ...trainExample,
    lampStart: trainExample.passengerStart,
    passengerRelativeVelocity: -(walking ?? 0),
  } : trainExample;
  const frame = camera === 0 ? platform : carriage;
  const sample = frameSample(played ? 1 : 0, frame, setup);
  const interval = frameInterval(frame, 1, setup);
  const ground = frameSample(1, platform, setup);
  const right = challenge && played && ground.passenger.velocity === 0;
  const canCompare = challenge ? solvedReplay : played || compared;
  const complete = challenge ? right : compared;
  const showResults = played && !playing;
  const cameraReading = !challenge && (playing || played || compared);
  const status = challenge
    ? right
      ? 'The passenger stays beside the lamp while the train moves east.'
      : ground.passenger.velocity > 0
        ? 'The passenger still drifts east. Try walking faster towards the tail.'
        : 'The passenger drifts west of the lamp. Try walking slower.'
    : camera === 0
      ? 'The passenger gains 3 m: 4 m with the train, 1 m back along it.'
      : 'The train is still in this view; the lamp moves west.';

  function finish() {
    if (!mounted.current) return;
    setPlaying(false);
    setPlayed(true);
    if (challenge) {
      if (ground.passenger.velocity === 0) { setSolvedReplay(true); feedback.right(); }
      else feedback.wrong();
    }
  }

  function run() {
    if (playing || (challenge && walking === undefined)) return;
    time.set(0);
    setPlayed(false);
    if (reduced) {
      time.set(1);
      finish();
      return;
    }
    setPlaying(true);
    time.set(withTiming(1, { duration: 950, easing: Easing.linear }, done => {
      if (done) scheduleOnRN(finish);
    }));
  }

  function moveCamera(next: Viewpoint) {
    if (!canCompare || playing || camera === next) return;
    viewpoint.set(next);
    setCamera(next);
    if (!challenge && next === 1) setCompared(true);
    feedback.pick();
  }

  function pickWalk(speed: number) {
    if (playing || walking === speed) return;
    time.set(0);
    setPlayed(false);
    setCamera(0);
    viewpoint.set(0);
    setSolvedReplay(false);
    setWalking(speed);
    feedback.pick();
  }

  const footer = playing
    ? { label: 'Filming…', onPress: run, disabled: true }
    : complete
      ? { label: challenge ? 'Continue' : 'Read the rule', onPress: onNext }
      : !challenge && played
        ? { label: 'Switch to carriage', onPress: () => moveCamera(1) }
        : { label: challenge && played ? 'Run again' : 'Play one second', onPress: run, disabled: challenge && walking === undefined };

  const readings = showResults && <View style={[styles.readings, { borderColor: p.lineStrong }, !challenge && styles.cameraReadings]}
    accessibilityLiveRegion="polite">
    <Reading label="Passenger" value={sample.passenger.velocity} displacement={interval.passenger.change} />
    <Reading label="Platform lamp" value={sample.lamp.velocity} displacement={interval.lamp.change} />
    <Body style={[styles.copy, styles.result, { color: p.ink }]}>{status}</Body>
  </View>;

  return <Frame footer={<MainButton {...footer} />}>
    {!cameraReading && <View key="intro" style={styles.intro}>
      <Title>{screen.title}</Title>
      {!played && !compared && <Body style={[styles.copy, { color: p.muted }]}>{screen.body}</Body>}
    </View>}
    <View key="film" style={styles.scene}>
      {cameraReading && <Text accessibilityRole="header" style={[styles.cameraTitle, { color: p.ink }]}>
        {camera === 0 ? 'Platform camera' : 'Carriage camera'}
      </Text>}
      <TrainFilm setup={setup} time={time} viewpoint={viewpoint} camera={camera} playing={playing} elapsed={played ? 1 : 0} />
      {/* A result is a reading of this frame, not a separate page of numbers. */}
      {!challenge && readings}
      {challenge && !solvedReplay && (
        <View style={styles.controls}>
          <Body style={styles.copy}>Walking towards the tail:</Body>
          <View style={styles.buttons}>
            {walkingChoices.map(speed => <ToolButton key={speed} label={speed + ' m/s'} selected={walking === speed} onPress={() => pickWalk(speed)} disabled={playing} />)}
          </View>
        </View>
      )}
      {canCompare && (challenge || compared) && (
        <View style={styles.buttons} accessibilityLabel="Camera position">
          <ToolButton label="Platform" disabled={playing} selected={camera === 0} toggle onPress={() => moveCamera(0)} />
          <ToolButton label="Carriage" disabled={playing} selected={camera === 1} toggle onPress={() => moveCamera(1)} />
          <ToolButton label="Replay" disabled={playing} onPress={run} />
          {challenge && <ToolButton label="Change speed" disabled={playing} onPress={() => {
            time.set(0);
            viewpoint.set(0);
            setCamera(0);
            setWalking(undefined);
            setSolvedReplay(false);
            setPlayed(false);
          }} />}
        </View>
      )}
    </View>
    {challenge && readings}
  </Frame>;
}

function Reading({ label, value, displacement }: { label: string; value: number; displacement: number }) {
  const { palette: p } = useTheme();
  return <View style={styles.reading}>
    <Text style={[styles.figureLabel, { color: p.muted }]}>{label}</Text>
    <Text style={[styles.measurement, { color: p.ink }]}>{signed(value)} m/s</Text>
    <Text style={[styles.delta, { color: p.muted }]}>{signed(displacement)} m in 1 s</Text>
  </View>;
}

const metres = (value: number) => value + (Math.abs(value) === 1 ? ' metre' : ' metres');

function TrainFilm({ setup, time, viewpoint, camera, playing, elapsed }: {
  setup: TrainSetup; time: SharedValue<number>; viewpoint: SharedValue<Viewpoint>;
  camera: Viewpoint; playing: boolean; elapsed: number;
}) {
  const { dark } = useTheme();
  const key = 'train-' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const atRest = frameSample(elapsed, camera === 0 ? platform : carriage, setup);
  const trainMotion = useFilmTranslation('train', time, viewpoint, setup);
  const lampMotion = useFilmTranslation('lamp', time, viewpoint, setup);
  const passengerMotion = useFilmTranslation('passenger', time, viewpoint, setup);
  const sky = dark ? '#29414B' : '#E5F0E7';
  const horizon = dark ? '#182B33' : '#AACBC3';
  const line = dark ? '#D8E9E5' : '#173B3D';
  const ground = dark ? '#273739' : '#D9D5BC';
  const rail = dark ? '#758A85' : '#57736D';
  const description = (camera === 0 ? 'Platform camera. ' : 'Carriage camera. ') + (playing
    ? 'One second of motion is playing.'
    : `At ${elapsed} ${elapsed === 1 ? 'second' : 'seconds'}, passenger at ${metres(atRest.passenger.position)} and lamp at ${metres(atRest.lamp.position)}. East is right and positive.`);

  return <View style={styles.film} accessible accessibilityRole="image" accessibilityLabel={description}>
    <Svg width="100%" height="100%" viewBox="0 0 360 174" aria-hidden>
      <Defs>
        <LinearGradient id={key + 'sky'} x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%" stopColor={sky} /><Stop offset="100%" stopColor={horizon} />
        </LinearGradient>
        <LinearGradient id={key + 'car'} x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%" stopColor="#F4E4BD" /><Stop offset="72%" stopColor="#DFC893" /><Stop offset="73%" stopColor="#246854" /><Stop offset="100%" stopColor="#184537" />
        </LinearGradient>
      </Defs>
      <Rect width={360} height={174} fill={'url(#' + key + 'sky)'} />
      <Path d="M0 81H360V174H0Z" fill={ground} />
      <Path d="M0 94H360M0 123H360M0 130H360" stroke={rail} strokeWidth={2} fill="none" />
      <AnimatedGroup transform={'translate(' + (origin + scale * atRest.lamp.position) + ' 0)'} animatedProps={lampMotion}>
        <Path d="M0 83V30h20" stroke={line} strokeWidth={3} fill="none" strokeLinecap="round" />
        <Path d="M9 29q4-8 9-8t8 8z" fill={line} />
        <Path d="M-6 83h12" stroke={line} strokeWidth={2} strokeLinecap="round" />
      </AnimatedGroup>
      <AnimatedGroup transform={'translate(' + (origin + scale * atRest.train.position) + ' 0)'} animatedProps={trainMotion}>
        <Circle cx={-66} cy={116} r={8} fill="#192B2A" />
        <Circle cx={65} cy={116} r={8} fill="#192B2A" />
        <Path d="M-98 116V74q3-13 17-13H77q20 0 25 15l8 40Z" fill={'url(#' + key + 'car)'} stroke="#193D36" strokeWidth={2} strokeLinejoin="round" />
        <Path d="M-85 67H78" stroke="#FDF2CF" strokeWidth={2} strokeLinecap="round" />
        <Rect x={-82} y={74} width={156} height={27} rx={4} fill={dark ? '#36575C' : '#BBD6CF'} stroke="#34665C" strokeWidth={1.2} />
        <Path d="M-56 74v27m27-27v27m27-27v27m27-27v27m27-27v27" stroke="#4F776B" strokeWidth={1.2} />
        <Path d="M80 76h12l6 13H80Z" fill="#739D94" stroke="#34665C" strokeWidth={1.2} />
      </AnimatedGroup>
      <AnimatedGroup transform={'translate(' + (origin + scale * atRest.passenger.position) + ' 0)'} animatedProps={passengerMotion}>
        <Circle cx={0} cy={80} r={4.5} fill="#A64422" stroke="#FFF4E0" strokeWidth={1.4} />
        <Path d="M-7 96v-3q0-6 7-6t7 6v3z" fill="#A64422" stroke="#FFF4E0" strokeWidth={1.4} />
      </AnimatedGroup>
      <Path d="M20 146H339m-7-5 7 5-7 5" fill="none" stroke={line} strokeWidth={1.6} />
      <SvgText x={21} y={166} fill={line} fontFamily={font.bodySemi} fontSize={17}>{playing ? 'Filming…' : elapsed + ' s'}</SvgText>
      <SvgText x={338} y={166} textAnchor="end" fill={line} fontFamily={font.bodySemi} fontSize={17}>+ East</SvgText>
    </Svg>
  </View>;
}

function useFilmTranslation(
  object: 'train' | 'lamp' | 'passenger', time: SharedValue<number>, viewpoint: SharedValue<Viewpoint>, setup: TrainSetup,
) {
  return useAnimatedProps<{ transform?: string; matrix?: number[] }>(() => {
    const sample = frameSample(time.get(), viewpoint.get() === 0 ? 'platform' : 'carriage', setup);
    const x = origin + scale * sample[object].position;
    return web ? { transform: 'translate(' + x + ' 0)' } : { matrix: [1, 0, 0, 1, x, 0] };
  });
}

const styles = StyleSheet.create({
  intro: { gap: 8 },
  scene: { gap: 12 },
  cameraTitle: { fontFamily: font.displaySemi, fontSize: 23, lineHeight: 28 },
  copy: { fontSize: 18, lineHeight: 25 },
  film: { width: '100%', aspectRatio: 360 / 174, borderRadius: radius.m, overflow: 'hidden' },
  controls: { gap: 8 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  readings: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingVertical: 9, borderTopWidth: StyleSheet.hairlineWidth },
  cameraReadings: { borderTopWidth: 0, paddingVertical: 0, gap: 7 },
  reading: { flexGrow: 1, flexBasis: 105 },
  measurement: { fontFamily: font.bodyBold, fontSize: 24, lineHeight: 29 },
  figureLabel: { fontFamily: font.bodyMedium, fontSize: 16 },
  delta: { fontFamily: font.body, fontSize: 16, lineHeight: 22 },
  result: { width: '100%' },
});
