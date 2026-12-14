// A prediction, then a slow-motion freeze at the reversal. The second shot
// starts on the same compressed spring. Only a deliberate replay repeats it.
import { useLayoutEffect, useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { BACK, M, U } from '@/content/momentum';
import { keepUnits } from '@/content/units';
import { momentum } from '@/physics/momentum';
import { useMomentumTime } from '@/figures/MomentumDrawing';
import { SheetScale } from '@/figures/draw';
import { Cart, EndStop, Label, Rail, berry } from '@/figures/momentum/LabKit';
import { fixed, signed } from '@/physics/format';
import { useTheme } from '@/theme/ThemeContext';
import { feedback } from '@/ui/feedback';
import { useReducedMotionPref } from '@/ui/motion';
import { MainButton, OptionCard, OptionList, PillButton } from '@/ui/parts';
import { Frame } from '../Frame';
import { ReadingNav } from '../screens/ReadingNav';
import { Body, Prompt, TermCard } from '../text';
import { filmFrame } from './observations';
import { closeTrolley, movementCue, REVERSAL_CAMERA as camera } from './camera';

type Phase = 0 | 1 | 2;
const W = 340;
const H = 200;
const FLOOR = 127;
type FilmProps = { phase: Phase; reduce: boolean; ended: boolean; end: (ended: boolean) => void };

function ReversalFilm({ phase, reduce, ended, end }: FilmProps) {
  const { palette: p, level } = useTheme();
  const duration = phase === 1 ? .9 : .7;
  const completed = reduce || ended;
  const time = useMomentumTime(phase > 0 && !completed, duration, String(phase), end);
  // Once a still has shown the measurement, turning motion back on must not
  // start the experiment again or lock the next step.
  useLayoutEffect(() => {
    if (phase > 0 && reduce && !ended) end(true);
  }, [phase, reduce, ended, end]);
  const along = phase === 0 ? 0 : phase - 1 + (completed ? 1 : time / duration);
  const frame = filmFrame(along);
  const { rear, squeezed } = closeTrolley(frame, camera);
  const dir = movementCue(frame.v);
  const endSpeed = dir === 'still' ? '0 m/s' : `${signed(frame.v, 1)} m/s`;
  const mode = phase === 0 ? 'Approach' : !completed ? 'Slow motion' : phase === 1 ? 'Fully compressed' : 'Rebound';
  const picture = phase === 0 ? `Trolley A moves right at ${U} metres per second towards a wall.`
    : !completed ? 'Slow-motion replay.' : phase === 1
      ? 'The spring is fully compressed. Trolley A is at rest for an instant. Its momentum is zero.'
      : `The spring has expanded. Trolley A moves left at ${BACK} metre per second, with momentum ${signed(-M * BACK, 2)} kilogram metres per second.`;
  const color = level(berry).text;
  return <View style={{ width: '100%', maxWidth: 430, aspectRatio: W / H, alignSelf: 'center' }}
    testID="reversal-film" accessible accessibilityRole="image" accessibilityLabel={picture}>
    <SheetScale.Provider value={.84}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} aria-hidden>
        <Label x={12} y={24} text={mode} size={17} anchor="start" />
        {phase === 2 && completed && <Label x={326} y={24} text={`${fixed(M, 2)} kg`} size={17} color={p.label} anchor="end" />}
        <Rail x={15} y={FLOOR} end={camera.wall} />
        <EndStop x={camera.wall} y={FLOOR} h={79} />
        <G transform={`translate(${rear} ${FLOOR}) scale(${camera.scale})`}>
          <Cart rear={0} floor={0} tone="A" facing={1} text="A"
            buffer="spring" squashed={squeezed} />
        </G>
        <Label x={11} y={162} text={`v = ${endSpeed}`} size={28} anchor="start" />
        <G transform={`translate(302 153) scale(${dir === 'left' ? -1 : 1} 1)`}>
          {dir === 'still'
            ? <><Rect x={-16} y={-13} width={32} height={26} rx={8} fill="none" stroke={color} strokeWidth={2.5} />
              <Circle r={5} fill={color} /></>
            : <Path d="M-25 -5H7V-13L24 0 7 13V5H-25Z" fill={color} />}
        </G>
        {phase === 2 && completed && <Label x={12} y={192} text={`p = ${signed(frame.p, 2)} kg m s⁻¹`}
          size={19} color={p.label} anchor="start" />}
      </Svg>
    </SheetScale.Provider>
  </View>;
}

export function ReversalReading({ onNext }: { onNext: () => void }) {
  const { palette: p } = useTheme();
  const reduce = useReducedMotionPref();
  const [phase, setPhase] = useState<Phase>(0);
  const [picked, setPicked] = useState<boolean>();
  const [push, setPush] = useState<boolean>();
  const [ended, setEnded] = useState(false);
  const [replay, setReplay] = useState(0);
  const ready = phase === 0 ? picked !== undefined : ended || reduce;
  const canGo = ready && (phase !== 1 || push !== undefined);
  const go = () => {
    if (!canGo) return;
    if (phase === 2) return onNext();
    setEnded(false);
    if (phase === 0) setPush(undefined);
    setPhase(phase === 0 ? 1 : 2);
    feedback.step(.45);
  };
  return <Frame key={phase} fig={<ReversalFilm key={`${phase}:${replay}`} phase={phase} reduce={reduce} ended={ended} end={setEnded} />}
    footer={<ReadingNav back={phase > 0 ? () => { setEnded(false); setPhase(phase === 2 ? 1 : 0); } : undefined}>
      <MainButton label={phase === 0 ? 'Freeze impact' : phase === 1 ? 'Play rebound' : 'Try a new trolley'}
        onPress={go} disabled={!canGo} />
    </ReadingNav>}>
    {phase === 0 && <>
      <Prompt>Does A ever stop when it bounces back?</Prompt>
      {[true, false].map(stop => <OptionCard key={String(stop)} compact
        label={stop ? 'Yes, for an instant' : 'No, it keeps moving'}
        onPress={() => { feedback.pick(); setPicked(stop); }} state={picked === stop ? 'selected' : 'idle'} />)}
    </>}
    {phase === 1 && (!ready ? <Body>Watch the spring squeeze as the trolley slows.</Body>
      : push === undefined ? <>
        <Prompt>{picked ? 'At rest. Is the wall still pushing?' : 'A did stop. Is the wall still pushing?'}</Prompt>
        <OptionList grid>
          {[true, false].map(answer => <View key={String(answer)} style={{ flexBasis: '47%', flexGrow: 1 }}>
            <OptionCard compact label={answer ? 'Yes' : 'No'} state="idle"
              onPress={() => { feedback.pick(); setPush(answer); }} />
          </View>)}
        </OptionList>
      </> : <Body>{push
        ? 'Yes. The wall pushes left on the squeezed spring. Another instant of that push gives A momentum to the left.'
        : 'Zero speed means zero momentum, not zero force. The wall still pushes left on the compressed spring.'}</Body>)}
    {phase === 2 && (ready
      ? <TermCard term="Change in momentum" text={keepUnits(`Δp = mv − mu. Add Δp to the starting ${signed(momentum(M, U), 2)} to get ${signed(momentum(M, -BACK), 2)} kg m s⁻¹.`)} />
      : <Body>The spring expands. Watch the arrow change direction.</Body>)}
    {phase > 0 && ready && !reduce && <PillButton label="Replay this shot" color={p.ink} bg={p.selectBg}
      onPress={() => { setEnded(false); setReplay(n => n + 1); }} />}
  </Frame>;
}
