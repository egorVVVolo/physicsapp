import type { ResponseScreen } from '../content/types.ts';

function normaliseUnit(unit: string) {
  return unit.replace(/[·⋅\s]/g,'').replace(/⁻/g,'-').replace(/¹/g,'1').replace(/²/g,'2').replace(/\^/g,'')
    .replace(/^ms-1$/,'m/s').replace(/^ms-2$/,'m/s2');
}
export function checkMeasurement(text: string, answer: { value: number; unit: string; tolerance: number }) {
  const match=text.trim().replace(/−/g,'-').replace(',','.').match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)\s*(.+)$/i);
  if(!match)return false;
  return normaliseUnit(match[2])===normaliseUnit(answer.unit) && Math.abs(Number(match[1])-answer.value)<=answer.tolerance+1e-9;
}

/** Presentation-only cue. It checks the input's form, never the numerical answer. */
export function hasMissingOrDifferentUnit(text: string, expected: string): boolean {
  const match = text.trim().replace(/−/g, '-').replace(',', '.')
    .match(/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?\s*(.*)$/i);
  return Boolean(match && normaliseUnit(match[1]) !== normaliseUnit(expected));
}

/** Post-check only. A matching number suggests what to inspect; it does not prove the learner's reasoning. */
export function responseMissCue(screen: ResponseScreen, entry: string): string | undefined {
  const { answer, missCues, hint } = screen;
  if (!missCues || !('unit' in answer) || checkMeasurement(entry, answer)) return undefined;
  if (hasMissingOrDifferentUnit(entry, answer.unit)) return `Use the requested unit: ${answer.unit}.`;
  return missCues.find(({ value }) => checkMeasurement(entry, { ...answer, value }))?.cue ?? hint;
}
