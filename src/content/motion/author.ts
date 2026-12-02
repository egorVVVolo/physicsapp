import type { ChallengeScreen, ChoiceScreen, Experiment, GraphFig, LabScreen, Lesson, ResponseScreen, Screen } from '../types.ts';
import { motionRefs, type MotionId } from './outline.ts';

export const lab = (id: string, experiment: Experiment, title: string, body: string, action: string): LabScreen =>
  ({ id, kind: 'lab', experiment, title, body, action });
export const note = (id: string, ...body: string[]): Screen => ({ id, kind: 'text', body });
export const number = (id: string, prompt: string, value: number, unit: string, why: string, hint: string, tolerance = 0.001): ResponseScreen =>
  ({ id, kind: 'response', prompt, answer: { value, unit, tolerance }, why, hint });
export const explain = (id: string, prompt: string, criterion: string, why: string): ResponseScreen =>
  ({ id, kind: 'response', prompt, answer: { criterion }, why, hint: '' });
type Wrong = [label: string, hint: string, mistake?: string];
export const choice = (id: string, prompt: string, right: string, wrong: Wrong[], why: string): ChoiceScreen => ({
  id, kind: 'choice', prompt, why, options: [
    { id: 'right', label: right, correct: true },
    ...wrong.map(([label, hint, mistake], i) => ({ id: 'alt' + i, label, hint, mistake })),
  ],
});
export const challenge = (prompt: string, hint: string, solution: string): ChallengeScreen => ({ id: 'challenge', kind: 'challenge', prompt, hint, solution });
export const graph = (y: GraphFig['y'], header: string, u: number, a: number, time: number, max: number, tick: number): GraphFig =>
  ({ kind: 'graph', y, header, lines: [{ id: 'A', trip: { u, phases: [{ dt: time, a }] } }], tMax: time, tTick: 1, yMax: max, yTick: tick });
export function lesson(id: MotionId, formula: string, idea: string, story: Screen[], skillCheck: Lesson['skillCheck'], recap: Lesson['recap']['fig']): Lesson {
  const ref = motionRefs.find(r => r.id === id)!;
  const chapters = id === 'motion-workout' ? [] : [
    { title: 'See it move', from: story[0].id }, { title: 'Try the idea', from: 'base' }, { title: 'Change one thing', from: 'turn' },
  ];
  return { id, title: ref.title, spec: ref.spec, edition: 'motion', minutes: id === 'motion-workout' ? 14 : 9, chapters,
    cast: [], story, skillCheck, card: { formula, idea }, recap: { fig: recap, text: idea }, youCanNow: [ref.about, idea] };
}
