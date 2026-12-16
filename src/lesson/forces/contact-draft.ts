import {
  assessTransfer, cartInputs, transferInputs,
  type CartBoundary, type Direction, type TransferAnswer, type TransferId, type TransportBody,
} from '../../physics/contact-pair.ts';

const choices = { predict: ['hand', 'rear', 'track'], swap: ['previous', 'front', 'hand'] } as const;
export type CartChoice = (typeof choices)[keyof typeof choices][number];
export type CartDraft = {
  stage: keyof typeof choices; view: 'question' | 'checked' | 'why';
  choice?: CartChoice; boundary: CartBoundary;
};
export type TransferDraft = {
  stage: TransferId; view: 'force' | 'pair' | 'checked' | 'why'; size: string;
  direction?: Direction; partnerOn?: TransportBody; partnerDirection?: Direction;
};
export type ContactDraft = CartDraft | TransferDraft;
export type ContactAction =
  | { choice: CartChoice } | { boundary: CartBoundary } | { size: string }
  | { direction: Direction } | { partnerOn: TransportBody } | { partnerDirection: Direction }
  | 'check' | 'why' | 'back' | 'swap' | 'parcel' | 'force' | 'pair' | 'edit' | 'suitcase';

// Keep one overflow character so a pasted suffix is never silently removed and graded.
export const forceEntryLimit = 65;

/** A size and a separate arrow. Never convert a negative entry to its absolute value. */
export function readNewtons(raw: string): number | undefined {
  if (raw.length >= forceEntryLimit) return;
  const match = /^\+?(\d+(?:[.,]\d+)?|[.,]\d+)\s*N?$/.exec(raw.trim());
  if (!match) return;
  const n = Number(match[1].replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

const carts = (stage: CartDraft['stage']): CartDraft => ({
  stage, view: 'question', boundary: cartInputs(stage === 'predict' ? 'A' : 'B').front,
});
const transport = (stage: TransferId): TransferDraft => ({ stage, view: 'force', size: '' });

export function arrows({ size, direction, partnerOn, partnerDirection }: TransferDraft): TransferAnswer {
  return { magnitude: readNewtons(size), direction, partnerOn, partnerDirection };
}

/** A checked view is the commitment; never trust a serialised verdict. */
export function contactResult(d: ContactDraft) {
  if (d.view !== 'checked' && d.view !== 'why') return;
  if ('size' in d) return assessTransfer(transferInputs[d.stage], arrows(d));
  return d.choice === (d.stage === 'predict' ? 'rear' : 'front') ? 'correct' : d.choice;
}

export function applyContact(d: ContactDraft, action: ContactAction): ContactDraft {
  if (action === 'why' && d.view === 'checked') return { ...d, view: 'why' };
  const result = contactResult(d);
  if (action === 'back' && d.view === 'why') {
    if ('boundary' in d && result !== 'correct') return { ...d, view: 'checked', boundary: carts(d.stage).boundary };
    return { ...d, view: 'checked' };
  }
  const worked = result === 'correct' || d.view === 'why';
  if ('boundary' in d) {
    if (action === 'parcel') return transport('parcel'); // the worked example is optional
    if (action === 'swap' && d.stage === 'predict' && worked) return carts('swap');
    if (action === 'check' && d.view === 'question' && d.choice) return { ...d, view: 'checked' };
    if (action === 'edit' && d.view === 'checked' && !worked) return { ...d, view: 'question' };
    if (typeof action === 'object') {
      if ('boundary' in action && worked) return { ...d, boundary: action.boundary };
      if ('choice' in action && !worked && choices[d.stage].some(id => id === action.choice))
        return { ...carts(d.stage), choice: action.choice };
    }
    return d;
  }

  if (action === 'suitcase' && d.stage === 'parcel' && worked) return transport('suitcase');
  if (action === 'edit' && d.view === 'checked' && !worked)
    return { ...d, view: result === 'partner-on' || result === 'partner-direction' ? 'pair' : 'force' };
  if (d.view === 'force') {
    if (typeof action === 'object' && ('size' in action || 'direction' in action)) return { ...d, ...action };
    if (action === 'pair' && d.direction && readNewtons(d.size) !== undefined) return { ...d, view: 'pair' };
  }
  if (d.view === 'pair') {
    if (action === 'force') return { ...d, view: 'force' };
    if (typeof action === 'object') {
      if ('partnerOn' in action && (action.partnerOn === d.stage || action.partnerOn === transferInputs[d.stage].support))
        return { ...d, partnerOn: action.partnerOn };
      if ('partnerDirection' in action) return { ...d, partnerDirection: action.partnerDirection };
    }
    if (action === 'check' && d.partnerOn && d.partnerDirection) return { ...d, view: 'checked' };
  }
  return d;
}

const direction = (value: unknown) => value === 'east' || value === 'west';

/** Restore only feasible views. A partial response stays editable, never a revealed solution. */
export function parseContactDraft(raw?: string): ContactDraft {
  const start = carts('predict');
  if (!raw || typeof raw !== 'string' || raw.length > 1024) return start;
  let data: Record<string, unknown>;
  try { data = JSON.parse(raw); } catch { return start; }
  if (data?.v !== 1) return start;
  const { stage, view, choice, boundary, size, direction: first, partnerOn, partnerDirection } = data;
  if (stage === 'predict' || stage === 'swap') {
    const draft = carts(stage);
    const pick = choices[draft.stage].find(id => id === choice);
    if (!pick) return draft;
    draft.choice = pick;
    if (view === 'checked' || view === 'why') {
      draft.view = view;
      if ((view === 'why' || contactResult(draft) === 'correct') &&
        (boundary === 'A' || boundary === 'B' || boundary === 'A+B')) draft.boundary = boundary;
    }
    return draft;
  }
  if (stage !== 'parcel' && stage !== 'suitcase') return start;
  const draft = transport(stage);
  if (typeof size === 'string' && size.length <= forceEntryLimit) draft.size = size;
  if (direction(first)) draft.direction = first;
  const support = transferInputs[stage].support;
  if (partnerOn === stage) draft.partnerOn = stage;
  if (partnerOn === support) draft.partnerOn = support;
  if (direction(partnerDirection)) draft.partnerDirection = partnerDirection;
  if (view === 'pair' || view === 'checked' || view === 'why') {
    const pair = applyContact(draft, 'pair');
    if (view === 'pair') return pair;
    const checked = applyContact(pair, 'check');
    return view === 'why' ? applyContact(checked, 'why') : checked;
  }
  return draft;
}
