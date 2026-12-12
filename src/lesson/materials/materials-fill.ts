import { materialsUnitCue } from '../../content/materials-display.ts';
import type { Filled } from '../../session/build.ts';

export const metreFormat = 'Right length. This box takes metres.';

/** Only the exact keyed length pair in its own slot can support a format
 * diagnosis. Never reinterpret an old mark, an arbitrary mm chip or a swap. */
export function materialsPlacement(key: string | undefined, filled: Filled, wrong: string[]) {
  if (!key || !materialsUnitCue(key)) return;
  const diameter = key === 'young/stress' || key === 'material-graphs/breaking';
  const slot = diameter ? 'd' : 'Δx';
  const alias = diameter ? 'mm' : 'cm';
  if (wrong.some(box => box !== slot && filled[box] === alias)) return 'misplaced';
  if (wrong.length === 1 && wrong[0] === slot && filled[slot] === alias) return 'metres';
}
