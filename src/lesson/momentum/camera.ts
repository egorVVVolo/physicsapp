// All contact points stay at the measured positions. This is a closer
// camera, not a rescaling of the physics or the direction of a velocity.
export const REVERSAL_CAMERA = { wall: 313, scale: 1.68, travel: 99, footprint: 105 } as const;

export function closeTrolley({ travel, gap, squeeze }: { travel: number; gap: number; squeeze: number },
  view: { wall: number; scale: number; travel: number; footprint: number }) {
  return {
    rear: view.wall + (travel - gap) * view.travel - view.scale * view.footprint,
    squeezed: squeeze * view.travel / view.scale,
  };
}

export function movementCue(v: number): 'left' | 'still' | 'right' {
  return Math.abs(v) < 0.05 ? 'still' : v > 0 ? 'right' : 'left';
}
