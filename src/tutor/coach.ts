/** Authored prompts for the offline preview; no model, grading or text analysis. */
export type TutorIntent = 'stuck' | 'why';
export type TutorSource = 'braking' | 'homework';
export type TutorStage = 'unchecked' | 'incorrect' | 'correct';
export type TutorCue = Readonly<{ title: string; body: string }>;

const homework: Record<TutorIntent, TutorCue> = {
  stuck: {
    title: 'Name the unknown',
    body: 'What quantity and unit do you need? Which given values could help you find it?',
  },
  why: {
    title: 'Explain one step',
    body: 'Pick one line of your working. What has to be true for that step to hold?',
  },
};

const braking: Record<TutorStage, Record<TutorIntent, TutorCue>> = {
  unchecked: {
    stuck: {
      title: 'Mark your axis',
      body: 'Draw the positive direction beside the track. Now draw the cart’s velocity at each gate. Which velocity arrow should be shorter?',
    },
    why: {
      title: 'Look at the change',
      body: 'Draw the two velocity arrows from the same starting point. Which way would you move the first tip to reach the second?',
    },
  },
  incorrect: {
    stuck: {
      title: 'Check the prediction',
      body: 'Choose the positive direction. Does the change in velocity point with the motion or against it?',
    },
    why: {
      title: 'Locate the change',
      body: 'On your chosen axis, mark the entry and exit velocities. Which way would you move along the axis to get from the first to the second?',
    },
  },
  correct: {
    stuck: {
      title: 'Explain the braking',
      body: 'A shorter exit arrow means the change in velocity points back along the track, opposite to the motion.',
    },
    why: {
      title: 'Flip the axis',
      body: 'Reverse the axis. Both signs change, but velocity and acceleration still point opposite ways. The cart still slows down.',
    },
  },
};

export function makeCue(intent: TutorIntent, source: TutorSource, stage: TutorStage = 'unchecked'): TutorCue {
  return source === 'braking' ? braking[stage][intent] : homework[intent];
}
