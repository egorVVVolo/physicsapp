import type { EnergyTaskFig } from '../content/types.ts';

export function describeEnergyTask(f: EnergyTaskFig): string {
  switch(f.scene) {
    case 'orbit': return 'Quarter of a circular orbit. At each position, the force of gravity points to the centre and the velocity follows the tangent.';
    case 'mower': return `The push of ${f.force} N is directed down along the mower handle, ${f.angle} degrees below horizontal. The mower travels ${f.distance} m to the right.`;
    case 'return-tug': return `A load travels ${f.distance} m right. The pull is ${f.force} N at ${f.angle} degrees above horizontal. Drag is ${f.drag} N to the left.`;
    case 'parking': return `A car drives along a sloping route of ${f.route} m. The second parking bay is ${f.rise.toFixed(1)} m higher. Diagram not to scale.`;
    case 'vehicles': return `Car mass m and speed v. Van mass ${f.massRatio} times m and speed ${f.speedRatio === 1 ? 'v' : 'half of v'}.`;
    case 'bowl': return `The ball crosses the sensor at ${f.speed} metres per second. Its mass is ${f.mass} kilograms.`;
    case 'serve': return `At release the ball has mass ${f.mass} kilograms and kinetic energy ${f.kinetic} joules. It rises vertically to a turning point.`;
    case 'motor-boost': return `A ${f.mass} kg cart starts at ${f.speed} metres per second. A motor adds ${f.work} joules. The second speed is unknown.`;
    case 'skater': return `The skater enters the ramp at ${f.speed.toFixed(1)} metres per second and stops momentarily at the top. The rise is unknown.`;
    case 'ramps': return 'Two stationary blocks at the same height above the ground. A has a short steep ramp; B has a longer, shallower ramp.';
    case 'coasting': return `Combined mass ${f.mass} kg. Along ${f.path} m of road with a ${f.drop} m drop, speed increases from ${f.start.toFixed(1)} to ${f.end} metres per second. Diagram not to scale.`;
    case 'buffer-strip': return `A ${f.mass} kg parcel starts at ${f.speed} metres per second and drops ${f.rise} m on a smooth ramp. A level strip of length ${f.distance} m then exerts a force of ${f.drag} N against the motion.`;
    case 'engine': return `Engine power input ${f.input / 1000} kW. Power delivered to the wheels ${f.output / 1000} kW. Steady speed ${f.speed} metres per second.`;
    case 'lift': return 'A cable raises a load of mass m vertically at steady speed v. Height gained after time t is h.';
    case 'pump-audit': return `The pump draws ${f.input} J; ${f.heating} J heats the pump and surroundings and ${f.sound} J escapes as sound. Its useful output is unmarked.`;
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
