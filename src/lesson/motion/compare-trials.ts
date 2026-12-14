import { directRoute, detourRoute, routeDistance, shortDetour } from '../../physics/displacement.ts';
import { cycleRide, gradient, rate } from '../../physics/motion-lab.ts';

export type TrialKind = 'speed' | 'route' | 'slope' | 'areas';
type Sample = { values: readonly number[]; reading: string; caption: string };
export type Trial = {
  title: string; prompt: string; action: string;
  choices: readonly [id: string, label: string][];
  answer: string;
  base: Sample; changed: Sample;
  explain: string;
};

const twoSpeeds = cycleRide(false, 3, 6, 36);
const area = (time: number, peak: number) => time * peak / 2;

export function trialComparison(kind: TrialKind): Trial {
  switch (kind) {
    case 'speed': {
      const t = twoSpeeds.total;
      const tWithWait = t + 4;
      const v = rate(twoSpeeds.length, t);
      const slow = rate(twoSpeeds.length, tWithWait);
      return {
        title: 'The gate closes', prompt: 'The cart waits 4 s at the gate. Its speeds while moving stay the same. What happens to its average speed?',
        action: 'Run with the wait', choices: [['higher', 'Higher'], ['same', 'No change'], ['lower', 'Lower']], answer: 'lower',
        base: { values: [twoSpeeds.length, t, v], reading: t + ' s', caption: 'Original run' },
        changed: { values: [twoSpeeds.length, tWithWait, slow], reading: tWithWait + ' s', caption: '4 s at the gate' },
        explain: 'The same 36 m takes 12 s instead of 8 s. The moving speeds do not change, but 36 ÷ 12 is only 3 m/s.',
      };
    }
    case 'route': {
      const old = routeDistance(detourRoute);
      const shorter = routeDistance(shortDetour);
      const endpoint = routeDistance(directRoute);
      return {
        title: 'A new harbour lane', prompt: 'The boat takes the shorter detour to the same jetty. Which measurement gets smaller?',
        action: 'Try the shortcut', choices: [['distance', 'Distance only'], ['displacement', 'Displacement only'], ['both', 'Both']], answer: 'distance',
        base: { values: [old, endpoint], reading: old + ' m', caption: 'Original detour' },
        changed: { values: [shorter, endpoint], reading: shorter + ' m', caption: 'Shorter detour' },
        explain: 'Distance drops from 20 m to 16 m. Only the endpoints fix the displacement: it is still 12 m east.',
      };
    }
    case 'slope': {
      const rise = 10 - 2;
      const v = gradient(0, 2, 4, 10);
      const slower = gradient(0, 2, 8, 10);
      return {
        title: 'Same rise, new clock', prompt: 'The second carrier gets from 2 m to 10 m in 8 s rather than 4 s. How does the slope change?',
        action: 'Plot the second run', choices: [['double', 'Twice as steep'], ['same', 'Same slope'], ['half', 'Half as steep']], answer: 'half',
        base: { values: [rise, 4, v], reading: v + ' m/s', caption: '4-second run' },
        changed: { values: [rise, 8, slower], reading: slower + ' m/s', caption: '8-second run' },
        explain: 'Both graphs rise 8 m. The second runs for twice as long, so 8 ÷ 8 is half of 8 ÷ 4.',
      };
    }
    case 'areas': {
      const out = area(4, 4), back = area(4, -2), faster = area(4, -4);
      return {
        title: 'Close the gap', prompt: 'Give the return triangle the same width and height as the outward triangle. Where will the puck finish?',
        action: 'Overlay the new return', choices: [['further', 'East of start'], ['start', 'At the start'], ['past', 'West of start']], answer: 'start',
        base: { values: [out, back, out + back, out - back], reading: '+4 m', caption: 'Smaller return area' },
        changed: { values: [out, faster, out + faster, out - faster], reading: '0 m', caption: 'Matching areas' },
        explain: '+8 m and −8 m cancel. The puck is back at the start, but the total distance travelled is 16 m.',
      };
    }
  }
}
