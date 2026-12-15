import type { PredictScreen } from './types.ts';
import { keepUnits } from './units.ts';

// Short options keep all the alternatives visible together at large text
// sizes. They're the same predictions, including the same distractors.
function labels(screen: PredictScreen, words: Readonly<Record<string, string>>): PredictScreen {
  const options = screen.options.map(o => Object.hasOwn(words, o.id) ? { ...o, label: keepUnits(words[o.id]) } : o);
  return { ...screen, options };
}

export function predictionDisplay(lessonId: string, screen: PredictScreen): PredictScreen {
  if (screen.id !== 'hook' || !screen.fig) return screen;
  const fig = screen.fig;
  switch (lessonId + '/' + fig.kind) {
    case 'normal-reaction/lift':
      // The at-rest check follows the committed experiment, not the radio choice.
      return screen.after === 'Check at rest' ? { ...screen, after: 'Run the lift' } : screen;
    case 'momentum/wall':
      // The reduced-motion still shows only the outgoing velocities.
      if (fig.kind !== 'wall') return screen;
      return { ...screen, prompt: keepUnits(
        `Both hit the wall at ${fig.u.toFixed(1)} m/s. A rebounds at ${fig.back.toFixed(1)} m/s. B stops. Which momentum change has the greater magnitude?`,
      ) };
    case 'moments/spanner':
      return labels(screen, { priya: 'Priya: farther out', tom: 'Tom: at right angles', same: 'Equal: same force and tool' });
    case 'balance/broom':
      return labels(screen, { brush: 'The short brush end', handle: 'The long handle', same: 'Equal: it balanced' });
    case 'conservation/cliff':
      // All three leave the same point. A reaches the highest point later.
      return labels(screen, { A: 'A, aimed 45° up' });
    case 'viscosity/tube':
      return labels(screen, { same: 'The same', twice: '2× as fast', four: '4× as fast', eight: '8× as fast' });
    case 'material-graphs/material':
      return labels(screen, { none: 'Zero', all: '5.0 × 10⁻³' });
    default: return screen;
  }
}
