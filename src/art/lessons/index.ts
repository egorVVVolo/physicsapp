// The 3D drawing of each lesson (version 5), painted for the theme. Used on Me and, next, above the puck on the map.
import { paint, type Drawing } from '../scene.ts';
import { energyColors, fluidsMaterialsColors, forcesColors, momentumColors, motionColors, type SetColors } from './colors.ts';
import { energyDrawings } from './energy.ts';
import { fluidsMaterialsDrawings } from './fluidsMaterials.ts';
import { forcesDrawings } from './forces.ts';
import { momentumDrawings } from './momentum.ts';
import { motionDrawings } from './motion.ts';

const SETS: [Record<string, () => Drawing>, SetColors][] = [
  [motionDrawings, motionColors],
  [forcesDrawings, forcesColors],
  [momentumDrawings, momentumColors],
  [energyDrawings, energyColors],
  [fluidsMaterialsDrawings, fluidsMaterialsColors],
];

export const drawnLessons: string[] = SETS.flatMap(([drawings]) => Object.keys(drawings));

export type LessonArt = { xml: string; width: number; height: number; label: string };

/** A drawing is built once per theme: the maths is cheap, but the map will ask often. */
const made = new Map<string, LessonArt>();

export function lessonArt(lessonId: string, dark: boolean): LessonArt | undefined {
  const key = `${lessonId}|${dark ? 'dark' : 'light'}`;
  const had = made.get(key);
  if (had) return had;
  const set = SETS.find(([drawings]) => lessonId in drawings);
  if (!set) return undefined;
  const d = set[0][lessonId]();
  const art = { xml: paint(d, dark ? set[1].dark : set[1].light), width: d.box.width, height: d.box.height, label: d.label };
  made.set(key, art);
  return art;
}
