import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import {
  velocityAdaptiveEntry, velocityAdaptiveRetry, velocityAdaptiveSupport, velocityAdaptiveTransfer, velocityAdaptiveWorkedGraph,
  velocityAdaptiveWorkedSteps, type VelocityAdaptiveAuthoredCase,
} from '@/content/motion/adaptive-velocity-cases';
import { AdaptiveFrame, AdaptiveQuestion, PilotOutcome, PilotText, type PilotDraft, type PilotField } from '@/lesson/motion/VelocityAdaptiveView';
import { adaptiveVelocityOptions, hintAdaptiveVelocity, startAdaptiveVelocity, submitAdaptiveVelocity } from '@/practice/adaptive-velocity-policy';
import { readAdaptiveVelocityResume, writeAdaptiveVelocityResume, type AdaptiveVelocityResume } from '@/practice/adaptive-velocity-resume';
import { loadAdaptiveVelocityPilotRaw, saveAdaptiveVelocityPilotRaw } from '@/session/storage';
import { useTheme } from '@/theme/ThemeContext';

const cases = { entry: velocityAdaptiveEntry, retry: velocityAdaptiveRetry, transfer: velocityAdaptiveTransfer };
const blank = (): PilotDraft => ({ positive: '', negative: '', net: '' });
const supportTitles = {
  positive: 'Count all the positive area', negative: 'Keep the minus sign', net: 'Add the signed contributions',
  hint: 'Put the parts together', full: 'See signed area at work',
} as const;

function badEntry(error: PilotField | 'case', card: VelocityAdaptiveAuthoredCase) {
  if (error === 'case') return 'This question could not be checked. Return to the lesson and reopen the pilot.';
  return `Check “${card.fields[error]}”: enter a signed number. The unit is already provided.`;
}

export default function VelocityAdaptiveRoute() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  const { palette: p } = useTheme();
  const [run, setRun] = useState<AdaptiveVelocityResume>();
  const latest = useRef<AdaptiveVelocityResume | null>(null);
  const active = useRef(false);
  const writeInFlight = useRef(false);
  const [busy, setBusy] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    let loading = true;
    active.current = true;
    loadAdaptiveVelocityPilotRaw().then(raw => {
      if (!loading) return;
      const restored: AdaptiveVelocityResume | null = raw === null
        ? { step: 'intro', checkpoint: startAdaptiveVelocity(cases.entry), entryDraft: blank(), followupDraft: blank() }
        : readAdaptiveVelocityResume(raw, cases);
      if (!restored) { setUnavailable(true); return; }
      latest.current = restored;
      setRun(restored);
    }).catch(() => { if (loading) setUnavailable(true); });
    return () => { loading = false; active.current = false; };
  }, []);

  function change(apply: (previous: AdaptiveVelocityResume) => AdaptiveVelocityResume, durable = true) {
    if (!latest.current || writeInFlight.current) return;
    const updated = apply(latest.current);
    if (updated === latest.current) return;
    const raw = writeAdaptiveVelocityResume(updated);
    if (!durable) {
      latest.current = updated;
      setRun(updated);
      void saveAdaptiveVelocityPilotRaw(raw);
      return;
    }
    // A hint or result becomes visible only after its whole snapshot is written. A quick refresh cannot
    // show the guidance, then restore a previously unassisted check for the same graph.
    writeInFlight.current = true;
    setBusy(true);
    void saveAdaptiveVelocityPilotRaw(raw).then(saved => {
      writeInFlight.current = false;
      if (!active.current) return;
      setBusy(false);
      if (!saved) { setUnavailable(true); return; }
      latest.current = updated;
      setRun(updated);
    });
  }

  function fullLesson() {
    if (from === 'velocity' && router.canGoBack()) router.back();
    else router.replace('/lesson/velocity-graph');
  }

  if (unavailable) return (
    <AdaptiveFrame onFull={fullLesson} label="Open the full lesson" onAction={fullLesson} centered>
      <PilotText title="The preview is unavailable" body={['This practice could not keep its place. Your full lesson and its progress are unchanged.']} />
    </AdaptiveFrame>
  );
  if (!run) return <View style={[styles.loading, { backgroundColor: p.page }]} />;

  function submitEntry() {
    const current = latest.current;
    if (!current || current.step !== 'entry') return;
    const checked = submitAdaptiveVelocity(current.checkpoint, cases.entry, current.entryDraft);
    if (checked.error) { setError(badEntry(checked.error, cases.entry)); return; }
    setError(undefined);
    change(previous => ({ ...previous, checkpoint: checked.state, step: adaptiveVelocityOptions(checked.state).includes('harder') ? 'offer' : 'support' }));
  }

  function beginFollowup(kind: 'retry' | 'transfer') {
    setError(undefined);
    change(previous => {
      if ((kind === 'retry' && previous.step !== 'support') || (kind === 'transfer' && (previous.step !== 'offer'
        || !adaptiveVelocityOptions(previous.checkpoint).includes('harder')))) return previous;
      return { ...previous, step: kind, followup: startAdaptiveVelocity(cases[kind]), followupDraft: blank() };
    });
  }

  function submitFollowup() {
    const current = latest.current;
    if (!current?.followup || (current.step !== 'retry' && current.step !== 'transfer')) return;
    const step = current.step;
    const checked = submitAdaptiveVelocity(current.followup, cases[step], current.followupDraft);
    if (checked.error) { setError(badEntry(checked.error, cases[step])); return; }
    setError(undefined);
    change(previous => ({ ...previous, step: step === 'retry' ? 'retry-result' : 'transfer-result', followup: checked.state }));
  }

  const { step } = run;
  if (step === 'intro') return (
    <AdaptiveFrame key={step} onFull={fullLesson} label="Start the check" disabled={busy} onAction={() => change(previous => ({ ...previous, step: 'entry' }))} centered>
      <PilotText title="Ready for a fresh graph?" body={[
        'Try one new velocity graph. Your answers decide what practice is offered next.',
        'No timer or lesson marks. Your review schedule stays the same.',
      ]} />
    </AdaptiveFrame>
  );

  if (step === 'offer') return (
    <AdaptiveFrame key={step} onFull={fullLesson} label="Try a harder problem" disabled={busy} onAction={() => beginFollowup('transfer')} centered>
      <PilotText title="Your three values match" body={[
        'Try applying signed area to just part of a graph.',
      ]} alternate={{ label: 'See the full explanation', press: () => change(previous => ({ ...previous, step: 'support' })) }} />
    </AdaptiveFrame>
  );

  if (step === 'support') {
    const reason = run.checkpoint.checkpoint === 'support' ? run.checkpoint.reason : 'full';
    return <Support key={reason} reason={reason} onFull={fullLesson} onRetry={() => beginFollowup('retry')} busy={busy} />;
  }

  if (step === 'retry-result' || step === 'transfer-result') {
    const card = cases[step === 'retry-result' ? 'retry' : 'transfer'];
    const matches = run.followup?.checkpoint === 'ready' || (run.followup?.checkpoint === 'support' && run.followup.reason === 'hint');
    return (
      <AdaptiveFrame key={step} onFull={fullLesson} label="Finish practice" onAction={fullLesson}>
        <PilotOutcome title={matches ? 'Those values match' : 'Compare your answers'}
          result={card.result} graph={card.graph} workings={card.workings} />
      </AdaptiveFrame>
    );
  }

  const isEntry = step === 'entry';
  const card = cases[step];
  const draft = isEntry ? run.entryDraft : run.followupDraft;
  const hintUsed = isEntry ? run.checkpoint.hintUsed : run.followup?.hintUsed ?? false;
  const ready = Object.values(draft).every(value => value.trim());

  return (
    <AdaptiveFrame key={step} onFull={fullLesson} label="Check answers" onAction={isEntry ? submitEntry : submitFollowup}
      disabled={!ready || busy} figure={card.graph} shownNote={error ? 2 : hintUsed ? 3 : undefined}>
      <AdaptiveQuestion card={card} draft={draft} hintUsed={hintUsed} feedback={error}
        change={(field, value) => {
          setError(undefined);
          change(previous => isEntry ? { ...previous, entryDraft: { ...previous.entryDraft, [field]: value } }
            : { ...previous, followupDraft: { ...previous.followupDraft, [field]: value } }, false);
        }} onHint={() => change(previous => isEntry ? { ...previous, checkpoint: hintAdaptiveVelocity(previous.checkpoint) }
          : previous.followup ? { ...previous, followup: hintAdaptiveVelocity(previous.followup) } : previous)} />
    </AdaptiveFrame>
  );
}

function Support({ reason, onFull, onRetry, busy }: {
  reason: keyof typeof supportTitles; onFull: () => void; onRetry: () => void; busy: boolean;
}) {
  const [detail, setDetail] = useState<number | undefined>(() => reason === 'full' ? 0 : undefined);
  const part = detail === undefined ? undefined : velocityAdaptiveWorkedSteps[detail];

  if (!part || detail === undefined) {
    const clue = reason === 'full' ? 'Read each side of zero before adding them.' : velocityAdaptiveSupport[reason];
    return (
      <AdaptiveFrame onFull={onFull} label="Try a new graph" onAction={onRetry} disabled={busy} centered>
        <PilotText title={supportTitles[reason]} body={[clue]}
          alternate={{ label: 'See a worked example', press: () => setDetail(0) }} />
      </AdaptiveFrame>
    );
  }

  const done = detail + 1 === velocityAdaptiveWorkedSteps.length;
  const label = done ? 'Try a new graph' : detail === 0 ? 'Read below zero' : 'Add both contributions';
  const graph = done ? velocityAdaptiveWorkedGraph : { ...velocityAdaptiveWorkedGraph, areas: velocityAdaptiveWorkedGraph.areas?.slice(detail, detail + 1) };
  return (
    <AdaptiveFrame onFull={onFull} label={label} onAction={done ? onRetry : () => setDetail(detail + 1)} disabled={busy}
      figure={graph}>
      <PilotText title={part.title} body={[part.line]} />
    </AdaptiveFrame>
  );
}

const styles = StyleSheet.create({ loading: { flex: 1 } });
