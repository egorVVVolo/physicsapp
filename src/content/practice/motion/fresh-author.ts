// Fixed authoring identities: changing a label, unit style, course or transport must never replenish a family.
import { freshSkills, type FreshSkillId } from './fresh-skills.ts';
import type { FreshVisual } from '../../../practice/fresh-visual.ts';
import { MECHANICS_ID } from '../../courses.ts';
import type { ChoiceScreen, ResponseScreen } from '../../types.ts';
import { keepUnitsIn } from '../../units.ts';
export const FRESH_COURSE_ID = MECHANICS_ID;
type Numeric = ResponseScreen & { answer: { value: number; unit: string; tolerance: number } };
type Mode = 'word' | 'reasoning' | 'timeline' | 'route' | 'lap-clock' | 'intervals' | 'belt' |
  'unknown-width' | 'return-time' | 'strobe' | 'opposing' | 'reversal';
export type FreshItem = {
  id: string;
  familyId: string;
  canonicalId: string;
  skillId: FreshSkillId;
  lessonId: string;
  courseIds: readonly string[];
  prerequisites: readonly string[];
  starter: boolean;
  title: string;
  representation: Mode;
  visual?: FreshVisual;
  mistake: string;
  hint: string;
  feedback: string;
  screen: ChoiceScreen | Numeric;
};

type Prompt = Pick<FreshItem, 'title' | 'visual' | 'representation' | 'mistake' | 'hint' | 'feedback'> & {
  family: string;
  prompt: string;
  why: string;
};
type NumericData = { value: number; unit: string; cues?: ReadonlyArray<[number, string]> };
type ChoiceData = { options: ReadonlyArray<[label: string, hint?: string]>; right: number };

export function author(skillId: FreshSkillId) {
  const skill = freshSkills.find(entry => entry.id === skillId)!;
  const section = 'section' in skill ? skill.section : 'motion';
  const familyPrefix = section === 'motion' ? 'kinematics' : section;
  return (id: string, data: Prompt & (NumericData | ChoiceData), starter = false): FreshItem => {
    const { family, title, representation, mistake, prompt, why, hint, feedback } = data;
    const screen: FreshItem['screen'] = 'options' in data ? {
      kind: 'choice', id, prompt, why,
      options: data.options.map(([label, cue], i) => ({
        id: 'abc'[i], label, ...(i === data.right ? { correct: true } : { hint: cue ?? hint }),
      })),
    } : {
      kind: 'response', id, prompt, why, hint, feedback,
      answer: { value: data.value, unit: data.unit, tolerance: 0.001 },
      missCues: data.cues?.map(([value, cue]) => ({ value, cue })),
    };
    return keepUnitsIn({
      id, familyId: familyPrefix + '/' + family, canonicalId: section + '/' + id, courseIds: [FRESH_COURSE_ID],
      lessonId: skill.lessonId, skillId: skill.id, prerequisites: starter ? [] : [skill.lessonId],
      starter, title, representation, mistake, hint, feedback, screen,
      ...(data.visual && { visual: data.visual }),
    });
  };
}
