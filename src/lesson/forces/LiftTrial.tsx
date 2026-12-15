import { useContext, useLayoutEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import A, { useAnimatedProps, useDerivedValue, useSharedValue, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, G, Line, Path, Rect, Text as Note } from 'react-native-svg';
import type { LiftFig, Option } from '@/content/types';
import { keepUnits } from '@/content/units';
import { PlayerActive, SheetVisible } from '@/figures/anim';
import { Bo } from '@/figures/story/bo';
import { fixed } from '@/physics/format';
import { useTheme } from '@/theme/ThemeContext';
import { font, levelPalette, radius } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { immediatePress, useReducedMotionPref } from '@/ui/motion';
import { VerdictButton } from '@/ui/parts';
import { recordPrimaryPress, verdictActivation } from '@/ui/verdict-activation';
import { Frame } from '@/lesson/Frame';
import { useActiveTiming } from '@/lesson/motion/active-timing';
import { EvidencePlate } from '@/lesson/predictions/PredictionPlate';
import { Body, Title } from '@/lesson/text';
import { liftNeedle, liftTrial, liftTrialAt } from './lift-trial';

const Group = A.createAnimatedComponent(G);
const web = Platform.OS === 'web';
const Needle = A.createAnimatedComponent(Line);

type TrialProps = { fig: LiftFig; forecast: Pick<Option,'id'|'label'>; onNext: () => void };

export function LiftTrial(props: TrialProps) {
  const routeActive = useContext(PlayerActive) !== false;
  const [visible, setVisible] = useState(false);
  return <PlayerActive.Provider value={routeActive && visible}>
    <Ride {...props} onVisible={setVisible} />
  </PlayerActive.Provider>;
}

function Ride({ fig, forecast, onNext, onVisible }: TrialProps & { onVisible: (value: boolean) => void }) {
  const { palette: p } = useTheme();
  const reduced = useReducedMotionPref();
  const clock = useSharedValue(reduced ? liftTrial.end : 0);
  const timing = useActiveTiming(clock);
  const [running, setRunning] = useState(!reduced);
  const [still, setStill] = useState<0 | 1 | 2>(2);
  const atRest = fixed(fig.m,1);
  const initial = 'Watch the scale as the lift starts moving upwards.';
  const seen = 'The reading rises as Bo speeds up, then returns to the mark even while he goes up.';
  const note = running ? initial : still === 0 ? 'Before the lift moves, the reading is on the starting mark.'
    : still === 1 ? 'As the lift picks up speed, the reading goes above the starting mark.' : seen;

  function play() {
    setRunning(true);
    timing.play(0, liftTrial.end, 1000 * liftTrial.end, () => setRunning(false));
  }

  function showReadings() {
    timing.jump(liftTrial.end);
    setStill(2);
    setRunning(false);
  }

  // The panel measures before it appears. PlayerActive arms playback only
  // once the apparatus can actually be seen; reduced motion shows the receipt.
  useLayoutEffect(() => {
    if (reduced) showReadings();
    else if (clock.get() < liftTrial.end) play();
  }, [reduced]);

  function optional(event: GestureResponderEvent) {
    const press = event.nativeEvent;
    const pointer = Platform.OS === 'web' ? 'detail' in press && Number(press.detail) > 0 : 'pageX' in press;
    if (pointer && verdictActivation().lockMs > 0) return;
    recordPrimaryPress(press, Platform.OS === 'web');
    feedback.pick();
    if (reduced) {
      const next = still === 2 ? 0 : still === 0 ? 1 : 2;
      setStill(next);
      timing.jump(next === 0 ? 0 : next === 1 ? liftTrial.wait + 0.5 : liftTrial.end);
    } else if (running) showReadings();
    else play();
  }

  const action = reduced ? still === 2 ? 'Before lift' : still === 0 ? 'At pickup' : 'At steady speed'
    : running ? 'Show readings' : 'Replay lift';
  return <View style={styles.root} testID="lift-trial">
    <Frame stillContent settleOnOpen footer={null} answerFooter={<VerdictButton label="Check at rest" onPress={onNext} />}>
      <Title>Watch the scale</Title>
      <View style={styles.art}>
        <LiftArt clock={clock} atRest={atRest} a={fig.a} running={running} still={still} onVisible={onVisible} />
        <Pressable {...immediatePress} accessibilityRole="button" accessibilityLabel={action}
          onPress={optional}
          style={({ pressed }) => [styles.optional, { backgroundColor: pressed ? p.selectBg : p.paper }]}>
          <Text style={[styles.action, { color: p.forceText }]}>{action}</Text>
        </Pressable>
      </View>
      <View style={styles.notes}>
        <Text style={[styles.forecast, { color: p.muted }]}>{'You picked: ' + forecast.label}</Text>
        <Body style={styles.cause} accessibilityLiveRegion="polite">{keepUnits(note)}</Body>
      </View>
    </Frame>
  </View>;
}

function LiftArt({ clock, atRest, a, running, still, onVisible }: {
  clock: SharedValue<number>; atRest: string; a: number; running: boolean; still: 0 | 1 | 2; onVisible: (value: boolean) => void;
}) {
  const { palette: p, level } = useTheme();
  const violet = level(levelPalette.forces);
  const visible = useContext(SheetVisible);
  useLayoutEffect(() => { onVisible(visible); }, [visible, onVisible]);
  const range = Math.max(0.01, liftTrialAt(liftTrial.end, a).distance);
  const model = useDerivedValue(() => liftTrialAt(clock.get(), a));
  const lift = useAnimatedProps<{transform?: string; matrix?: number[]}>(() => {
    const dy = -44 * model.get().distance / range;
    return web ? { transform: `translate(0 ${dy})` } : { matrix: [1,0,0,1,0,dy] };
  });
  const previewTime = running || still === 0 ? 0 : still === 1 ? liftTrial.wait + 0.5 : liftTrial.end;
  const preview = liftTrialAt(previewTime, a);
  const previewY = 107 - 43 * liftNeedle(previewTime);
  const arrow = useAnimatedProps(() => ({ opacity: model.get().speed > 0 ? 1 : 0 }));
  const y = useDerivedValue(() => 107 - 43 * liftNeedle(clock.get()));
  const needle = useAnimatedProps(() => ({ y1: y.get(), y2: y.get() }));
  const rest = useAnimatedProps(() => ({ opacity: model.get().phase === 'rest' ? 1 : 0 }));
  const pickup = useAnimatedProps(() => ({ opacity: model.get().phase === 'pickup' ? 1 : 0 }));
  const steady = useAnimatedProps(() => ({ opacity: model.get().phase === 'steady' ? 1 : 0 }));

  const summary = running
    ? `A lift moving beside a scale with its resting ${atRest} kilogram reading marked.`
    : still === 0 ? `The lift is stationary and the needle sits at the starting ${atRest} kilogram mark.`
      : still === 1 ? 'The lift moves upwards and gains speed. The scale reads above the start mark.'
      : `At rest, the scale reads ${atRest} kilograms. While the lift speeds up it reads higher. At steady upward speed it returns to the resting reading.`;
  return <View testID="lift-trial-apparatus">
    <EvidencePlate summary={summary}>
      <Svg width="100%" height={180} viewBox="0 0 288 180" aria-hidden>
        <Note x={71} y={22} textAnchor="middle" fill={p.ink} fontFamily={font.displaySemi} fontSize={19}>Lift</Note>
        <Note x={220} y={22} textAnchor="middle" fill={p.ink} fontFamily={font.displaySemi} fontSize={19}>Scale</Note>
        <Path d="M19 34V154M121 34V154 M19 46h7m-7 23h7m-7 23h7m-7 23h7m-7 23h7 M114 46h7m-7 23h7m-7 23h7m-7 23h7m-7 23h7"
          fill="none" stroke={p.faint} strokeWidth={1.5} />
        <Group transform={`translate(0 ${-44 * preview.distance / range})`} animatedProps={lift} testID="lift-trial-car">
          <Rect x={29} y={78} width={82} height={73} rx={7} fill={violet.soft} stroke={violet.text} strokeWidth={1.7} />
          <Path d="M34 145h72m-68 -61h62" fill="none" stroke={violet.text} strokeWidth={1.5} opacity={0.64} />
          <Rect x={44} y={137} width={53} height={8} rx={2} fill={p.drawFillDark} />
          <Bo x={70} y={138} k={0.37} />
        </Group>
        <Group opacity={preview.speed > 0 ? 1 : 0} animatedProps={arrow}>
          <Path d="M135 108V61m-6 6 6 -6 6 6" fill="none" stroke={violet.text} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
        </Group>
        <Rect x={162} y={39} width={112} height={98} rx={10} fill={p.page} />
        <Line x1={253} y1={51} x2={253} y2={122} stroke={p.faint} strokeWidth={1.5} />
        <Line x1={171} y1={107} x2={267} y2={107} stroke={p.muted} strokeDasharray="4 4" strokeWidth={1.5} testID="lift-trial-baseline" />
        <Needle x1={183} x2={253} y1={previewY} y2={previewY} animatedProps={needle} stroke={violet.text} strokeWidth={4} strokeLinecap="round" testID="lift-trial-needle" />
        <Circle cx={253} cy={107} r={3} fill={p.muted} />
        <Note x={218} y={158} textAnchor="middle" fill={p.muted} fontFamily={font.bodyMedium} fontSize={16}>{`${atRest} kg at rest`}</Note>
        <Group opacity={preview.phase === 'rest' ? 1 : 0} animatedProps={rest}><Note x={73} y={171} textAnchor="middle" fontSize={16} fill={p.ink} fontFamily={font.bodySemi}>At rest</Note></Group>
        <Group opacity={preview.phase === 'pickup' ? 1 : 0} animatedProps={pickup}><Note x={73} y={171} textAnchor="middle" fontSize={16} fill={p.ink} fontFamily={font.bodySemi}>Getting faster</Note></Group>
        <Group opacity={preview.phase === 'steady' ? 1 : 0} animatedProps={steady}><Note x={73} y={171} textAnchor="middle" fontSize={16} fill={p.ink} fontFamily={font.bodySemi}>Rising steadily</Note></Group>
      </Svg>
    </EvidencePlate>
  </View>;
}

const styles = StyleSheet.create({
  root: { flex: 1, minHeight: 0 },
  art: { gap: 8 },
  notes: { gap: 7 },
  cause: { fontSize: 17, lineHeight: 23, minHeight: 69 },
  forecast: { fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 21 },
  optional: { minHeight: 44, alignSelf: 'flex-start', justifyContent: 'center', paddingHorizontal: 10, paddingVertical: 3, borderRadius: radius.s },
  action: { fontFamily: font.bodySemi, fontSize: 16, lineHeight: 21 },
});
