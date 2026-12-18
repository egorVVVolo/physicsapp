// Explore: drag the slider, the figure follows the model at once; then a light question with inline
// feedback ("That's right."). Not counted in the honest tally: it is part of learning, not a test.
import { useCallback, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View, useWindowDimensions, type GestureResponderEvent } from 'react-native';
import type { ExploreScreen } from '@/content/types';
import { keepUnits } from '@/content/units';
import { fixed, signed } from '@/physics/format';
import { Sheet } from '@/figures/Sheet';
import { LessonFigureColumn } from '@/figures/lesson-column';
import { shuffled } from '@/session/shuffle';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { Mark, MainButton, OptionCard, OptionList, useVerdictLock, VerdictButton, VerdictFooter } from '@/ui/parts';
import { recordPrimaryPress } from '@/ui/verdict-activation';
import { Slider } from '@/ui/Slider';
import { feedback } from '@/ui/feedback';
import { CONTENT_GUTTER, CONTENT_MAX, Frame } from '../Frame';
import { comparison } from '../energy/comparison';
import { EnergyComparison, EnergyTest } from '../energy/EnergyComparison';
import { canCommitEnergyGoal, energyGoal, type EnergyGoal } from '../energy/goal';
import { EnergyGoalReading, EnergyGoalStatus } from '../energy/EnergyGoalStatus';
import { trialPrompt } from '../materials/trial-prompt';
import { ToolButton } from '../motion/Controls';
import { Instruction, Prompt } from '../text';
import { ForceTest } from '../forces/ForceTest';
import { forceTrial } from '../forces/force-trial';
import { ReboundStatus } from '../momentum/ReboundStatus';
import { bothReboundsObserved, noReboundObservations, observeRebound, reboundEndpointTarget } from '../momentum/rebound-observations';

export function ExploreView({ lessonId, screen, figN, onNext }: { lessonId: string; screen: ExploreScreen; figN: number; onNext: () => void }) {
  const { palette: p } = useTheme();
  const { width, height } = useWindowDimensions();
  const phone = width <= 520;
  const shortPhone = phone && height <= 680;
  const [answering, setAnswering] = useState(false);
  const sl = screen.slider;
  const [value, setValue] = useState(sl.start ?? (screen.fig.kind === 'lift' ? screen.fig.a : sl.min));
  const goal = energyGoal(lessonId, screen, value);
  const endpoints = useMemo(() => reboundEndpointTarget(lessonId, screen), [lessonId, screen]);
  const [observed, setObserved] = useState(noReboundObservations);
  const reboundReady = bothReboundsObserved(observed);
  // The Work follow-up gives wrong predictions a real experiment in the
  // footer, where it stays reachable even on a short desktop browser.
  const guidedWork = lessonId === 'work' && screen.id === 'turn-pull';
  const guidedAngle = lessonId === 'moments' && screen.id === 'angle';
  const wireMatch = lessonId === 'young' && screen.id === 'graph';
  const hookeTrial = lessonId === 'hooke' && screen.fig.kind === 'spring' &&
    (screen.id === 'zero-mark' || screen.id === 'graph');
  // The pulley transfer is an unseen run. On desktop as on phones, keep its
  // prediction separate from the adjustable 0.20/0.40 kg apparatus.
  const hangerTrial = lessonId === 'f-ma' && screen.id === 'coast' && screen.fig.kind === 'pulley';
  const guidedQuestion = guidedAngle || hookeTrial;
  const explicit = hangerTrial || wireMatch || hookeTrial || !!goal || !!endpoints || guidedWork || guidedAngle;
  const onAxis = guidedAngle && value === sl.min;
  const split = phone || explicit;
  const showModel = !split || !answering;
  const [sample, setSample] = useState(0);
  const [settledSample, setSettledSample] = useState<number>();
  const [committed, setCommitted] = useState<{ value: number; goal: EnergyGoal }>();
  const live = useRef({ value, sample: 0, settled: false, onModel: true });
  const onGateSettled = useCallback((id: number, settled: boolean) => {
    if (!live.current.onModel || live.current.sample !== id) return;
    live.current.settled = settled;
    setSettledSample(settled ? id : undefined);
  }, []);
  const gateTiming = goal?.kind === 'gate' && settledSample !== sample;
  // A second pointer tap at the same spot must not leave the follow-up that
  // just opened. Keyboard/assistive clicks are not part of this tap lock.
  const lockBack = useVerdictLock(explicit && answering);
  const [moved, setMoved] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const [wrong, setWrong] = useState<string[]>([]);
  const q = screen.question;
  const force = useMemo(() => forceTrial(screen, value), [screen, value]);
  const [testing, setTesting] = useState(false);
  const options = useMemo(() => shuffled(screen.question.options, screen.id), [screen]);
  const solved = sel !== null && q.options.find((o) => o.id === sel)?.correct === true;
  const hint = sel && !solved ? q.options.find((o) => o.id === sel)?.hint : null;
  // On compact angle questions replace the read prompt with the clue, rather
  // than sending the explanation and its bottom action onto a separate page.
  const compactHint = guidedQuestion && shortPhone ? hint : null;
  const formatValue = (v: number, pad = false) =>
    `${endpoints ? '|v|' : sl.symbol} = ${pad && goal?.kind === 'gate' && v < 10 ? '\u2007' : ''}${sl.signed ? signed(v, sl.dp) : fixed(v, sl.dp)}${sl.unit === '°' ? '' : ' '}${sl.unit}`;

  // A prediction unlocks a side-by-side experiment. Preserve the actual last
  // slider setting and prior choices when stepping back to the original rig.
  const [revisiting, setRevisiting] = useState(false);
  const [trial, setTrial] = useState<number>();
  const pair = useMemo(() => comparison(screen), [screen]);
  const rig = solved && pair;
  const leaveQuestion = () => {
    if (explicit) {
      live.current.onModel = true;
      if (goal?.kind === 'gate') onGateSettled(live.current.sample, false);
    }
    setAnswering(false);
  };
  const backToModel = (event: GestureResponderEvent) => {
    if (explicit) recordPrimaryPress(event.nativeEvent, Platform.OS === 'web');
    leaveQuestion();
  };
  if (rig && (!revisiting || answering)) return <EnergyComparison rig={rig} setting={committed?.value ?? value} why={q.right}
    index={trial ?? rig.start} setIndex={setTrial}
    onBack={event => { setRevisiting(true); backToModel(event); }} onNext={onNext} />;

  if (testing && pair && !solved) return <EnergyTest rig={pair} onBack={() => setTesting(false)} />;
  if (testing && force) return <ForceTest trial={force} figN={figN} onBack={() => setTesting(false)} />;
  const back = <ToolButton label="Back to the model" onPress={backToModel} disabled={lockBack} />;
  // The model can be revisited with a saved selection. It is not a new check.
  const status = sel === null || (split && !answering) ? undefined : solved ? 'correct' : 'incorrect';
  const action = force?.action ?? (!solved && pair?.action);
  const experiment = action && sel !== null && (!split || answering) ? (
    <View style={styles.inline}>
      {split && <View style={styles.returnControl}>{back}</View>}
      <View style={styles.track}>
        {split && status === 'incorrect'
          ? <VerdictButton label={action} resultStatus={status} onPress={() => setTesting(true)} />
          : <ToolButton label={action} onPress={() => setTesting(true)} />}
      </View>
    </View>
  ) : null;
  // Keep the clue and a way back together. The paired Energy questions
  // have no use for a disabled Continue; other experiments keep their flow.
  const retry = split && !solved && (experiment || (answering && (pair || endpoints) &&
    (status ? <VerdictButton label="Back to the model" resultStatus={status} onPress={leaveQuestion} /> : back))
    || (guidedQuestion && status === 'incorrect' &&
      <VerdictButton label="Back to the model" resultStatus={status} onPress={leaveQuestion} />));
  const returnToModel = split ? back :
    <Instruction>{solved ? 'You can keep moving the slider.' : 'Tap an answer. You can keep moving the slider.'}</Instruction>;
  // The short-phone receipt has the chosen answer and its explanation,
  // not two disabled distractors pushing the reason onto a second page.
  const springReceipt = hookeTrial && shortPhone && solved;
  const choices = (force || guidedQuestion) && shortPhone && solved ? options.filter(o => o.id === sel) : options;
  const toQuestion = () => {
    if (explicit) {
      const current = live.current;
      if (!current.onModel || (hangerTrial && current.value !== sl.max) || (endpoints && !reboundReady) || (guidedAngle && current.value !== sl.min)) return;
      if (goal && !rig) {
        const observation = energyGoal(lessonId, screen, current.value);
        if (!observation || !canCommitEnergyGoal(observation, current.settled)) return;
        setCommitted({ value: current.value, goal: observation });
      }
      // Ignore a trailing slider event after switching away from its model.
      current.onModel = false;
    }
    setAnswering(true);
  };
  const Button = explicit ? VerdictButton : MainButton;
  const next = <Button key={showModel ? 'model' : 'question'} resultStatus={status}
    label={rig ? 'Return to comparison' : split && showModel ? 'Go to question' : 'Continue'}
    onPress={rig || (split && showModel) ? toQuestion : onNext}
    disabled={split && showModel ? (hangerTrial ? value !== sl.max : guidedAngle ? !onAxis : endpoints ? !reboundReady : goal ? !rig && !canCommitEnergyGoal(goal, !gateTiming) : !moved) : !solved} />;
  const prompt = goal?.kind === 'slide' ? keepUnits('At 70 N friction, can the 7.0 m slide keep Ella’s exit speed at or below 3 m/s?')
    : goal?.kind === 'gate' ? keepUnits('Same 8 m/s, now ride 16 m. What changes?')
    : force?.prompt ?? (showModel ? q.prompt : trialPrompt(screen, value));

  // Keep the directions with the two live instruments they describe. On a
  // short viewport the pager otherwise shows a whole part with only the cue,
  // then removes it just as the first usable controls appear.
  const focusedOpening = hangerTrial || wireMatch || guidedQuestion || !!endpoints || guidedWork || (lessonId === 'power' && screen.id === 'gate-pair');
  const openingCue = guidedAngle && onAxis ? 'The line goes through the nut.' : goal?.kind === 'gate' ? keepUnits(`Reach ${goal.distance} m in 1 s.`)
    : endpoints ? 'Compare Δp' : force?.instruction ?? screen.instruction;
  // The inline rebound ledger reserves its reading column on the first frame.
  const modelSheet = <Sheet fig={screen.fig} n={figN} live={value}
    caption={wireMatch ? 'Adjust A. B stays at 120 N.' : guidedQuestion ? '' : goal?.kind === 'gate' ? keepUnits(`Gate at ${goal.distance} m`) : endpoints ? 'Right is positive' : undefined}
    reboundComparison={!!endpoints}
    gateObservation={goal?.kind === 'gate' ? { sample, onSettled: onGateSettled } : undefined} />;

  // The graph compares specimens; the question compares quantities. Carry
  // the last measurement over and keep the verdict on the action, not on
  // a page of disabled options. This is still an ungraded observation.
  if (hangerTrial && force && answering) {
    // Keep the tested setting in the same visual block as the three choices.
    // Once checked, the main action itself carries the verdict and the
    // heavier run is an optional experiment, not evidence shown in advance.
    if (sel) return <Frame key="hanger-result" settleOnOpen center
      footer={<VerdictButton resultStatus={solved ? 'correct' : 'incorrect'}
        label={solved ? 'Continue' : 'Try again'} onPress={solved ? onNext : () => setSel(null)} />}>
      <View style={styles.model}>
        <Prompt compact={shortPhone}>{options.find(o => o.id === sel)!.label}</Prompt>
        <Text accessibilityLiveRegion="polite" style={[styles.inlineText, { color: p.ink }]}>{solved ? force.right : hint}</Text>
        <ToolButton label={force.action} onPress={() => setTesting(true)} />
      </View>
      {back}
    </Frame>;
    return <Frame key="hanger-prediction" settleOnOpen footer={back}>
      <View style={styles.model}>
        <Prompt compact={shortPhone}>{force.prompt}</Prompt>
        <OptionList>{options.map(o => <OptionCard key={o.id} label={o.label} compact={shortPhone} checked={false}
          disabled={wrong.includes(o.id)} state={wrong.includes(o.id) ? 'dim' : 'idle'}
          onPress={() => {
            setSel(o.id);
            if (o.correct) feedback.right(); else { feedback.wrong(); setWrong(w => [...w, o.id]); }
          }} />)}</OptionList>
      </View>
    </Frame>;
  }

  if (wireMatch && answering) {
    if (sel) {
      const reading = options.find(o => o.id === sel);
      return <Frame key="wire-slope-feedback" center footer={null} answerFooter={<VerdictFooter condense
        verdict={solved
          ? { tone: 'ok', title: 'Correct!', lead: 'Same steel, same slope.', why: q.right }
          : { tone: 'bad', title: 'Not quite', text: reading?.hint }}
        button={solved ? { label: 'Continue', onPress: onNext } : { label: 'Try again', onPress: () => setSel(null) }}
      />}>
        <Instruction>{reading?.label ?? ''}</Instruction>
        {back}
      </Frame>;
    }
    return <Frame key="wire-slope-question" settleOnOpen footer={back}>
      <View style={styles.model}>
        <Prompt compact={shortPhone}>{prompt}</Prompt>
        <OptionList>{options.map(o => <OptionCard key={o.id} label={o.label} compact={shortPhone} checked={false}
          disabled={wrong.includes(o.id)} state={wrong.includes(o.id) ? 'dim' : 'idle'}
          onPress={() => {
            setSel(o.id);
            if (o.correct) feedback.right(); else { feedback.wrong(); setWrong(w => [...w, o.id]); }
          }} />)}</OptionList>
      </View>
    </Frame>;
  }

  return (
    <Frame settleOnOpen={focusedOpening} nextPartStatus={status} scrollToTop={answering ? 1 : 0} footer={retry || next}>
      {showModel && !focusedOpening && <Prompt>{openingCue}</Prompt>}
      {showModel && <View style={styles.model}>
        {focusedOpening && <Prompt compact={shortPhone && !goal}>{openingCue}</Prompt>}
        {endpoints ? (
          <LessonFigureColumn.Provider value={Math.max(0, Math.min(CONTENT_MAX, width - CONTENT_GUTTER * 2))}>
            {modelSheet}
          </LessonFigureColumn.Provider>
        ) : modelSheet}
        <View style={(shortPhone || guidedAngle) && styles.shortSlider}>
          <View style={(shortPhone || guidedAngle) && styles.track}>
            <Slider compact={shortPhone || guidedAngle}
        value={value}
        min={sl.min}
        max={sl.max}
        step={sl.step}
        tick={sl.tick}
        label={sl.label}
        format={formatValue}
        commitCurrent={!!endpoints}
        commitLabel={endpoints ? 'Observe current setting' : undefined}
        formatEnd={(v) => (sl.signed ? signed(v, 0) : sl.unit === '°' ? `${fixed(v, 0)}°` : fixed(v, sl.dp === 0 ? 0 : 1))}
        onChange={(v) => {
          if (explicit) {
            const current = live.current;
            if (!current.onModel || !Number.isFinite(v)) return;
            if (endpoints) setObserved(seen => observeRebound(seen, endpoints, v));
            if (v === current.value) return;
            current.value = v;
            if (goal?.kind === 'gate') {
              current.settled = false;
              setSample(++current.sample);
              setSettledSample(undefined);
            }
          }
          feedback.step((v - sl.min) / (sl.max - sl.min));
          setValue(v);
          setMoved(true);
        }}
      />
          </View>
          {(shortPhone || guidedAngle) && <Text style={[styles.inlineText, goal?.kind === 'gate' && styles.tabular, { color: p.ink }]} accessibilityLiveRegion="polite">
          {endpoints ? keepUnits(`${fixed(value, 1)} m/s`) : formatValue(value, true)}
        </Text>}
        </View>
        {goal && <EnergyGoalStatus goal={goal} timing={gateTiming} />}
        {endpoints && <ReboundStatus seen={observed} />}
      </View>}
      {(endpoints ? answering && reboundReady : goal ? answering && !!committed : moved && (!split || answering)) && (
        <>
          {!springReceipt && <Prompt compact={(guidedQuestion || hangerTrial) && shortPhone} live={guidedQuestion && shortPhone ? 'polite' : undefined}>{compactHint || prompt}</Prompt>}
          {committed && <EnergyGoalReading evidence={committed.goal.evidence} />}
          <OptionList columns={hookeTrial && shortPhone && !solved ? 2 : undefined}>
            {choices.map((o) => (
              <OptionCard
                key={o.id}
                compact={(hookeTrial || hangerTrial) && shortPhone && !solved} label={o.label} checked={o.id === sel}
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
          {hint && !compactHint && <Text accessibilityLiveRegion="polite" style={[styles.inlineText, { color: p.badText }]}>{hint}</Text>}
          {!retry && !experiment && returnToModel}
          {!split && !solved && experiment}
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
  tabular: { fontVariant: ['tabular-nums'] },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  inlineText: { fontFamily: font.bodyMedium, fontSize: 17, lineHeight: 24 },
});
