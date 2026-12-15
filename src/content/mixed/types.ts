export type MixOption = { label: string; cue?: string };

export type MixStep = {
  question: string;
  options: readonly [MixOption, MixOption, MixOption];
  correct: 0 | 1 | 2;
  why: string;
};

/** No topic label until the learner has chosen a method. */
export type MixCase = {
  lessonId: string;
  title: string;
  scene: string;
  readings?: readonly [string, string] | readonly [string, string, string];
  method: MixStep;
  solve: MixStep;
};

export type MixOutcome = 'independent' | 'corrected' | 'revealed';
