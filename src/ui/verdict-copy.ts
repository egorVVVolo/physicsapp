// Display only information the grader supplied. In particular a retry is not a reveal.
export type Verdict = { tone: 'ok' | 'bad' | 'neutral'; title: string; text?: string; why?: string; lead?: string };
export type VerdictStage = 'retry' | 'settled';

export function verdictStage(label?: string): VerdictStage {
  return /^(try again|retry|try once more|check again)$/i.test(label?.trim() ?? '') ? 'retry' : 'settled';
}

// Only split at a complete sentence. Never slice mid-word, decimal or scientific unit.
function lead(source: string): [string, string] {
  for (const match of source.matchAll(/[.!?][”"’']?\s+(?=[A-Z0-9“"‘])/gu)) {
    const end = match.index! + match[0].trimEnd().length;
    const first = source.slice(0, end);
    if (/\b(?:[ei]\.[eg]|fig|no|vs|approx|cf|mr|dr)\.$/i.test(first)) continue;
    return [first, source.slice(end).trimStart()];
  }
  return [source, ''];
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
