import { equalDistanceRun as cart, pacePosition } from '../../physics/average-speed.ts';
import { checkMeasurement } from '../../session/measurement.ts';
import { clockNumber } from './finishClockVerdict.ts';

/** This clock is a lab observation, not an assessment. Blank unit means the printed seconds. */
export function diamondTime(entry: string) {
  const match = entry.trim().replace(/−/g, '-').replace(',', '.')
    .match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)\s*(.*)$/i);
  if (!match || !Number.isFinite(Number(match[1])) || (match[2] && match[2] !== 's')) {
    return { kind: 'invalid', cue: 'Use seconds (s), or enter just the number.' } as const;
  }
  const time = Number(match[1]);
  if (time < 0) return { kind: 'invalid', cue: 'Time since the start can’t be negative.' } as const;
  if (checkMeasurement(time + ' s', { value: cart.first, unit: 's', tolerance: .001 })) {
    return { kind: 'hit' } as const;
  }
  const position = pacePosition(cart, time);
  const observation = time >= cart.total ? 'At the finish. Try less time.'
    : position < cart.change ? 'Short of the diamond. Try more time.' : 'Past the diamond. Try less time.';
  const advice = time >= cart.total ? 'B is at the finish. Try an earlier time.'
    : position < cart.change ? 'B is short of the diamond. Try more time.'
    : 'B is past the diamond. Try less time.';
  return { kind: 'miss', time, position, cue: 'At ' + clockNumber(position, 5) + ' m, ' + advice, observation } as const;
}
