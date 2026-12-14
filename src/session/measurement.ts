import type { ResponseScreen } from '../content/types.ts';

function normaliseUnit(unit: string) {
  return unit.replace(/[·⋅\s]/g,'').replace(/⁻/g,'-').replace(/¹/g,'1').replace(/²/g,'2').replace(/\^/g,'')
    .replace(/^ms-1$/,'m/s').replace(/^ms-2$/,'m/s2');
}
function parts(text: string) {
  return text.trim().replace(/−/g, '-').replace(',', '.')
    .match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)\s*(.*)$/i);
}

// Draft validation has no target. A bare number or a different unit is still
// a real attempt where the task asks the learner to supply the unit.
export function readMeasurement(text: string) {
  const match = parts(text);
  if (!match || !Number.isFinite(Number(match[1]))) return undefined;
  const unit = normaliseUnit(match[2]);
  // Don't misread a second number, expression or unfinished exponent as a unit.
  if (unit && (!/^[a-zµμΩ°%][a-zµμΩ°%0-9⁰³⁴-⁹/-]*$/i.test(unit) || /^e-?$/i.test(unit))) return undefined;
  return { value: Number(match[1]), unit };
}

export function sameMeasurement(a: string, b: string) {
  const first = readMeasurement(a);
  const second = readMeasurement(b);
  return !!first && !!second && first.value === second.value && first.unit === second.unit;
}

export function checkMeasurement(text: string, answer: { value: number; unit: string; tolerance: number }) {
  const match = parts(text);
  if (!match?.[2]) return false;
  return normaliseUnit(match[2]) === normaliseUnit(answer.unit) && Math.abs(Number(match[1]) - answer.value) <= answer.tolerance + 1e-9;
}

/** Presentation-only cue. It checks the input's form, never the numerical answer. */
export function hasMissingOrDifferentUnit(text: string, expected: string): boolean {
  const match = parts(text);
  return Boolean(match && normaliseUnit(match[2]) !== normaliseUnit(expected));
}

/** Post-check only. A matching number suggests what to inspect; it does not prove the learner's reasoning. */
export function responseMissCue(screen: ResponseScreen, entry: string): string | undefined {
  const { answer, missCues, hint } = screen;
  if (!missCues || !('unit' in answer) || checkMeasurement(entry, answer)) return undefined;
  if (hasMissingOrDifferentUnit(entry, answer.unit)) return `Use the requested unit: ${answer.unit}.`;
  return missCues.find(({ value }) => checkMeasurement(entry, { ...answer, value }))?.cue ?? hint;
}
