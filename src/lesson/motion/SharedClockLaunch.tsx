import { useLayoutEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';
import type { LabScreen } from '@/content/types';
import { keepUnits } from '@/content/units';
import { shelfExperiment } from '@/physics/projectile-lesson';
import { cameraFrame, heightReading, shelfCamera, type ShutterHeight, type ShutterTime } from '@/physics/shelf-camera';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius, touch } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { immediatePress, useReducedMotionPref } from '@/ui/motion';
import { VerdictButton } from '@/ui/parts';
import { Frame } from '../Frame';
import { Body, Title } from '../text';
import { useActiveTiming } from './active-timing';
import { ShelfCameraScene } from './ShelfCameraScene';

type Stage = 'shutter' | 'height' | 'measured' | 'landed';
type Clip = { kind: 'photo'; at: ShutterTime; shown?: boolean } | { kind: 'floor' };
const gate = cameraFrame(shelfCamera.times[1]);
const seconds = (t: number) => `${t.toFixed(2)} s`;
const metres = (x: number) => `${x.toFixed(2)} m`;

export function SharedClockLaunch({ onNext }: { screen: LabScreen; onNext: () => void }) {
  const { palette: p } = useTheme();
  const reduced = useReducedMotionPref();
  const clock = useSharedValue(0);
  const timing = useActiveTiming(clock);
  const nextClip = useRef<Clip | null>(null);
  const [clip, setClip] = useState<Clip | null>(null);
  const [stage, setStage] = useState<Stage>('shutter');
  const [shutter, setShutter] = useState<ShutterTime>();
  const [exposed, setExposed] = useState<ShutterTime>();
  const [shutterShown, setShutterShown] = useState(false);
  const [height, setHeight] = useState<ShutterHeight>();
  const [part, setPart] = useState(0);
  const photo = exposed === undefined ? null : cameraFrame(exposed);
  const truth = height === undefined ? null : heightReading(height);

  function finish(run: Clip) {
    if (nextClip.current !== run) return;
    nextClip.current = null;
    setClip(null);
    if (run.kind === 'floor') setStage('landed');
    else {
      setExposed(run.at);
      setShutterShown(!!run.shown);
      if (cameraFrame(run.at).alignment === 'on') setStage('height');
    }
    setPart(n => n + 1);
  }

  function play(run: Clip) {
    if (nextClip.current) return;
    nextClip.current = run;
    const from = run.kind === 'floor' ? gate.time : 0;
    const to = run.kind === 'floor' ? shelfExperiment.landingTime : run.at;
    feedback.pick();
    if (reduced) {
      timing.jump(to);
      finish(run);
    } else {
      setClip(run);
      setPart(n => n + 1);
      timing.play(from, to, (to - from) * 2200, () => finish(run));
    }
  }

  function showEnd() {
    const run = nextClip.current;
    if (!run) return;
    timing.jump(run.kind === 'photo' ? run.at : shelfExperiment.landingTime);
    finish(run);
  }

  // An accessibility preference changing during a film should end on the
  // same physical sample as the still path, not leave stale controls running.
  useLayoutEffect(() => {
    if (reduced) showEnd();
  }, [reduced]);

  function checkHeight() {
    if (height === undefined) return;
    feedback.pick();
    setStage('measured');
    setPart(n => n + 1);
  }

  const title = stage === 'shutter' ? 'Set the shutter' : stage === 'height' || stage === 'measured'
    ? 'Read the height' : `A tie at ${seconds(shelfExperiment.landingTime)}`;
  const action = stage === 'shutter' ? clip ? 'Show photo' : 'Take photo'
    : stage === 'height' ? 'Check height' : stage === 'measured' ? clip ? 'Show landing' : 'Run to the floor' : 'Use the shared time';
  const disabled = !clip && (stage === 'shutter' ? shutter === undefined || shutter === exposed
    : stage === 'height' && height === undefined);
  const onPress = clip ? showEnd : stage === 'shutter'
    ? () => { if (shutter !== undefined && shutter !== exposed) play({ kind: 'photo', at: shutter }); }
    : stage === 'height' ? checkHeight : stage === 'measured' ? () => play({ kind: 'floor' }) : onNext;

  let note: string;
  if (stage === 'shutter') {
    if (clip) note = 'Track the ball’s sideways motion.';
    else if (photo) {
      const early = photo.alignment === 'early';
      note = `${metres(photo.across)} from launch. ${metres(Math.abs(photo.offset))} ${early ? 'short of the line. Try a later time.' : 'past the line. Try an earlier time.'}`;
    } else {
      note = `A ball leaves a shelf horizontally at ${shelfExperiment.horizontalSpeed} m/s. Photograph it at the ${metres(shelfCamera.mark)} line. Ignore air drag.`;
    }
  } else if (stage === 'height') {
    note = `Both leave the same ${metres(shelfExperiment.height)} shelf together. One drops ${metres(gate.fall)}. How high is the launched ball above the floor?`;
  } else if (stage === 'measured') {
    const why = truth === 'fall' ? `${metres(height!)} is the drop, not the height.`
      : truth === 'start' ? `${metres(height!)} was the starting height.` : `They fell ${metres(gate.fall)} from ${metres(shelfExperiment.height)}.`;
    note = clip ? 'Follow the line through both balls to the floor.' : `${why} Both are ${metres(gate.height)} above the floor.`;
  } else {
    note = `The launched ball went ${metres(shelfExperiment.range)} across. Both started with zero vertical speed, so gravity kept their heights equal.`;
  }

  const resultStatus = clip ? undefined
    : stage === 'shutter' && photo && shutter === exposed ? 'incorrect'
    : stage === 'height' && height === undefined ? shutterShown ? 'shown' : 'correct'
    : stage === 'measured' && truth ? truth === 'correct' ? 'correct' : 'incorrect' : undefined;

  return <Frame stillContent scrollToTop={part}
    footer={<VerdictButton key={action} label={action} resultStatus={resultStatus} onPress={onPress} disabled={disabled} />}>
    <Title key="title">{title}</Title>
    <ShelfCameraScene key="camera" clock={clock} horizon={stage === 'shutter'} running={!!clip}
      exposure={stage === 'shutter' && !clip ? exposed : undefined}
      reveal={stage === 'measured' || stage === 'landed'} landed={stage === 'landed'}
      guess={stage === 'measured' && !clip && truth !== 'correct' ? height : undefined} />
    <View key="answer" style={styles.answer}>
      <Body style={styles.copy} accessibilityLiveRegion="polite">{keepUnits(note)}</Body>
      {stage === 'shutter' && <>
        <View style={styles.options}>
          {shelfCamera.times.map(t => <Pick key={t} label={seconds(t)} selected={t === shutter} disabled={!!clip}
            onPress={() => { feedback.pick(); setShutter(t); }} />)}
        </View>
        {!!photo && !clip && <Quiet label="Show shutter time" onPress={() => play({ kind: 'photo', at: gate.time, shown: true })} />}
      </>}
      {stage === 'height' && <View style={styles.options}>
        {shelfCamera.heights.map(h => <Pick key={h} label={metres(h)} selected={h === height}
          onPress={() => { feedback.pick(); setHeight(h); }} />)}
      </View>}
      {stage === 'measured' && !clip && truth !== 'correct' && <Quiet label="Try another height" onPress={() => {
        setHeight(undefined);
        setStage('height');
        setPart(n => n + 1);
      }} />}
    </View>
  </Frame>;
}

function Pick({ label, selected, disabled = false, onPress }: {
  label: string; selected: boolean; disabled?: boolean; onPress: () => void;
}) {
  const { palette: p } = useTheme();
  return <Pressable {...immediatePress} accessibilityRole="button" accessibilityLabel={label}
    accessibilityState={{ selected, disabled }} aria-pressed={selected} disabled={disabled}
    style={({ pressed }) => [styles.option, {
      borderColor: selected ? p.select : p.lineStrong,
      backgroundColor: selected || pressed ? p.selectBg : p.page,
    }]} onPress={onPress}>
    <Text style={[styles.optionText, { color: selected ? p.forceText : p.ink }]}>{label}</Text>
  </Pressable>;
}

function Quiet({ label, onPress }: { label: string; onPress: () => void }) {
  const { palette: p } = useTheme();
  return <Pressable {...immediatePress} accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
    style={({ pressed }) => [styles.quiet, { backgroundColor: pressed ? p.selectBg : p.paper }]}>
    <Text style={[styles.quietText, { color: p.forceText }]}>{label}</Text>
  </Pressable>;
}

const styles = StyleSheet.create({
  answer: { gap: 7 },
  copy: { fontSize: 17, lineHeight: 23 },
  options: { flexDirection: 'row', gap: 6 },
  option: { flex: 1, minWidth: 0, minHeight: touch, justifyContent: 'center', alignItems: 'center',
    paddingHorizontal: 4, paddingVertical: 3, borderRadius: radius.m, borderWidth: 1.5 },
  optionText: { fontFamily: font.bodySemi, fontSize: 18, lineHeight: 24, textAlign: 'center' },
  quiet: { minHeight: touch, alignSelf: 'flex-start', justifyContent: 'center', alignItems: 'center',
    borderRadius: radius.m, paddingHorizontal: 10, paddingVertical: 3 },
  quietText: { fontFamily: font.bodySemi, fontSize: 16, lineHeight: 21, textAlign: 'center' },
});
