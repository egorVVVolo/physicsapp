import { packBlocks } from '../lesson/page-fit.ts';

export const MIXED_RAIL_HEIGHT = 44;

export type MixedNavigationPoint = { kind: 'part' | 'page'; x: number; y: number; at: number };

/** The same physical tap can land on a different control after the one-row
 * rail switches between its section and paging forms. Different targets and
 * keyboard/assistive input are not delayed. */
export function repeatedMixedNavigation(previous: MixedNavigationPoint | undefined, current: MixedNavigationPoint | undefined) {
  if (!previous || !current || previous.kind === current.kind) return false;
  const elapsed = current.at - previous.at;
  return elapsed >= 0 && elapsed < 270 && Math.hypot(current.x - previous.x, current.y - previous.y) <= 8;
}

type Measured = {
  room: number;
  top: number;
  footer: number;
  caseRows: readonly number[];
  caseGap: number;
  questionRows: readonly number[];
  questionTop: number;
  questionBottom: number;
  promptGap: number;
  choiceGap: number;
  phone: boolean;
};

function height(rows: readonly number[], gap: number) {
  return rows.reduce((total, row) => total + row, 0) + Math.max(0, rows.length - 1) * gap;
}

/** Preserve the original spacing when it fits. On small screens an actual
 * overflow gives each pane its own budget; the reading never pays for Check. */
export function fitMixedQuestion(m: Measured) {
  const full = m.top + height(m.caseRows, m.caseGap) + m.questionTop + m.questionBottom + m.footer
    + height(m.questionRows, m.choiceGap) + (m.questionRows.length > 1 ? m.promptGap - m.choiceGap : 0);
  const split = m.phone && full > m.room + 1;
  const questionGap = Math.max(m.promptGap, m.choiceGap);
  const caseRoom = Math.max(0, m.room - MIXED_RAIL_HEIGHT - m.top);
  const questionRoom = Math.max(0, caseRoom - m.footer - m.questionBottom);
  const casePages = packBlocks(m.caseRows.map((h, i) => ({ height: h, keepWithNext: i === 0 })), caseRoom, m.caseGap);
  const questionPages = packBlocks(m.questionRows.map((h, i) => ({ height: h, keepWithNext: i === 0 })), questionRoom, questionGap);
  return { split, full, caseRoom, questionRoom, questionGap, casePages, questionPages };
}
