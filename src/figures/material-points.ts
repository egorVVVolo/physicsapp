// The plotted wire is unchanged. Interactive labels move away from crowded points;
// a leader still identifies the original stress–strain coordinate.
export const sketchFrame = {x1:36, y1:24, y2:190};
export function sketchGeometry(withLegend: boolean) {
  const x2=withLegend ? 186 : 318;
  return {x2, X:(u:number)=>sketchFrame.x1+u*(x2-sketchFrame.x1), Y:(v:number)=>sketchFrame.y2-v*(sketchFrame.y2-sketchFrame.y1)};
}
export const DUCTILE = { P: { x: 0.2, y: 0.46 }, E: { x: 0.26, y: 0.52 }, Y: { x: 0.31, y: 0.56 }, D: { x: 0.36, y: 0.52 }, F: { x: 0.46, y: 0.53 }, U: { x: 0.78, y: 0.84 }, B: { x: 0.93, y: 0.68 } } as const;
export const materialPointIds = ['P','E','Y','U','B'] as const;
export type MaterialPoint = (typeof materialPointIds)[number];
export type Coordinates = {x:number;y:number};

const legendBadge: Record<MaterialPoint,[number,number]> = {P:[10,14],E:[-12,-11],Y:[2,-15],U:[0,-15],B:[13,3]};
const interactiveBadge: Record<MaterialPoint,[number,number]> = {P:[6,31],E:[-28,-17],Y:[15,-22],U:[0,-15],B:[3,17]};
const description: Record<MaterialPoint,string> = {
  P:'end of the initial straight section',
  E:'on the curved rise before the first peak',
  Y:'at the first peak, just before a short dip',
  U:'at a later peak, higher than the first',
  B:'at the end of the curve, below the later peak',
};

export function pointBadge(id: MaterialPoint, X:(u:number)=>number, Y:(v:number)=>number, interactive:boolean): Coordinates {
  const [dx,dy] = (interactive ? interactiveBadge : legendBadge)[id];
  return {x:X(DUCTILE[id].x)+dx,y:Y(DUCTILE[id].y)+dy};
}

export function materialPointTargets(X:(u:number)=>number,Y:(v:number)=>number) {
  // 52 viewBox units span > 44 CSS px at the supported 320px compact width.
  const side=52;
  return materialPointIds.map(id=>{
    const c=pointBadge(id,X,Y,true);
    return {id,x:c.x-side/2,y:c.y-side/2,w:side,h:side,label:`Point ${id}: ${description[id]}.`};
  });
}
