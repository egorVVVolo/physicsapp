import type { ExploreScreen } from '../../content/types.ts';
import { keepUnits } from '../../content/units.ts';
import { copperReading, detectorGap, springColumns, wireColumns, workSlice } from '../../figures/materials-readings.ts';
import { spacerFitDisplay } from '../../figures/spacer-fit-display.ts';
import { fixed, sig } from '../../physics/format.ts';
import { compareSpringStops } from '../../physics/material-depth.ts';

// On phones the question replaces the rig. Bring just the relevant reading
// across, even if the learner tried a different setting from the suggested one.
// No history is inferred: going back and changing the rig changes the prompt.
export function trialPrompt({ id, fig, question }: ExploreScreen, value: number) {
  if (id === 'graph' && fig.kind === 'spring' && fig.alignExtension !== undefined) {
    const [spring] = springColumns(fig, value);
    const gap = detectorGap(spring.rest, fig.alignExtension);
    if (gap) return keepUnits(`At ${spring.values.load} N the end stops ${gap}. Which load hits ${fixed(fig.alignExtension, 1)} cm?`);
  }
  if (id === 'graph' && fig.kind === 'wire' && fig.referenceLoad !== undefined) {
    const [a, b] = wireColumns(fig, value);
    const relation = a.epsilon === b.epsilon ? 'the same strain as' : a.epsilon < b.epsilon ? 'less strain than' : 'more strain than';
    return keepUnits(`A at ${value} N has ${relation} B at ${fig.referenceLoad} N. What does the stress–strain slope measure?`);
  }
  if (id === 'press' && fig.kind === 'wire' && fig.press === 'trial' && fig.pressLimit !== undefined) {
    const { travel } = spacerFitDisplay(value, fig.pressLimit);
    return keepUnits(`${value} mm² gives ${travel}. Which is the smallest option within ${fixed(fig.pressLimit, 3)} mm?`);
  }
  if (id === 'release' && fig.kind === 'material' && fig.view === 'loop' && fig.unload === true) {
    const { reach, release } = copperReading(fig, value);
    if (release && release.permanent > 0) {
      return keepUnits(`Strain fell from ${fixed(reach, 1)} × 10⁻³ to ${fixed(release.permanent, 1)} × 10⁻³. Which path fits?`);
    }
    if (reach > 0) return keepUnits('Your wire returned to zero. From 4.0 × 10⁻³ it keeps some strain. Which return path fits?');
  }
  if (id === 'graph' && fig.kind === 'launcher' && value >= 2) {
    const previous = workSlice(fig.k, value - 1).part;
    const last = workSlice(fig.k, value).part;
    return keepUnits(`Last two 1 cm strips: ${previous} then ${last}. A new spring needs 2 N per cm. Which step takes more work?`);
  }
  if (id === 'mean-push' && fig.kind === 'launcher' && fig.compareStops && fig.k2) {
    const { a, b, winner } = compareSpringStops(fig.k, fig.k2, fig.x, value / 100);
    const readings = `A: ${sig(a.work, 2)} J. B: ${sig(b.work, 2)} J.`;
    return keepUnits(readings + (winner === 'B' ? ' Why did B take the lead?' : ' How can B take the lead?'));
  }
  return question.prompt;
}
