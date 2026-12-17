import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import { keepUnits } from '@/content/units';
import { fixed, sig, signed } from '@/physics/format';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius, touch } from '@/theme/tokens';
import { AnswerExplanation } from '@/ui/AnswerExplanation';
import { feedback } from '@/ui/feedback';
import { LessonRadio } from '@/ui/LessonRadio';
import { RadioGroup } from '@/ui/RadioGroup';
import { immediatePress } from '@/ui/motion';
import { MainButton, Mark } from '@/ui/parts';
import { Frame } from '../Frame';
import { ToolButton } from '../motion/Controls';
import { Body, Prompt } from '../text';
import { evidence, flashWorking, pullObservation, reading, type Comparison, type Evidence } from './comparison';
import { ComparisonFigure } from './ComparisonFigure';

function description(t: Evidence) {
  switch (t.kind) {
    case 'pull':
      return `Two fixed ${t.force} N pulls, angles from the right. 60° does ${signed(t.left, 1)} J, 120° does ${signed(t.right, 1)} J.`;
    case 'barrier':
      return `Limit ${t.cap / 1000} kJ. At ${t.speed} m/s, ${t.mass/2} kg carries ${t.light / 1000} kJ and ${t.mass} kg carries ${t.heavy / 1000} kJ.`;
    case 'drop':
      return `At about ${fixed(t.time, 1)} s both are ${fixed(t.height, 0)} m up. Kinetic and potential energy to the nearest joule: ${t.mass} kg, ${fixed(t.light.kinetic, 0)} and ${fixed(t.light.potential, 0)} J. ${2*t.mass} kg, ${fixed(t.heavy.kinetic, 0)} and ${fixed(t.heavy.potential, 0)} J.`;
    case 'gates':
      return `Drag ${t.drag} N, riding power ${t.power} W. ${t.near.distance} m costs ${t.near.work} J in ${t.near.time} s; ${t.far.distance} m costs ${t.far.work} J in ${t.far.time} s.`;
    case 'ramp':
      return `${fixed(t.length, 2)} m ramp. Push ${fixed(t.push, 0)} N, limit ${t.maxPush} N. Floor ${fixed(t.floor, 2)} m, limit ${t.edge} m.`;
    case 'slide':
      return `Exit speed over ${fixed(t.length, 1)} m: original ${fixed(t.original, 2)} m/s, slick ${t.slickFriction} N surface ${fixed(t.slick, 2)} m/s. Limit ${t.max} m/s.`;
    case 'winch': {
      const report = (lift: typeof t.full) => lift.fits
        ? `arrives in ${sig(lift.time, 2)} s` : `has risen ${fixed(lift.rise, 1)} m after ${t.deadline} s`;
      return `Each load is ${t.mass} kg. At full power it ${report(t.full)}. At half power it ${report(t.half)}.`;
    }
  }
}

// The switch is a new physical condition, never a new mark. Put one reason
// by the measurement and leave the full working in Why.
function insight(t: Evidence) {
  switch (t.kind) {
    case 'pull':
      return t.bearing === 90
        ? 'Both pulls lift equally. Only the upward component now does work.'
        : t.bearing === 180
          ? 'The arrows stayed put. Reversing travel flips both signs.'
          : 'Each pull has 10 N along the floor. If you lift instead, will the signs still differ?';
    case 'barrier':
      return t.light > t.cap
        ? `Even the lighter car is ${fixed((t.light - t.cap) / 1000, 1)} kJ over. One more m/s breaks the limit.`
        : t.heavy <= t.cap ? 'Both fit. The lighter car has half the kinetic energy at this speed.'
          : 'Only the lighter car fits. Would one more m/s use up its remaining room?';
    case 'drop':
      return Math.abs(t.height - t.release / 2) < 1e-8
        ? 'Halfway down, kinetic energy matches GPE for both. Which store led just before?'
        : t.height > t.release / 2
          ? 'Both have more GPE. Twice the mass doubles both stores, not the fall time.'
          : 'Kinetic energy now leads. Each stone still has the same total energy as before.';
    case 'gates':
      return t.far.time === 2
        ? `The far gate takes one extra block. Total work doubles, but each second still costs ${t.power} J.`
        : `Each 1 s block costs ${t.power} J at this speed. Two trips, same work per second.`;
    case 'ramp':
      if (t.floor > t.edge + 1e-9) return `The ${t.length} m ramp saves effort but needs ${fixed((t.floor - t.edge) * 100, 0)} cm more floor.`;
      if (t.floor < t.edge - 1e-9) return `The ${t.length} m ramp fits. The same work over less distance needs a bigger push.`;
      return `Longest ramp: ${fixed(t.length, 2)} m. It still needs ${fixed(t.push, 0)} N. Shorter ramps need more.`;
    case 'slide':
      if (t.length === t.longest) return `Even here friction takes only ${fixed(t.heat, 0)} J. Ella still leaves faster than ${t.max} m/s.`;
      return t.original <= t.max
        ? 'The original slide slows her enough. Less friction leaves more energy for motion.'
        : 'Both exits are too fast. A longer slide gives friction more distance to act.';
    case 'winch':
      if (!t.half.fits) return `The same load rises only ${fixed(t.half.rise, 0)} m in ${t.deadline} s. Halve the load to double the rise.`;
      return t.half.time < t.deadline - 1e-9
        ? `The slower lift has ${fixed(t.deadline - t.half.time, 0)} s to spare. How much more could it carry?`
        : `Half power takes twice as long. This load reaches ${t.height} m just as time runs out.`;
  }
}

type Trial = { rig: Comparison; index: number; setIndex: (i: number) => void };

function TrialControls({ rig, index, setIndex }: Trial) {
  const { palette: p } = useTheme();
  const trial = evidence(rig, index);
  return <View style={s.rig}>
    <ComparisonFigure trial={trial} label={description(trial)} />
    <RadioGroup style={s.rail} accessibilityLabel={rig.control}>
      {rig.stops.map((stop, i) => <LessonRadio key={stop} {...immediatePress}
        accessibilityLabel={stop} accessibilityState={{ checked: index === i }}
        style={({ pressed }) => [s.switch, { borderColor: index === i ? p.ink : p.lineStrong,
          backgroundColor: index === i ? p.ink : pressed ? p.selectBg : p.page }]}
        onPress={() => {
          if (i !== index) {
            feedback.pick();
            setIndex(i);
          }
        }}>
        <Text style={[s.label, { color: index === i ? p.page : p.ink }]}>{stop}</Text>
      </LessonRadio>)}
    </RadioGroup>
  </View>;
}

// A wrong prediction opens the apparatus, not the verdict. The scratch
// setting and the solved comparison are independent of each other.
export function EnergyTest({ rig, onBack }: { rig: Comparison; onBack: () => void }) {
  const [index, setIndex] = useState<number>(rig.inspect);
  const sample = evidence(rig, index);
  const cue = sample.kind === 'pull' ? pullObservation(sample.bearing) : rig.observe;
  return <Frame stillContent footer={<MainButton label="Back to question" onPress={onBack} />}>
    <Prompt>{keepUnits(rig.title)}</Prompt>
    <TrialControls rig={rig} index={index} setIndex={setIndex} />
    <Body style={s.reason} accessibilityLiveRegion={sample.kind === 'pull' ? 'polite' : undefined}>{keepUnits(cue)}</Body>
  </Frame>;
}

type Props = Trial & { setting: number; why: string; onNext: () => void; onBack: (event: GestureResponderEvent) => void };

export function EnergyComparison({ rig, setting, index, setIndex, why, onNext, onBack }: Props) {
  const { palette: p } = useTheme();
  const [showWhy, setShowWhy] = useState(false);
  const trial = evidence(rig, index);
  const original = keepUnits(reading(rig, setting));
  const help = useRef<ComponentRef<typeof Pressable>>(null);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    // The chosen option is gone. Keep keyboard navigation inside this trial.
    const frame = requestAnimationFrame(() => {
      if (document.activeElement === document.body && help.current instanceof HTMLElement)
        help.current.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  return <>
    <Frame stillContent footer={<MainButton label="Continue" resultStatus="correct" onPress={onNext} />}>
      <View style={s.head}>
        <Mark kind="ok" size={20} color={p.okText} />
        <Text accessibilityRole="header" accessibilityLabel={'Correct. ' + rig.title}
          style={[s.heading, { color: p.ink }]}>{keepUnits(rig.title)}</Text>
        <Pressable {...immediatePress} ref={help} accessibilityRole="button"
          accessibilityLabel="Why?" accessibilityState={{ expanded: showWhy }}
          onPress={e => {
            if (Platform.OS === 'web' && e.currentTarget instanceof HTMLElement) e.currentTarget.focus({ preventScroll: true });
            feedback.reveal();
            setShowWhy(true);
          }}
          style={({ pressed }) => [s.why, { backgroundColor: p.pillBg, opacity: pressed ? 0.7 : 1 }]}>
          <Text style={[s.label, { color: p.ink }]}>Why?</Text>
        </Pressable>
      </View>
      <TrialControls rig={rig} index={index} setIndex={setIndex} />
      <Body style={s.reason} accessibilityLiveRegion="polite">{keepUnits(insight(trial))}</Body>
      <ToolButton label="Back to the model" onPress={onBack} />
    </Frame>
    {showWhy && <AnswerExplanation onClose={() => setShowWhy(false)} pages={[
      <View key="working" style={{ gap: 16 }}>
        <Body>{original}</Body>
        <Body>{why}</Body>
        {trial.kind === 'drop' && <Body>{keepUnits(flashWorking(trial))}</Body>}
      </View>,
    ]} />}
  </>;
}

const s = StyleSheet.create({
  head: { minHeight: touch, flexDirection: 'row', alignItems: 'center', gap: 8 },
  heading: { flex: 1, fontFamily: font.displaySemi, fontSize: 20, lineHeight: 24 },
  why: { minHeight: touch, paddingHorizontal: 12, justifyContent: 'center', borderRadius: radius.pill },
  rig: { gap: 8 },
  rail: { flexDirection: 'row', gap: 8 },
  switch: { minHeight: touch, flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: radius.m, borderWidth: 1 },
  label: { fontFamily: font.displaySemi, textAlign: 'center', fontSize: 17, lineHeight: 22 },
  reason: { minHeight: 69, fontSize: 17, lineHeight: 23, fontFamily: font.bodyMedium },
});
