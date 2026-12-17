import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { Fig, PredictScreen } from '@/content/types';
import { SharedSheet } from '@/figures/anim';
import { useTheme } from '@/theme/ThemeContext';
import { radius } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { immediatePress } from '@/ui/motion';
import { MainButton, useVerdictLock } from '@/ui/parts';
import { recordPrimaryPress } from '@/ui/verdict-activation';
import { Frame } from '../Frame';
import { Prompt } from '../text';
import { ForceEvidence } from './ForceEvidence';
import { MechanicsEvidence } from './MechanicsEvidence';
import { MatterEvidence } from './MatterEvidence';
import { mechanicsSetup } from './mechanics-setup';
import { matterSetup } from './matter-data';
import { predictionAction, predictionPrompt } from './prompts';
import { PredictionSetup } from './PredictionSetup';
import { predictionFamily, type PredictionFamily } from './selection';

const evidence = { force: ForceEvidence, mechanics: MechanicsEvidence, matter: MatterEvidence };

/** Retain the complete authored prompt/figure if the companion data are ever missing. */
export function compactEvidenceFor(lessonId: string, screen: PredictScreen): PredictionFamily | undefined {
  const family = predictionFamily(lessonId, screen);
  const fig = screen.fig;
  if (!family || !fig) return;
  if (family === 'mechanics' && mechanicsSetup(fig)?.lesson !== lessonId) return;
  if (family === 'matter' && !matterSetup(lessonId, fig)) return;
  if (lessonId === 'f-ma' && fig.kind === 'crate' && fig.friction === undefined) return;
  if (lessonId === 'terminal-velocity' && fig.kind === 'fall' && (!('cases' in fig.body) || fig.body.cases.length !== 2)) return;
  return family;
}

type Props = {
  lessonId: string;
  screen: PredictScreen & { fig: Fig };
  figN: number;
  family: PredictionFamily;
  choices: ReactNode;
  answered: boolean;
  onNext: () => void;
};

export function CompactPrediction({ lessonId, screen, figN, family, choices, answered, onNext }: Props) {
  const { palette: p } = useTheme();
  const [open, setOpen] = useState(false);
  const [returning, setReturning] = useState(false);
  const locked = useVerdictLock(returning);
  const opener = useRef<ComponentRef<typeof Pressable>>(null);
  const Evidence = evidence[family];
  // At large sizes the cards can occupy a page of their own. Keep the
  // direction question attached to the choices, after the signed readings.
  const collision = lessonId === 'collisions' && family === 'mechanics' && screen.id === 'hook' && screen.fig.kind === 'collide';

  const focusOpener = () => {
    const node = opener.current;
    if (Platform.OS === 'web' && node instanceof HTMLElement) node.focus({ preventScroll: true });
  };
  const show = (event: GestureResponderEvent) => {
    if (locked || open) return;
    // The next full-width button appears under the opener. Don't treat a
    // second tap from the first gesture as closing the apparatus.
    recordPrimaryPress(event.nativeEvent, Platform.OS === 'web');
    feedback.pick();
    focusOpener();
    setReturning(false);
    setOpen(true);
  };
  const close = () => {
    setReturning(true);
    setOpen(false);
    requestAnimationFrame(focusOpener);
  };
  // This is a different composition, not the intro Sheet sliding under
  // newly measured choices. In particular don't let a shared transform
  // bypass the first-layout measurement or move the compact evidence.
  return <SharedSheet.Provider value={null}>
    <View testID="compact-prediction" style={styles.root}>
      <Frame stillContent settleOnOpen figAfterHeading figAfter={room => <Evidence lessonId={lessonId} fig={screen.fig} room={room} />}
        footer={<View style={styles.footer}>
          <View style={styles.primary}>
            <MainButton label={predictionAction(lessonId, screen)} onPress={onNext} disabled={!answered || locked}
              keepToneWhenDisabled={answered && locked}/>
          </View>
          <Pressable ref={opener} {...immediatePress} testID="prediction-setup-open"
            accessibilityRole="button" accessibilityLabel="View full apparatus" aria-expanded={open} aria-disabled={locked}
            accessibilityState={{ expanded: open, disabled: locked }}
            onPress={show} style={({ pressed }) => [styles.opener,
              { borderColor: p.lineStrong, backgroundColor: pressed ? p.selectBg : p.paper }]}>
            <Svg width={24} height={24} viewBox="0 0 24 24" aria-hidden>
              <Path d="M4 10V4h6 M14 4h6v6 M20 14v6h-6 M10 20H4v-6" fill="none"
                stroke={p.ink} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
          </Pressable>
        </View>}>
        <Prompt key="question">{collision ? 'The putty joins A and C.' : predictionPrompt(lessonId, screen)}</Prompt>
        {collision ? <View key="direction" style={styles.direction}>
          <Prompt>Which way after impact?</Prompt>
          {choices}
        </View> : choices}
      </Frame>
    </View>
    {open && <PredictionSetup fig={screen.fig} figN={figN} onClose={close}/>}
  </SharedSheet.Provider>;
}

const styles = StyleSheet.create({
  root: { flex: 1, minHeight: 0 },
  footer: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  primary: { flex: 1, minWidth: 0 },
  direction: { gap: 10 },
  opener: { width: 50, height: 50, alignItems: 'center', justifyContent: 'center', borderRadius: radius.m, borderWidth: 1 },
});
