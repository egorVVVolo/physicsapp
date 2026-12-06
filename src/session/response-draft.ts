import { outcomeOf, type Outcome, type Phase } from './logic.ts';

const prefix = 'response:v1:';
export type ResponseDraft = { text: string; compared: boolean };

export function writeResponseDraft(text: string, compared: boolean): string {
  return prefix + JSON.stringify({ text, compared });
}

function readResponseDraft(saved: string | undefined, written: boolean): ResponseDraft {
  if (saved?.startsWith(prefix)) {
    try {
      const parsed: unknown = JSON.parse(saved.slice(prefix.length));
      if (parsed !== null && typeof parsed === 'object'
        && 'text' in parsed && typeof parsed.text === 'string'
        && 'compared' in parsed && typeof parsed.compared === 'boolean') {
        return { text: parsed.text, compared: written && parsed.compared && !!parsed.text.trim() };
      }
    } catch {
      // A damaged new-format draft cannot unlock a written mark point.
    }
    return { text: '', compared: false };
  }
  // Old text was only saved when Compare was pressed, whereas a numeric pick
  // may be a submitted measurement whose result is stored separately.
  return { text: saved ?? '', compared: written && !!saved?.trim() };
}

export function restoreResponseDraft({ saved, written, restored, attempts, phase }: {
  saved?: string; written: boolean; restored?: Outcome; attempts: number; phase: Phase;
}): ResponseDraft & { hint: boolean; recovered?: Outcome } {
  const draft = readResponseDraft(saved, written);
  const interrupted = !written && restored === undefined && outcomeOf(attempts, phase) === 'revealed';
  return {
    ...draft,
    ...(interrupted ? { recovered: 'revealed' as const } : {}),
    compared: written && (draft.compared || restored !== undefined),
    hint: !written && restored === undefined && outcomeOf(attempts, phase) === 'assisted',
  };
}
