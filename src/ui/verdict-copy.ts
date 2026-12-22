// Display only information the grader supplied. In particular a retry is not a reveal.
export type ResultStatus = 'force-correct' | 'equation-correct' | 'correct' | 'incorrect' | 'partial' | 'mixed' | 'close' | 'shown' | 'self-assessed' | 'valid-order' | 'invalid';
export type Verdict = {
  tone: 'ok' | 'bad' | 'neutral'; title: string; text?: string; why?: string; lead?: string;
  // Neutral outcomes are not implicitly grades. The author of the check knows
  // whether this is partial credit, a worked example, or only input feedback.
  status?: ResultStatus;
};

export const resultCopy = {
  'force-correct': { tone: 'ok', label: 'Net force correct' },
  'equation-correct': { tone: 'ok', label: 'Equation correct' },
  correct: { tone: 'ok', label: 'Correct' },
  incorrect: { tone: 'bad', label: 'Not quite' },
  partial: { tone: 'neutral', label: 'Partly correct' },
  mixed: { tone: 'neutral', label: 'Mixed result' },
  close: { tone: 'neutral', label: 'Nearly' },
  shown: { tone: 'neutral', label: 'Answer shown' },
  'self-assessed': { tone: 'neutral', label: 'Self-assessed' },
  'valid-order': { tone: 'neutral', label: 'Valid order' },
  invalid: { tone: 'neutral', label: 'Check the format' },
} as const satisfies Record<ResultStatus, { tone: Verdict['tone']; label: string }>;

export function verdictStatus(verdict: Verdict): ResultStatus | undefined {
  return verdict.status ?? (verdict.tone === 'ok' ? 'correct' : verdict.tone === 'bad' ? 'incorrect' : undefined);
}
export type VerdictStage = 'retry' | 'settled';

export function verdictStage(label?: string): VerdictStage {
  return /^(try again|retry|try once more|check again)$/i.test(label?.trim() ?? '') ? 'retry' : 'settled';
}

// Only split at a complete sentence. Never slice mid-word, decimal or scientific unit.
function lead(source: string): [string, string] {
  for (const match of source.matchAll(/[.!?][”"’']?\s+(?=(?:\*\*)?[A-Z0-9“"‘])/gu)) {
    const end = match.index! + match[0].trimEnd().length;
    const first = source.slice(0, end);
    if (/\b(?:[ei]\.[eg]|fig|no|vs|approx|cf|mr|dr)\.$/i.test(first)) continue;
    if (first.split('**').length % 2 === 0) continue;
    return [first, source.slice(end).trimStart()];
  }
  return [source, ''];
}

// Present long worked explanations one thought at a time. Preserve
// the author's wording and avoid splitting across an emphasis span.
export function explanationSteps(text: string): string[] {
  if (text.length < 96) return [text];
  const steps: string[] = [];
  let rest = text;
  while (rest && steps.length < 3) {
    const [sentence, next] = lead(rest);
    if (!next || next.length < 18) break;
    steps.push(sentence);
    rest = next;
  }
  return [...steps, rest];
}

export function verdictCopy(verdict: Verdict, stage: VerdictStage, previewWhy = true) {
  const text = verdict.text?.trim() ?? '';
  const why = verdict.why?.trim() ?? '';
  if (stage === 'retry') return { summary: text, detail: '' };
  if (!previewWhy) return { summary: text, detail: why };
  if (verdict.lead?.trim()) {
    const lead = verdict.lead.trim();
    return { summary: [text, lead !== text ? lead : ''].filter(Boolean).join(' '), detail: why !== lead ? why : '' };
  }
  if (!why || text === why) return { summary: text || why, detail: '' };
  // A mark or a revealed answer names the outcome but doesn't explain the physics.
  const afterMarks = text.replace(/^\d+\s*(?:\/|of|out of)\s*\d+(?:\s*marks?)?[.!]?\s*/i, '').trim();
  const onlyResult = !afterMarks || /^(?:(?:the (?:answer|correct answer) is|here is the (?:answer|right order)|here is where each one goes|it is graph|the mistake is in line)\b|(?:close:\s*)?you said\b.*\bit is\b)/i.test(afterMarks);
  if (text && !onlyResult) return { summary: text, detail: why };
  const [first, rest] = lead(why);
  return { summary: [text, first].filter(Boolean).join(' '), detail: rest };
}
