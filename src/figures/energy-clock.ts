type Frame = { key: string; elapsed: number };

// A frame timestamp can predate the first effect. A changed apparatus or
// replay must not inherit the previous endpoint, even for that first tick.
export function advanceClip(previous: Frame, key: string, duration: number, dt: number): Frame {
  const start = previous.key === key ? previous.elapsed : 0;
  const elapsed = Math.min(duration, start + Math.max(0, dt));
  return previous.key === key && previous.elapsed === elapsed ? previous : { key, elapsed };
}
