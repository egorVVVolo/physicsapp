// Focus belongs to the row, not to the recommendation: the puck only shows lesson state.
import { memo } from 'react';
import { PUCK_W, puckArt } from '@/art/puck';
import type { PuckState } from '@/map/states';
import { useTheme } from '@/theme/ThemeContext';
import { puckTones } from '@/theme/tokens';
import { Art } from '@/ui/Art';

export const MapPuck = memo(function MapPuck({ levelId, state, chaptersDone, chapters }: { levelId: string; state: PuckState; chaptersDone: number; chapters: number }) {
  const { dark } = useTheme();
  const xml = puckArt(state, puckTones(levelId, dark, state), { done: chaptersDone, total: chapters });
  return <Art xml={xml} width={PUCK_W} />;
});
