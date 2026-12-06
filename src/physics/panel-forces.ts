// The drawing records point of application and direction, not force magnitude.
export const sites = ['A', 'M', 'G', 'B'] as const;
export type Site = typeof sites[number];
export const names = { weight: 'Weight', normal: 'Support on panel', reaction: 'Panel on support' } as const;
export type Kind = keyof typeof names;
export const directions = ['up', 'down', 'left', 'right'] as const;
export type Direction = typeof directions[number];
export type Arrow = { kind: Kind; direction: Direction };
export type Drawing = Partial<Record<Site, Arrow>>;
export type Draft = { drawing: Drawing; checked: boolean; model: boolean };

export const siteNames: Record<Site, string> = { A: 'A · left support', M: 'M · midpoint', G: 'G · centre of gravity', B: 'B · right support' };
export const model: Drawing = { A: { kind: 'normal', direction: 'up' }, G: { kind: 'weight', direction: 'down' }, B: { kind: 'normal', direction: 'up' } };

/** One cue for the next physical decision. Do not solve all three arrows after one slip. */
export function assessPanel(drawing: Drawing): { correct: boolean; feedback: string } {
  const entries = sites.flatMap(site => drawing[site] ? [{ site, ...drawing[site]! }] : []);
  if (!entries.length) return { correct: false, feedback: 'Choose a point on the panel to start a force arrow.' };
  if (entries.some(arrow => arrow.kind === 'reaction')) return { correct: false, feedback: 'Read the label in the direction “source → receiver”. Is the panel receiving every force you drew?' };
  if (entries.some(arrow => arrow.kind === 'weight' && arrow.site !== 'G')) return { correct: false, feedback: 'Weight acts at the centre of gravity. Is the geometric midpoint also the centre of gravity for this panel?' };
  if (entries.some(arrow => arrow.kind === 'normal' && arrow.site !== 'A' && arrow.site !== 'B')) return { correct: false, feedback: 'A support force starts where the support touches the panel. Check the tail of that arrow.' };
  if (entries.some(arrow => arrow.kind === 'weight' && arrow.direction !== 'down')) return { correct: false, feedback: 'Which way does Earth pull the panel?' };
  if (entries.some(arrow => arrow.kind === 'normal' && arrow.direction !== 'up')) return { correct: false, feedback: 'Each smooth support is underneath a horizontal face. Its force is perpendicular to that face and pushes the panel away.' };
  if (entries.length < 3) return { correct: false, feedback: 'Your arrows so far fit. Check every contact and the interaction with Earth before finishing.' };
  return { correct: true, feedback: 'Both supports push up where they touch. Earth pulls down at G, not at M. These are all the forces on the panel.' };
}

export function parsePanelDraft(raw?: string): Draft {
  const empty = { drawing: {}, checked: false, model: false };
  try {
    const d = JSON.parse(raw ?? 'null');
    if (!d || d.v !== 1 || !d.drawing || typeof d.drawing !== 'object') return empty;
    const drawing: Drawing = {};
    for (const site of sites) {
      const a = d.drawing[site];
      if (a && Object.hasOwn(names, a.kind) && directions.includes(a.direction)) drawing[site] = { kind: a.kind, direction: a.direction };
    }
    const checked = d.checked === true && Object.keys(drawing).length > 0;
    return { drawing, checked, model: checked && d.model === true };
  } catch { return empty; }
}
