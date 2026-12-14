export const freshSkills = [
  { id: 'average-speed', title: 'Average speed', lessonId: 'average-speed', reason: 'Connect the distance to the whole journey time.' },
  { id: 'signed-area', title: 'Signed area', lessonId: 'velocity-graph', reason: 'Try reading a different velocity graph.' },
  { id: 'braking-signs', title: 'Braking signs', lessonId: 'constant-acceleration', reason: 'Choose a direction, then track the change in velocity.' },
  { id: 'displacement', title: 'Displacement', lessonId: 'distance-direction', reason: 'Compare the route with the change in position.' },
  { id: 'position-slope', title: 'Position graphs', lessonId: 'position-graph', reason: 'Read velocity from the slope of a position graph.' },
] as const;
export type FreshSkillId = (typeof freshSkills)[number]['id'];

// Never infer a particular misconception from a lesson-wide percentage or from a sibling question.
export const freshSources: Record<FreshSkillId, readonly string[]> = {
  'average-speed': [
    'average-speed/build-the-method', 'average-speed/turn', 'average-speed/recall-scale-trip',
    'average-speed/photo-speed-si', 'average-speed/inspection-window', 'motion-workout/inspection',
  ],
  'signed-area': [
    'velocity-graph/area-reasoning', 'velocity-graph/greenhouse-cart.displacement',
    'velocity-graph/greenhouse-cart.distance', 'motion-workout/encoder',
  ],
  'braking-signs': [
    'velocity-graph/carriage-acceleration', 'constant-acceleration/without-time',
    'constant-acceleration/gate', 'constant-acceleration/westbound-gate',
  ],
  displacement: [
    'distance-direction/turn', 'distance-direction/recall-crossing', 'distance-direction/yard-distance',
    'distance-direction/yard-velocity', 'distance-direction/vector-pair',
  ],
  'position-slope': [
    'position-graph/same-height-log', 'position-graph/stop-at-seven',
    'position-graph/sled-tangent', 'position-graph/turn-or-cross',
  ],
};

export function isFreshSkillId(value: unknown): value is FreshSkillId {
  return freshSkills.some(skill => skill.id === value);
}

// A workout may point back to an earlier skill. Being a completed lesson alone is not enough.
export function supportsFreshLesson(skillId: FreshSkillId, lessonId: string): boolean {
  return freshSources[skillId].some(key => key.startsWith(lessonId + '/'));
}
