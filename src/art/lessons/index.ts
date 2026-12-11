// Map and preview drawings. Only the opening cart has a second, wider camera.
import { outline } from '../../content/motion/outline.ts';
import { Scene, paint, type Drawing } from '../scene.ts';
import { energyColors, fluidsMaterialsColors, forcesColors, momentumColors, motionColors, type SetColors } from './colors.ts';
import { energyDrawings } from './energy.ts';
import { fluidsMaterialsDrawings } from './fluidsMaterials.ts';
import { forcesDrawings } from './forces.ts';
import { momentumDrawings } from './momentum.ts';
import { timingCart } from './motionInstruments.ts';
import { FLIGHT, TIME_IN_PICTURE, motionDrawings, projectilesNoBall } from './motion.ts';

const SETS: [Record<string, () => Drawing>, SetColors][] = [
  [Object.fromEntries(outline.map(([id, , , , art]) => [id, motionDrawings[art]])), motionColors],
  [forcesDrawings, forcesColors],
  [momentumDrawings, momentumColors],
  [energyDrawings, energyColors],
  [fluidsMaterialsDrawings, fluidsMaterialsColors],
];

export const drawnLessons: string[] = SETS.flatMap(([drawings]) => Object.keys(drawings));

export type LessonArt = { xml: string; width: number; height: number; label: string };

/** A drawing is built once per theme: the maths is cheap, but the map will ask often. */
const made = new Map<string, LessonArt>();

export function lessonArt(lessonId: string, dark: boolean, view: 'map' | 'home' = 'map'): LessonArt | undefined {
  const wide = view === 'home' && lessonId === 'average-speed';
  const key = `${wide ? 'wide' : 'regular'}|${lessonId}|${dark ? 'dark' : 'light'}`;
  const had = made.get(key);
  if (had) return had;
  const set = SETS.find(([drawings]) => lessonId in drawings);
  if (!set) return undefined;
  const d = wide ? timingCart(true) : set[0][lessonId]();
  const art = { xml: paint(d, dark ? set[1].dark : set[1].light), width: d.box.width, height: d.box.height, label: d.label };
  made.set(key, art);
  return art;
}

/**
 * The apparatus without its moving balls, a reusable sprite centred on its
 * origin, and the common timebase for both observations.
 */
export type LessonFlight = { still: string; ball: string; size: number; origin: { x: number; y: number }; ticks: number; rate: number };

const flights = new Map<boolean, LessonFlight>();

export function lessonFlight(lessonId: string, dark: boolean): LessonFlight | undefined {
  if (lessonId !== 'projectiles' && lessonId !== 'one-clock') return undefined;
  const cached = flights.get(dark);
  if (cached) return cached;
  const colors = dark ? motionColors.dark : motionColors.light;
  const base = projectilesNoBall();
  const s = Scene();
  s.ball([0, 0, 0], FLIGHT.R);
  const ball = s.svg('');
  const flight = {
    still: paint(base, colors), ball: paint(ball, colors), size: ball.box.width,
    origin: { x: base.box.x, y: base.box.y }, ticks: TIME_IN_PICTURE, rate: 36,
  };
  flights.set(dark, flight);
  return flight;
}
