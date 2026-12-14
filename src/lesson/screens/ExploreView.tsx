// Explore: drag the slider, the figure follows the model at once; then a light question with inline
// feedback ("That's right."). Not counted in the honest tally: it is part of learning, not a test.
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import type { ExploreScreen } from '@/content/types';
import { fixed, signed } from '@/physics/format';
import { Sheet } from '@/figures/Sheet';
import { shuffled } from '@/session/shuffle';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { Mark, MainButton, OptionCard, OptionList } from '@/ui/parts';
import { Slider } from '@/ui/Slider';
import { feedback } from '@/ui/feedback';
import { Frame } from '../Frame';
import { comparison } from '../energy/comparison';
import { EnergyComparison, EnergyTest } from '../energy/EnergyComparison';
import { trialPrompt } from '../materials/trial-prompt';
import { ToolButton } from '../motion/Controls';
import { Instruction, Prompt } from '../text';
import { ForceTest } from '../forces/ForceTest';
import { forceTrial } from '../forces/force-trial';

export function ExploreView({ screen, figN, onNext }: { screen: ExploreScreen; figN: number; onNext: () => void }) {
  const { palette: p } = useTheme();
  const { width, height } = useWindowDimensions();
  const phone = width <= 520;
  const shortPhone = phone && height <= 680;
  const [answering, setAnswering] = useState(false);
  const showModel = !phone || !answering;
  const sl = screen.slider;
  const [value, setValue] = useState(sl.start ?? (screen.fig.kind === 'lift' ? screen.fig.a : sl.min));
  const [moved, setMoved] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const [wrong, setWrong] = useState<string[]>([]);
  const q = screen.question;
  const force = useMemo(() => forceTrial(screen, value), [screen, value]);
  const [testing, setTesting] = useState(false);
  const options = useMemo(() => shuffled(screen.question.options, screen.id), [screen]);
  const solved = sel !== null && q.options.find((o) => o.id === sel)?.correct === true;
  const hint = sel && !solved ? q.options.find((o) => o.id === sel)?.hint : null;
  const formatValue = (v: number) => `${sl.symbol} = ${sl.signed ? signed(v, sl.dp) : fixed(v, sl.dp)}${sl.unit === '°' ? '' : ' '}${sl.unit}`;

  // A prediction unlocks a side-by-side experiment. Preserve the actual last
  // slider setting and prior choices when stepping back to the original rig.
  const [revisiting, setRevisiting] = useState(false);
  const [trial, setTrial] = useState<number>();
  const pair = useMemo(() => comparison(screen), [screen]);
  const rig = solved && pair;
  if (rig && (!revisiting || answering)) return <EnergyComparison rig={rig} setting={value} why={q.right}
    index={trial ?? rig.start} setIndex={setTrial}
    onBack={() => { setRevisiting(true); setAnswering(false); }} onNext={onNext} />;

  if (testing && pair && !solved) return <EnergyTest rig={pair} onBack={() => setTesting(false)} />;
  if (testing && force) return <ForceTest trial={force} figN={figN} onBack={() => setTesting(false)} />;
  const back = <ToolButton label="Back to the model" onPress={() => setAnswering(false)} />;
  const action = force?.action ?? (!solved && pair?.action);
  const experiment = action && sel !== null && (!phone || answering) ? (
    <View style={styles.inline}>
      {phone && <View style={styles.returnControl}>{back}</View>}
      <View style={styles.track}>
        <ToolButton label={action} onPress={() => setTesting(true)} />
      </View>
    </View>
  ) : null;
  // Keep the clue and a way back together. The paired Energy questions
  // have no use for a disabled Continue; other experiments keep their flow.
  const retry = phone && !solved && (experiment || (answering && pair && back));
  const returnToModel = phone ? back :
    <Instruction>{solved ? 'You can keep moving the slider.' : 'Tap an answer. You can keep moving the slider.'}</Instruction>;
  // The short-phone receipt has the chosen answer and its explanation,
  // not two disabled distractors pushing the reason onto a second page.
  const choices = force && shortPhone && solved ? options.filter(o => o.id === sel) : options;
  const next = <MainButton label={rig ? 'Return to comparison' : phone && showModel ? 'Go to question' : 'Continue'}
    onPress={rig || (phone && showModel) ? () => setAnswering(true) : onNext}
    disabled={phone && showModel ? !moved : !solved} />;

  return (
    <Frame scrollToTop={answering ? 1 : 0} footer={retry || next}>
      {showModel && <Prompt>{force?.instruction ?? screen.instruction}</Prompt>}
      {showModel && <View style={styles.model}>
        <Sheet fig={screen.fig} n={figN} live={value} />
        <View style={shortPhone && styles.shortSlider}>
          <View style={shortPhone && styles.track}>
            <Slider compact={shortPhone}
        value={value}
        min={sl.min}
        max={sl.max}
        step={sl.step}
        tick={sl.tick}
        label={sl.label}
        format={formatValue}
        formatEnd={(v) => (sl.signed ? signed(v, 0) : sl.unit === '°' ? `${fixed(v, 0)}°` : fixed(v, sl.dp === 0 ? 0 : 1))}
        onChange={(v) => {
          feedback.step((v - sl.min) / (sl.max - sl.min));
          setValue(v);
          setMoved(true);
        }}
      />
          </View>
          {shortPhone && <Text style={[styles.inlineText, { color: p.ink }]} accessibilityLiveRegion="polite">
          {formatValue(value)}
        </Text>}
        </View>
      </View>}
      {moved && (!phone || answering) && (
        <>
          <Prompt>{force?.prompt ?? (showModel ? q.prompt : trialPrompt(screen, value))}</Prompt>
          <OptionList>
            {choices.map((o) => (
              <OptionCard
                key={o.id}
                label={o.label} checked={o.id === sel}
                state={solved && o.id === sel ? 'right' : wrong.includes(o.id) ? (o.id === sel ? 'wrong' : 'dim') : solved ? 'dim' : 'idle'}
                disabled={solved || wrong.includes(o.id)}
                onPress={() => {
                  setSel(o.id);
                  if (o.correct) feedback.right();
                  else {
                    feedback.wrong();
                    setWrong((w) => [...w, o.id]);
                  }
                }}
              />
            ))}
          </OptionList>
          {solved && (
            <View style={styles.model}>
              <View style={styles.inline}>
                <Mark kind="ok" color={p.ok} size={18} />
                <Text accessibilityLiveRegion="polite" style={[styles.inlineText, force && styles.track, { color: p.okText }]}>{force?.right ?? q.right}</Text>
              </View>
              {experiment}
            </View>
          )}
          {hint && <Text accessibilityLiveRegion="polite" style={[styles.inlineText, { color: p.badText }]}>{hint}</Text>}
          {!retry && !experiment && returnToModel}
          {!phone && !solved && experiment}
        </>
      )}
    </Frame>
  );
}

const styles = StyleSheet.create({
  model: { gap: 6 },
  shortSlider: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  track: { flex: 1, minWidth: 0 },
  returnControl: { flex: 1.25 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  inlineText: { fontFamily: font.bodyMedium, fontSize: 17, lineHeight: 24 },
});
