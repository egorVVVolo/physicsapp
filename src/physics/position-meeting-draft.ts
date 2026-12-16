import { endTime, isEndpoint, isMeeting, type Carrier, type GraphPoint } from './position-meeting.ts';

export const meetingPositions = [-6, -4, -2, 0, 2, 4, 6] as const;
export const meetingTimes = [0, 2, 4, endTime] as const;
export type MeetingPrediction = Carrier | 'level';
export type MeetingDraft = {
  step: Carrier | 'meeting' | 'result';
  endpoints: Partial<Record<Carrier, number>>;
  point?: GraphPoint;
  endpointChecked?: true;
  inspecting?: true;
  prediction?: MeetingPrediction;
  predictionChecked?: true;
};
export type MeetingAction =
  | { type: 'choose'; point: GraphPoint }
  | { type: 'check' }
  | { type: 'move' }
  | { type: 'predict'; choice: MeetingPrediction }
  | { type: 'check-prediction' };

const start = (): MeetingDraft => ({ step: 'A', endpoints: {} });
const positions = new Set<number>(meetingPositions);
const times = new Set<number>(meetingTimes);
const inRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const only = (obj: Record<string, unknown>, keys: readonly string[]) => Object.keys(obj).every(k => keys.includes(k));
const validPosition = (value: unknown): value is number => typeof value === 'number' && positions.has(value);
const validTime = (value: unknown): value is number => typeof value === 'number' && times.has(value);
const validPoint = (value: unknown): value is GraphPoint => inRecord(value)
  && only(value, ['time','position']) && validTime(value.time) && validPosition(value.position);
const validPrediction = (value: unknown): value is MeetingPrediction =>
  value === 'A' || value === 'B' || value === 'level';
const keys = ['v','step','endpoints','point','endpointChecked','inspecting','prediction','predictionChecked'] as const;

/** The optional lab's checkpoint lives in its existing pick slot. A corrupt
 * lab blob is not a corrupt lesson receipt; nothing is written on read. */
export function readMeetingDraft(raw?: string): MeetingDraft {
  if (typeof raw !== 'string' || raw.length > 512) return start();
  try {
    const value: unknown = JSON.parse(raw);
    if (!inRecord(value) || value.v !== 1 || !only(value, keys)) return start();
    const { step, endpoints, point, endpointChecked, inspecting, prediction, predictionChecked } = value;
    if (step !== 'A' && step !== 'B' && step !== 'meeting' && step !== 'result') return start();
    if (!inRecord(endpoints) || !only(endpoints, ['A','B'])) return start();
    const { A, B } = endpoints;
    if ((A !== undefined && !validPosition(A)) || (B !== undefined && !validPosition(B))) return start();
    if (step === 'A' ? B !== undefined : A === undefined || !isEndpoint('A', A)) return start();
    if ((step === 'meeting' || step === 'result') && (B === undefined || !isEndpoint('B', B))) return start();
    const placing = step === 'A' || step === 'B';
    if (point !== undefined && (placing || !validPoint(point))) return start();
    if (step === 'result' && (!validPoint(point) || !isMeeting(point))) return start();
    if (endpointChecked !== undefined) {
      const current = step === 'A' ? A : B;
      if (endpointChecked !== true || !placing || current === undefined || isEndpoint(step, current)) return start();
    }
    if (inspecting !== undefined && (inspecting !== true || step !== 'meeting' || !validPoint(point) || isMeeting(point))) return start();
    if (prediction !== undefined && (step !== 'result' || !validPrediction(prediction))) return start();
    if (predictionChecked !== undefined && (predictionChecked !== true || !validPrediction(prediction))) return start();
    // Rebuild known data only. Animation, hints and scores are not checkpoint properties.
    return {
      step, endpoints: { ...(A !== undefined && { A }), ...(B !== undefined && { B }) },
      ...(validPoint(point) && { point }),
      ...(endpointChecked === true && { endpointChecked: true }),
      ...(inspecting === true && { inspecting: true }),
      ...(validPrediction(prediction) && { prediction }),
      ...(predictionChecked === true && { predictionChecked: true }),
    };
  } catch {
    return start();
  }
}

export function writeMeetingDraft(draft: MeetingDraft) {
  return JSON.stringify({ v: 1, ...draft });
}

/** Reducer owns the boundary between a selection and explicitly checking it.
 * None of these actions give marks, alter the review model or advance the lesson. */
export function updateMeetingDraft(draft: MeetingDraft, action: MeetingAction): MeetingDraft {
  const { step, endpoints, point } = draft;
  const placing = step === 'A' || step === 'B';
  switch (action.type) {
    case 'choose': {
      const next = action.point;
      if (!validPoint(next) || step === 'result' || draft.inspecting) return draft;
      if (placing) {
        if (next.time !== endTime || (endpoints[step] === next.position && !draft.endpointChecked)) return draft;
        return { step, endpoints: { ...endpoints, [step]: next.position } };
      }
      if (point?.time === next.time && point.position === next.position) return draft;
      return { step, endpoints, point: { time: next.time, position: next.position } };
    }
    case 'check': {
      if (placing) {
        const value = endpoints[step];
        if (value === undefined) return draft;
        if (isEndpoint(step, value)) return { step: step === 'A' ? 'B' : 'meeting', endpoints };
        return draft.endpointChecked ? draft : { ...draft, endpointChecked: true };
      }
      if (step !== 'meeting' || !point || draft.inspecting) return draft;
      return isMeeting(point) ? { step: 'result', endpoints, point } : { ...draft, inspecting: true };
    }
    case 'move':
      return draft.inspecting ? { step, endpoints, point } : draft;
    case 'predict':
      return step === 'result' && !draft.predictionChecked && validPrediction(action.choice) && action.choice !== draft.prediction
        ? { ...draft, prediction: action.choice } : draft;
    case 'check-prediction':
      return step === 'result' && validPrediction(draft.prediction) && !draft.predictionChecked
        ? { ...draft, predictionChecked: true } : draft;
  }
}
