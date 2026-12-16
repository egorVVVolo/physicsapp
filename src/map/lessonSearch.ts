import { course } from '../content/course.ts';
import { mapLessons } from './states.ts';

// Names a learner may remember from class rather than the map's story titles.
const terms: Record<string, string> = {
  'distance-direction': 'scalar vector',
  'position-graph': 'position time graph x t gradient slope',
  'velocity-graph': 'velocity time graph v t area gradient slope',
  'another-seat': 'relative velocity frames of reference',
  'constant-acceleration': 'suvat equations of motion',
  'measuring-g': 'gravity gravitational acceleration',
  'adding-vectors': 'components',
  'one-clock': 'projectile motion range',
  'free-body': 'free body diagrams',
  'f-ma': 'Newton second 2nd law F ma resultant force mass',
  'normal-reaction': 'normal reaction weight lift',
  'terminal-velocity': 'terminal velocity drag air resistance',
  moments: 'moments pivot torque',
  balance: 'equilibrium',
  'ke-gpe': 'KE GPE gravitational',
  conservation: 'conservation of energy',
  'density-upthrust': 'buoyancy floating',
  viscosity: 'viscosity Stokes law',
  hooke: 'springs extension',
  'material-graphs': 'stress strain elastic plastic',
  'strain-energy': 'spring potential',
};

function words(value: string) {
  return value.toLowerCase().replace(/['’]s\b/g, '').split(/[^a-z0-9]+/)
    .filter(Boolean).map(word => word.length > 3 && !word.endsWith('ss') ? word.replace(/s$/, '') : word);
}

// Match prefixes of words, not substrings ("work" should rank Work done
// before Motion workout). Keep course order within each group of matches.
export function searchLessons(query: string, finished: Set<string>, started: Set<string>) {
  const tokens = words(query);
  if (!tokens.length) return [];
  const { list, unlockBy } = mapLessons(course.levels, { finished, started, gold: () => false });
  // Keep axis pairs such as v–t distinct from the initials in “terminal velocity”.
  const pair = tokens.length === 2 && tokens.every(t => t.length === 1);
  const matches = (terms: string[]) => tokens.every(t => terms.some(w => pair ? w === t : w.startsWith(t)));
  return list.flatMap(lesson => {
    if (!lesson.ready) return [];
    const { levelId, id, title, state } = lesson;
    const topic = course.levels.find(l => l.id === levelId)!.title;
    const name = words(title);
    const subject = words(topic);
    if (levelId === 'motion') subject.push('kinematics');
    const indexed = [...name, ...subject, ...words(terms[id] ?? '')];
    if (!matches(indexed)) return [];
    const wholeTopic = query.trim().toLowerCase() === topic.toLowerCase();
    const rank = wholeTopic ? -1 : tokens.every(t => name.includes(t)) ? 0 : matches(name) ? 1 : matches(subject) ? 2 : 3;
    const status = state === 'locked' ? 'Locked' : lesson.started ? 'In progress' : state === 'done' ? 'Complete' : '';
    return [{ id, levelId, title, rank, status: status ? topic + ' · ' + status : topic, unlockBy: state === 'locked' ? unlockBy : '' }];
  }).sort((a, b) => a.rank - b.rank);
}
