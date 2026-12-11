// Two one-way presentation flags. No lesson data, prompts, draft or answers.
type IO = { getItem(key:string): Promise<string|null>; setItem(key:string,value:string): Promise<void> };
export type TutorVisit = { introSeen: boolean; exampleStarted: boolean };
const intro = 'tutor/intro/v1', example = 'tutor/example/v1';

export function createTutorVisitStore(io: IO) {
  // A second tab skipping the intro cannot roll back an already started
  // example. Keep the same behaviour in memory if persistence is unavailable.
  let seen = false, started = false;
  const read = (key: string) => io.getItem(key).catch(() => null);
  return {
    async load(): Promise<TutorVisit> {
      const flags = await Promise.all([read(intro), read(example)]);
      started ||= flags[1] === '1';
      seen ||= started || flags[0] === '1';
      return {introSeen:seen,exampleStarted:started};
    },
    async remember(event: 'intro' | 'example') {
      seen = true;
      started ||= event === 'example';
      await io.setItem(event === 'example' ? example : intro, '1').catch(() => {});
    },
  };
}
