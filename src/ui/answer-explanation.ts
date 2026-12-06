import { fixed, sig } from '../physics/format.ts';

/**
 * Start with one authored sentence, not a generated summary or clipped formula.
 * Decimal points and units stay together; a following capital/digit after sentence
 * punctuation identifies where the author continues the worked explanation.
 */
export function answerExplanation(why?: string, lead?: string, previewWhy = true): { reason?: string; detail?: string } {
  const full = why?.trim();
  // In a marked exam part the points are immediate; the worked answer is opt-in.
  if (!previewWhy) return full ? { detail: full } : {};
  if (!full) return lead?.trim() ? { reason: lead.trim() } : {};
  if (lead?.trim()) return { reason: lead.trim(), detail: full === lead.trim() ? undefined : full };
  // Keep the conclusion beside a short observation; do not make a hollow Why? button.
  if (full.length <= 130) return { reason: full };
  const end = /[.!?](?=\s+["“‘'(]?[A-Z0-9ΔΣ−])/g;
  for (const match of full.matchAll(end)) {
    const index = (match.index ?? 0) + 1;
    const sentence = full.slice(0, index);
    // Common abbreviations in instructional copy are not complete thoughts.
    if (/\b(?:e\.g|i\.e|fig|approx|cf|vs)\.$/i.test(sentence)) continue;
    const detail = full.slice(index).trim();
    if (detail) return { reason: sentence, detail };
  }
  return { reason: full };
}

/** Join feedback fragments without appending another stop to an authored sentence. */
export function asAnswerSentence(text: string): string {
  const line = text.trim();
  return !line || /[.!?][”’"']?$/.test(line) ? line : `${line}.`;
}

const precisionWords: Record<string, number> = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };

/** A display reference, not a grading rule. Follow explicit precision where the question gives it. */
export function measurementReference(answer: { value: number; unit: string; tolerance: number }, prompt: string): string {
  const { value, unit, tolerance } = answer;
  const requested = prompt.match(/\bto\s+(zero|one|two|three|four|five|six|[0-6])\s+(decimal places?|significant figures?)\b/i);
  let display;
  if (requested) {
    const n = precisionWords[requested[1].toLowerCase()] ?? Number(requested[1]);
    display = requested[2].toLowerCase().startsWith('decimal') ? fixed(value, n) : sig(value, Math.max(1, n));
  } else {
    // Don't imply extra measurement precision merely because the model stores more digits.
    const finite = tolerance > 0
      ? Number(value.toFixed(Math.min(8, Math.max(0, Math.ceil(-Math.log10(tolerance))))))
      : value;
    display = String(finite).replace(/^-/, '−');
  }
  return `${display} ${unit}`;
}

/** Withhold the reference on a retry and avoid duplicating a lead that already gives it. */
export function shownMeasurement(
  answer: { value: number; unit: string; tolerance: number },
  prompt: string,
  reason?: string,
): string | undefined {
  const reference = measurementReference(answer, prompt);
  const text = reason?.replace(/[−-]/g, '−').replace(/\s+/g, ' ') ?? '';
  const position = text.indexOf(reference);
  const exact = position >= 0 && !/[0-9.−]/.test(text.charAt(position - 1)) &&
    !/[A-Za-z0-9²³/]/.test(text.charAt(position + reference.length));
  return exact ? undefined : `Answer: ${reference}.`;
}
