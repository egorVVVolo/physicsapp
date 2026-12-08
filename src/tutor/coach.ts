/** Authored prompts for the offline preview; no model, grading or text analysis. */
export type TutorIntent = 'stuck' | 'why';
export type TutorSource = 'braking' | 'homework';
export type TutorStage = 'unchecked' | 'incorrect' | 'correct';
export type TutorCue = Readonly<{ title: string; body: string }>;

const homework: Record<TutorIntent, TutorCue> = {
  stuck: {
    title: 'Find a starting point',
    body: 'This is a self-check, not a reading of your answer. Circle what you need to find. Which detail in the question could help you start?',
  },
  why: {
    title: 'Explain one step',
    body: 'This is a self-check, not a mark. Pick one line of your working. What has to be true about the motion for that line to hold?',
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
      body: 'Before changing a number, compare your exit speed with the entry speed. Does that fit what the brakes do?',
    },
    why: {
      title: 'Locate the change',
      body: 'On your chosen axis, mark the entry and exit velocities. Which way would you move along the axis to get from the first to the second?',
    },
  },
  correct: {
    stuck: {
      title: 'Explain the braking',
      body: 'Sketch the entry and exit velocity arrows with their tails together. The arrow from the first tip to the second shows how the velocity changed.',
    },
    why: {
      title: 'Flip the axis',
      body: 'Reverse the axis: velocity and acceleration both change sign. They still point opposite ways, so the cart still slows. Its speed is unchanged by your choice of axis.',
    },
  },
};

export function makeCue(intent: TutorIntent, source: TutorSource, stage: TutorStage = 'unchecked'): TutorCue {
  return source === 'braking' ? braking[stage][intent] : homework[intent];
}
