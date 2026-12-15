import { directRoute, detourRoute, routeDistance, shortDetour } from '../../physics/displacement.ts';
import { cycleRide, gradient, rate } from '../../physics/motion-lab.ts';

export type TrialKind = 'speed' | 'route' | 'slope' | 'areas';
type Sample = { values: readonly number[]; reading: string; caption: string };
export type Trial = {
  title: string; prompt: string; action: string;
  choices: readonly [id: string, label: string][];
  answer: string;
  base: Sample; changed: Sample;
  explain: (picked: string) => string;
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
        title: 'The gate closes', prompt: 'Add a 4 s stop to this run. What happens to the average speed?',
        action: 'Run with the wait', choices: [['higher', 'Higher'], ['same', 'No change'], ['lower', 'Lower']], answer: 'lower',
        base: { values: [twoSpeeds.length, t, v], reading: t + ' s', caption: 'Original run' },
        changed: { values: [twoSpeeds.length, tWithWait, slow], reading: tWithWait + ' s', caption: '4 s at the gate' },
        explain: picked => picked === 'higher'
          ? 'The stop adds time, but no distance. A larger divisor makes the average smaller.'
          : picked === 'same'
          ? 'The clock keeps running while stopped. Now 36 m takes 12 s, so the average is 3 m/s.'
          : 'The same 36 m takes 12 s instead of 8 s. The average falls from 4.5 to 3 m/s.',
      };
    }
    case 'route': {
      const old = routeDistance(detourRoute);
      const shorter = routeDistance(shortDetour);
      const endpoint = routeDistance(directRoute);
      return {
        title: 'A shorter route', prompt: 'Same start and jetty. Which value falls with a shorter route?',
        action: 'Try the shortcut', choices: [['distance', 'Distance only'], ['displacement', 'Displacement only'], ['both', 'Both']], answer: 'distance',
        base: { values: [old, endpoint], reading: old + ' m', caption: 'Original detour' },
        changed: { values: [shorter, endpoint], reading: shorter + ' m', caption: 'Shorter detour' },
        explain: picked => picked === 'both'
          ? 'The route shrinks by 4 m. The jetty has not moved, so displacement stays 12 m east.'
          : picked === 'displacement'
          ? 'The arrow still joins the same endpoints. The path the boat follows gets shorter.'
          : 'The boat travels 16 m instead of 20 m. It still ends 12 m east of the start.',
      };
    }
    case 'slope': {
      const rise = 10 - 2;
      const v = gradient(0, 2, 4, 10);
      const slower = gradient(0, 2, 8, 10);
      return {
        title: 'Same track', prompt: 'Go from 2 m to 10 m in 8 s instead. How steep is the new line?',
        action: 'Plot the second run', choices: [['double', 'Twice as steep'], ['same', 'Same slope'], ['half', 'Half as steep']], answer: 'half',
        base: { values: [rise, 4, v], reading: v + ' m/s', caption: '4-second run' },
        changed: { values: [rise, 8, slower], reading: slower + ' m/s', caption: '8-second run' },
        explain: picked => picked === 'double'
          ? 'Time is the divisor. Doubling it halves the slope, from 2 m/s to 1 m/s.'
          : picked === 'same'
          ? 'The rise stays at 8 m, but it spreads over twice as much time. The line flattens.'
          : 'Both runs gain 8 m. Dividing by 8 s instead of 4 s halves the slope.',
      };
    }
    case 'areas': {
      const out = area(4, 4), back = area(4, -2), faster = area(4, -4);
      return {
        title: 'Close the gap', prompt: 'Match the return area to the outward area. Where does the puck finish?',
        action: 'Overlay the new return', choices: [['further', 'East of start'], ['start', 'At the start'], ['past', 'West of start']], answer: 'start',
        base: { values: [out, back, out + back, out - back], reading: '+4 m', caption: 'Smaller return area' },
        changed: { values: [out, faster, out + faster, out - faster], reading: '0 m', caption: 'Matching areas' },
        explain: picked => picked === 'past'
          ? 'To finish west, the return area must be larger. Here +8 m and −8 m cancel.'
          : picked === 'further'
          ? 'The return now covers the full 8 m back. No eastward displacement remains.'
          : '+8 m and −8 m cancel. The puck travels 16 m and ends where it started.',
      };
    }
  }
}
