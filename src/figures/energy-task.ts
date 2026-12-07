import type { EnergyTaskFig } from '../content/types.ts';

export function describeEnergyTask(f: EnergyTaskFig): string {
  switch(f.scene) {
    case 'stairs': return `A ${f.mass} kg student climbs a staircase. Vertical rise ${f.rise.toFixed(1)} m; horizontal run ${f.run.toFixed(1)} m.`;
    case 'braking': return 'Two trials of the same car. In the second it starts twice as fast. Both show the same braking force pointing opposite to the velocity. The stopping positions are not shown.';
    case 'coaster': return `Side view. A is ${f.start} m above the reference level; B is ${f.crest} m above the same reference level. The track dips between them.`;
    case 'crane': return `Mains input ${f.inputW/1000} kW. A ${f.mass} kg load is raised vertically by ${f.rise.toFixed(1)} m in ${f.time.toFixed(1)} s.`;
  }
}

/** Projection uses one scale for horizontal run and vertical rise; every drawn edge is a tread or riser. */
export function stairsGeometry(rise: number, run: number) {
  const scale=Math.min(80/rise,156/run),left=63,base=122;
  const right=left+run*scale,top=base-rise*scale,points=[{x:left,y:base}];
  for(let i=1;i<=6;i++){
    const y=base-(base-top)*i/6;
    points.push({x:points.at(-1)!.x,y},{x:i===6?right:left+(right-left)*i/6,y});
  }
  return {left,base,right,top,points};
}
/** Both vertical measurements share y=base and an identical metres-to-pixels conversion. */
export function coasterGeometry(start: number, crest: number) {
  const base=126,scale=85/Math.max(start,crest);
  return {base,startY:base-start*scale,crestY:base-crest*scale};
}
/** Each car is a separate trial, not a drawing of its stopping distance. */
export const brakeGeometry=[{x:74,speed:30,force:-29},{x:225,speed:60,force:-29}] as const;
