import {
  hintAdaptiveVelocity, restoreAdaptiveVelocity, startAdaptiveVelocity, submitAdaptiveVelocity,
  type AdaptiveVelocityState, type VelocityAreaCase, type VelocityAreaEntries,
} from './adaptive-velocity-policy.ts';

export const ADAPTIVE_VELOCITY_KEY = 'progress/pilot/velocity-adaptive/v1';
const revision = 1;

export type AdaptiveVelocityStep = 'intro' | 'entry' | 'offer' | 'support' | 'retry' | 'transfer' | 'retry-result' | 'transfer-result';
export type AdaptiveVelocityResume = {
  step: AdaptiveVelocityStep;
  checkpoint: AdaptiveVelocityState;
  entryDraft: VelocityAreaEntries;
  followupDraft: VelocityAreaEntries;
  followup?: AdaptiveVelocityState;
};

type Cases = Readonly<{ entry: VelocityAreaCase; retry: VelocityAreaCase; transfer: VelocityAreaCase }>;
const steps: readonly AdaptiveVelocityStep[] = ['intro', 'entry', 'offer', 'support', 'retry', 'transfer', 'retry-result', 'transfer-result'];

function record(x: unknown): Record<string, unknown> | null {
  return typeof x === 'object' && x !== null && !Array.isArray(x) ? x as Record<string, unknown> : null;
}

function readDraft(raw: unknown): VelocityAreaEntries | null {
  const x = record(raw);
  if (!x) return null;
  const { positive, negative, net } = x;
  if (typeof positive !== 'string' || typeof negative !== 'string' || typeof net !== 'string') return null;
  if ([positive, negative, net].some(s => s.length > 18)) return null;
  return { positive, negative, net };
}

function empty(draft: VelocityAreaEntries) {
  return !draft.positive && !draft.negative && !draft.net;
}

/** Never treat a claimed terminal assessment as stronger than what its input and hint bit support. */
function readAttempt(raw: unknown, exercise: VelocityAreaCase, draft: VelocityAreaEntries): AdaptiveVelocityState | null {
  const x = record(raw);
  if (!x || x.v !== 1 || x.caseId !== exercise.id || typeof x.hintUsed !== 'boolean') return null;
  const restored = restoreAdaptiveVelocity(x, exercise);
  if (x.checkpoint !== restored.checkpoint || x.reason !== restored.reason) return null;
  if (restored.checkpoint === 'pending') return restored;

  const start = startAdaptiveVelocity(exercise);
  const judged = submitAdaptiveVelocity(restored.hintUsed ? hintAdaptiveVelocity(start) : start, exercise, draft);
  return !judged.error && judged.state.checkpoint === restored.checkpoint && judged.state.reason === restored.reason ? restored : null;
}

export function writeAdaptiveVelocityResume(snapshot: AdaptiveVelocityResume): string {
  return JSON.stringify({ ...snapshot, v: revision });
}

/** Read one complete UI snapshot, not scattered fields that could resume an already-spent attempt. */
export function readAdaptiveVelocityResume(json: string | null, cases: Cases): AdaptiveVelocityResume | null {
  if (!json || json.length > 4096) return null;
  try {
    const x = record(JSON.parse(json));
    if (!x || x.v !== revision || typeof x.step !== 'string' || !steps.some(step => step === x.step)) return null;
    const step = x.step as AdaptiveVelocityStep;
    const entryDraft = readDraft(x.entryDraft);
    const followupDraft = readDraft(x.followupDraft);
    if (!entryDraft || !followupDraft) return null;
    const checkpoint = readAttempt(x.checkpoint, cases.entry, entryDraft);
    if (!checkpoint) return null;

    const pending = checkpoint.checkpoint === 'pending';
    const followupCase = step === 'retry' || step === 'retry-result' ? cases.retry
      : step === 'transfer' || step === 'transfer-result' ? cases.transfer : null;
    if (followupCase) {
      if (pending || ((step === 'transfer' || step === 'transfer-result') && checkpoint.checkpoint !== 'ready')) return null;
      const followup = readAttempt(x.followup, followupCase, followupDraft);
      if (!followup) return null;
      const result = step === 'retry-result' || step === 'transfer-result';
      if (result !== (followup.checkpoint !== 'pending')) return null;
      return { step, checkpoint, entryDraft, followupDraft, followup };
    }

    if (x.followup !== undefined || !empty(followupDraft)) return null;
    if (step === 'intro' && (!pending || checkpoint.hintUsed || !empty(entryDraft))) return null;
    if (step === 'entry' && !pending) return null;
    if (step === 'offer' && checkpoint.checkpoint !== 'ready') return null;
    if (step === 'support' && pending) return null;
    return { step, checkpoint, entryDraft, followupDraft };
  } catch {
    return null;
  }
}

type PilotStorage = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
};

/** Bind the one pilot key. A slow draft write cannot overwrite a later hint or submission. */
export function createAdaptiveVelocityPilotStore(storage: PilotStorage) {
  let latestWrite = Promise.resolve(true);

  async function loadRaw(): Promise<string | null> {
    await latestWrite;
    // A read failure is not proof of an empty key. Let the route fail closed rather
    // than show a fresh check and accidentally overwrite an already-spent attempt.
    return storage.getItem(ADAPTIVE_VELOCITY_KEY);
  }

  function saveRaw(raw: string): Promise<boolean> {
    latestWrite = latestWrite.then(async () => {
      await storage.setItem(ADAPTIVE_VELOCITY_KEY, raw);
      return true;
    }).catch(() => false);
    return latestWrite;
  }

  return { loadRaw, saveRaw };
}
