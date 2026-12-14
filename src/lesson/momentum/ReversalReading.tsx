// A prediction, then a slow-motion freeze at the reversal. The second shot
// starts on the same compressed spring. Only a deliberate replay repeats it.
import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { BACK, M, U } from '@/content/momentum';
import { useMomentumTime } from '@/figures/MomentumDrawing';
import { ForceArrow, SheetScale } from '@/figures/draw';
import { HollowArrow, TROLLEY } from '@/figures/kit';
import { Cart, EndStop, Label, Rail, berry } from '@/figures/momentum/LabKit';
import { fixed, signed } from '@/physics/format';
import { useTheme } from '@/theme/ThemeContext';
import { feedback } from '@/ui/feedback';
import { useReducedMotionPref } from '@/ui/motion';
import { MainButton, OptionCard, PillButton } from '@/ui/parts';
import { Frame } from '../Frame';
import { ReadingNav } from '../screens/ReadingNav';
import { Body, Prompt, TermCard } from '../text';
import { filmFrame } from './observations';

type Phase = 0 | 1 | 2;
const W = 340;
const H = 158;
const WALL = 313;
const FLOOR = 96;
type FilmProps = { phase: Phase; reduce: boolean; ended: boolean; end: (ended: boolean) => void };

function ReversalFilm({ phase, reduce, ended, end }: FilmProps) {
  const { palette: p, level } = useTheme();
  const duration = phase === 1 ? .9 : .7;
  const time = useMomentumTime(phase > 0 && !reduce, duration, String(phase), end);
  const completed = reduce || ended;
  const along = phase === 0 ? 0 : phase - 1 + (completed ? 1 : time / duration);
  const { travel, gap, squeeze, v, p: momentumReading } = filmFrame(along);
  const x = WALL - TROLLEY.w - TROLLEY.buf + (travel - gap) * 145;
  const centre = x + TROLLEY.w / 2;
  const endSpeed = v === 0 ? '0 m/s' : `${signed(v, 1)} m/s`;
  const mode = phase === 0 ? 'Approach' : !completed ? 'Slow motion' : phase === 1 ? 'Maximum compression' : 'On the way back';
  const picture = phase === 0 ? `Trolley A moves at +${U} metres per second towards a wall.`
    : !completed ? 'Slow-motion replay.' : phase === 1
      ? 'The spring is fully compressed. Trolley A is at rest for an instant. Its momentum is zero.'
      : `The spring has expanded. Trolley A moves left at ${BACK} metre per second, with momentum ${signed(-M * BACK, 2)} kilogram metres per second.`;
  const X = (value: number) => 167 + value * 117;
  const color = level(berry).text;
  return <View style={{ width: '100%', maxWidth: 430, aspectRatio: W / H, alignSelf: 'center' }}
    testID="reversal-film" accessible accessibilityRole="image" accessibilityLabel={picture}>
    <SheetScale.Provider value={.84}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} aria-hidden>
        <Label x={9} y={22} text={mode} anchor="start" />
        <Rail y={FLOOR} slim end={WALL} />
        <EndStop x={WALL} y={FLOOR} h={51} />
        <Cart rear={x} floor={FLOOR} tone="A" facing={1} text={`A ${fixed(M, 2)} kg`}
          buffer="spring" squashed={squeeze * 145} />
        {v === 0 ? <Circle cx={centre} cy={38} r={3.5} fill={p.ink} />
          : <HollowArrow from={[centre - v * 20, 38]} to={[centre + v * 20, 38]} color={p.ink} minLen={3} weight="track" />}
        <Label x={centre} y={121} text={`v = ${endSpeed}`} size={15.5} />
        {phase > 0 && <>
          <Path d="M25 137H308M167 130V144" stroke={p.label} strokeWidth={1.6} opacity={.65} />
          {Math.abs(momentumReading) < .02 ? <Circle cx={X(0)} cy={137} r={4.5} fill={color} />
            : <ForceArrow x1={X(0)} x2={X(momentumReading)} y1={137} y2={137} color={color} />}
          <Label x={167} y={156} text={`p = ${signed(momentumReading, 2)} kg m s⁻¹`} color={p.ink} size={15} />
        </>}
        {phase === 0 && <Label x={170} y={147} text="Right is positive" color={p.label} size={15} />}
      </Svg>
    </SheetScale.Provider>
  </View>;
}

export function ReversalReading({ onNext }: { onNext: () => void }) {
  const { palette: p } = useTheme();
  const reduce = useReducedMotionPref();
  const [phase, setPhase] = useState<Phase>(0);
  const [picked, setPicked] = useState<boolean>();
  const [ended, setEnded] = useState(false);
  const [replay, setReplay] = useState(0);
  const ready = phase === 0 ? picked !== undefined : ended || reduce;
  const go = () => {
    if (!ready) return;
    if (phase === 2) return onNext();
    setEnded(false);
    setPhase(phase === 0 ? 1 : 2);
    feedback.step(.45);
  };
  return <Frame key={phase} fig={<ReversalFilm key={`${phase}:${replay}`} phase={phase} reduce={reduce} ended={ended} end={setEnded} />}
    footer={<ReadingNav back={phase > 0 ? () => { setEnded(false); setPhase(phase === 2 ? 1 : 0); } : undefined}>
      <MainButton label={phase === 0 ? 'Freeze impact' : phase === 1 ? 'Play rebound' : 'Try a new trolley'}
        onPress={go} disabled={!ready} />
    </ReadingNav>}>
    {phase === 0 && <>
      <Prompt>Does A ever stop when it bounces back?</Prompt>
      {[true, false].map(stop => <OptionCard key={String(stop)} compact
        label={stop ? 'Yes, for an instant' : 'No, it keeps moving'}
        onPress={() => { feedback.pick(); setPicked(stop); }} state={picked === stop ? 'selected' : 'idle'} />)}
    </>}
    {phase === 1 && <Body>{ready ? picked
      ? 'Yes. For an instant, v and p are zero. The spring is still squeezed.'
      : 'Look at the dot. It stops for an instant before the spring sends it back.'
      : 'Watch the spring squeeze as the trolley slows.'}</Body>}
    {phase === 2 && (ready
      ? <TermCard term="Change in momentum" text="Δp = mv − mu. The trolley comes back, so v is negative. Subtract the positive momentum it had on the way in." />
      : <Body>The spring expands. Watch the arrow change direction.</Body>)}
    {phase > 0 && ready && !reduce && <PillButton label="Replay this shot" color={p.ink} bg={p.selectBg}
      onPress={() => { setEnded(false); setReplay(n => n + 1); }} />}
  </Frame>;
}
