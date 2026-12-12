// On a short phone the first recap action can appear in the very same spot
// as Finish. Keep the original target mounted until a buffered second tap is
// over. This window also covers keyboard activation and reduced motion.
export function energyExit() {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return {
    get pending() { return timer !== undefined; },
    finish(next: () => void) {
      if (timer === undefined) timer = setTimeout(next, 240);
    },
    cancel() {
      if (timer !== undefined) clearTimeout(timer);
    },
  };
}
