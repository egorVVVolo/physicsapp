import { dropHeights } from '../physics/free-fall-practical.ts';

export type SquareMistake = 'raw' | 'double';

type DropResult = 'checked' | 'revealed';

export type DropLabDraft = {
  heights: number[];
  selectedHeight: number;
  plotHeight?: number;
  plotted: boolean;
  squareMistake?: SquareMistake;
  gradientResult?: DropResult;
  result?: DropResult;
  entry?: string;
  unit?: 'm/s' | 'm/s²';
  /** A previous attempt unlocks the worked example even after another edit. */
  attempted?: true;
  /** Only a submitted, unchanged number and unit can restore feedback. */
  entryChecked?: true;
};

const isHeight = (height: unknown): height is typeof dropHeights[number] => dropHeights.some(value => value === height);
const isResult = (result: unknown): result is DropResult => result === 'checked' || result === 'revealed';

function validate(data: Record<string, unknown> = {}): DropLabDraft {
  const savedHeights: unknown[] = Array.isArray(data.heights) ? data.heights : [];
  const heights = dropHeights.filter(value => savedHeights.includes(value));
  const selectedHeight = isHeight(data.selectedHeight) ? data.selectedHeight : dropHeights[2];
  const plotHeight = heights.length >= 3 && isHeight(data.plotHeight) && heights.includes(data.plotHeight) ? data.plotHeight : undefined;
  const plotted = plotHeight !== undefined && data.plotted === true;
  const squareMistake = plotHeight !== undefined && !plotted && (data.squareMistake === 'raw' || data.squareMistake === 'double')
    ? data.squareMistake : undefined;
  const gradientResult = plotted && isResult(data.gradientResult) ? data.gradientResult : undefined;
  const result = gradientResult !== undefined && isResult(data.result) ? data.result : undefined;
  const editable = plotted && result === undefined;
  const entry = editable && typeof data.entry === 'string' ? data.entry.slice(0, 14) : undefined;
  const unit = editable && (data.unit === 'm/s' || data.unit === 'm/s²') ? data.unit : undefined;
  const attempted = editable && data.attempted === true ? true : undefined;
  const entryChecked = attempted && entry?.trim() && unit && data.entryChecked === true ? true : undefined;
  return { heights, selectedHeight, ...(plotHeight !== undefined && { plotHeight }), plotted,
    ...(squareMistake !== undefined && { squareMistake }),
    ...(gradientResult !== undefined && { gradientResult }), ...(result !== undefined && { result }),
    ...(entry !== undefined && { entry }), ...(unit !== undefined && { unit }),
    ...(attempted && { attempted }), ...(entryChecked && { entryChecked }) };
}

export function readDropLabDraft(saved?: string): DropLabDraft {
  if (saved !== undefined) {
    try {
      const parsed: unknown = JSON.parse(saved);
      if (parsed && typeof parsed === 'object' && 'v' in parsed && parsed.v === 1) {
        return validate(parsed as Record<string, unknown>);
      }
    } catch {
      // Corrupt drafts begin with no recorded drops.
    }
  }
  return validate();
}

export function writeDropLabDraft(draft: DropLabDraft): string {
  return JSON.stringify({ v: 1, ...validate(draft) });
}
