import { useState } from 'react';
import { View } from 'react-native';
import { font } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';
import type { Fig, TextScreen } from '@/content/types';
import { keepUnits } from '@/content/units';
import { signed } from '@/physics/format';
import { feedback } from '@/ui/feedback';
import { MainButton, OptionCard, OptionList, PillButton, VerdictFooter, type Verdict } from '@/ui/parts';
import { Slider } from '@/ui/Slider';
import { Frame } from '../Frame';
import { Body, Prompt } from '../text';
import { formatSetting, trialEvidence, trialReading, trialSetting, type Station, type Trial } from './trials';
import { TrialFigure } from './TrialFigure';
import { ReversalReading } from './ReversalReading';
import { comparison, type Stage } from './comparisons';

type Props = { station: Station; screen: TextScreen; figN: number; carried?: Fig; onNext: () => void };

/** A rehearsal, not another mark. An optional second setup changes the
 * measurements. Resuming at this reading always restates the givens first. */
export function MomentumLab({ station, onNext }: Props) {
  const [round, setRound] = useState<0 | 1>();
  if (round === undefined) return station[0].kind === 'rebound'
    ? <ReversalReading onNext={() => setRound(0)} />
    : <ComparisonReading next={station[0]} onNext={() => setRound(0)} />;
  return <Experiment key={round} trial={station[round]} onNext={onNext}
    repeat={round === 0 ? () => setRound(1) : undefined} />;
}

function ComparisonReading({ next, onNext }: { next: Trial; onNext: () => void }) {
  const { palette: p } = useTheme();
  const [picked, pick] = useState<number>();
  const [stage, show] = useState<Stage>('predict');
  const c = comparison(next, stage);
  const predicting = stage === 'predict';
  const inspect = (nextStage: Stage) => { feedback.step(.45); show(nextStage); };
  const label = predicting ? c.action : stage === 'test' ? c.toggle : 'Try new numbers';
  const advance = () => {
    if (picked === undefined) return;
    if (stage === 'other') return onNext();
    inspect(predicting ? 'test' : 'other');
  };
  return <Frame scrollToTop={predicting ? 0 : stage === 'test' ? 1 : 2}
    fig={<TrialFigure t={c.rig} value={c.value} observed={c.observed} guided={c.guided} comparison />}
    footer={<MainButton label={label} onPress={advance}
      resultStatus={stage === 'test' && picked !== undefined ? picked === c.answer ? 'correct' : 'incorrect' : undefined} disabled={picked === undefined} />}>
    {predicting ? <>
      <Prompt>{keepUnits(c.prompt)}</Prompt>
      <OptionList grid>
        {c.choices.map((choice, i) => <View key={choice} style={{ flexBasis: '47%', flexGrow: 1 }}>
          <OptionCard label={choice} compact state={picked === i ? 'selected' : 'idle'}
            onPress={() => { feedback.pick(); pick(i); }} />
        </View>)}
      </OptionList>
    </> : <>
      <Prompt>{stage === 'other' ? c.contrast : picked === c.answer ? c.confirmed : c.correction}</Prompt>
      <Body accessibilityLiveRegion="polite">{keepUnits(stage === 'test' ? c.evidence : c.rule)}</Body>
      {stage === 'other' && <PillButton label="See the first result" bg={p.selectBg} color={p.ink}
        onPress={() => inspect('test')} />}
    </>}
  </Frame>;
}

function Experiment({ trial, onNext, repeat }: { trial: Trial; onNext: () => void; repeat?: () => void }) {
  const { palette: p } = useTheme();
  const [value, setValue] = useState(trial.start);
  const [misses, setMisses] = useState(0);
  const [rejected, setRejected] = useState<number>();
  const [checked, setChecked] = useState(false);
  const { matches, cue, reference, why, insight } = trialReading(trial, value);
  const settled = checked && (matches || misses >= 2);
  // The first attempt is a prediction. On a retry the learner can manipulate
  // the instrument, rather than spending the second attempt on another guess.
  const guided = !checked && misses > 0;
  const prompt = guided && trial.kind === 'gates'
    ? `Tune Δp to match the gate: ${signed(trial.v, 2)} m/s.` : trial.prompt;
  const answer = trialSetting(trial);
  const shown = settled ? Number(answer.toFixed(trial.dp)) : value;
  const unchanged = rejected !== undefined && Math.abs(rejected - value) < trial.step / 2;

  const check = () => {
    if (checked || unchanged) return;
    if (matches) feedback.right();
    else {
      feedback.wrong();
      setRejected(value);
      setMisses(n => n + 1);
    }
    setChecked(true);
  };
  const verdict: Verdict = !settled
    ? { tone: 'bad', title: 'Check the setup', text: keepUnits(cue) }
    : matches
      ? { tone: 'ok', title: 'That works!', text: keepUnits(insight), why: keepUnits(why) }
      : { tone: 'neutral', status: 'shown', title: 'The setting that works',
        text: keepUnits(`You: ${formatSetting(trial, value)}. Target: ${formatSetting(trial, answer)}.`), why: keepUnits(why) };

  return <Frame
    fig={<TrialFigure t={trial} value={shown} observed={checked} guided={guided} />}
    footer={<MainButton label="Check" onPress={check} disabled={checked || unchanged} />}
    answerFooter={checked ? <VerdictFooter verdict={verdict} previewWhy={false}
      button={settled ? { label: 'Continue', onPress: onNext } : { label: 'Try again', onPress: () => setChecked(false) }} /> : null}
  >
    {!checked && <Prompt>{keepUnits(prompt)}</Prompt>}
    {!checked && <Slider min={trial.min} max={trial.max} step={trial.step} tick={trial.tick}
      label={trial.caption} format={v => formatSetting(trial, v)} formatEnd={v => String(v)} value={value}
      onChange={v => {
        feedback.step((v - trial.min) / (trial.max - trial.min));
        setValue(v);
      }} />}
    {checked && !settled && <Body>{keepUnits(reference)}</Body>}
    {settled && <Body style={trial.kind === 'gates' ? {
      fontFamily: font.displaySemi, fontSize: 22, lineHeight: 31,
    } : undefined}>{keepUnits(trialEvidence(trial))}</Body>}
    {settled && repeat && <PillButton label="Another setup" onPress={repeat} color={p.ink} bg={p.selectBg} />}
  </Frame>;
}
