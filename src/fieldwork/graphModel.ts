// One set of piecewise-linear records drives the instruments, graphs and marking.
// All units are seconds, metres and metres per second. No marks or device storage.
import { position } from '../physics/kinematics.ts';
import { gradient } from '../physics/motion-lab.ts';

export const GRAPH_CASE_IDS = ['stage-light','rail-sensors'] as const;
export type GraphCaseId = typeof GRAPH_CASE_IDS[number];
export type Sensor = 'left' | 'right';
export type Point = Readonly<{t: number; y: number}>;
export type GraphPhase = 'build' | 'transfer';
export type GraphFeedback = Readonly<{correct:boolean; code:string; feedback:string}>;

export const GRAPH_CASES = {
  'stage-light': {
    title: 'The stage light',
    hook: 'Can the same cart finish on time twice but light the stage earlier on one run?',
    explore: 'A floor switch lights up 2 m from the start. Which run reaches it by 2 s?',
    build: 'Cover 12 m in 6 s. Start and finish at rest. Reach 3 m/s, hold it, then slow down. Make the two straight ramps last equally long.',
    transfer: 'On a new stage the cart speeds up evenly from rest to 4 m/s in 4 s. How far from the start should a switch sit to light up at 3 s?',
    hint: 'Distance is the area below the speed line. Count the two triangles and the flat section separately.',
  },
  'rail-sensors': {
    title: 'Two ends of the rail',
    hook: 'Can a falling line show a cart rolling east?',
    explore: 'A cart rolls east between two fixed sensors. Keep the clock still as you switch ends. Which reading falls?',
    build: 'A 16 m rail has a sensor at each end. The left sensor reads 2 m at 0 s and 10 m at 4 s. The cart rolls steadily east. Build the right sensor’s distance graph.',
    transfer: 'On a different rail, the left sensor reads 5 m at 1 s. The right sensor reads 4 m at 4 s. The cart rolls east at 2 m/s throughout. How far apart are the sensors?',
    hint: 'At the same instant, the two ranges span the rail. Match the clock before you add them.',
  },
} as const satisfies Record<GraphCaseId,Record<'title'|'hook'|'explore'|'build'|'transfer'|'hint',string>>;

const EPS = 1e-7;
const near = (a:number,b:number) => Math.abs(a-b) < EPS;
const stop = (code:string,feedback:string):GraphFeedback => ({correct:false,code,feedback});
const go = (feedback:string):GraphFeedback => ({correct:true,code:'correct',feedback});
const fmt = (n:number) => Number(n.toFixed(2)).toString();
const bound = (value:number,end:number) => Number.isFinite(value) ? Math.min(end,Math.max(0,value)) : 0;
const point = (t:number,y:number):Point => ({t,y});
const validTrace = (p:readonly Point[],duration:number) => p.length>=2
  && p.every((v,i)=> v != null && Number.isFinite(v.t) && Number.isFinite(v.y) && (!i||v.t>p[i-1].t))
  && near(p[0].t,0) && near(p[p.length-1].t,duration);

/** Integrate only the part before the cursor, interpolating the final interval. */
function reading(points:readonly Point[], at:number) {
  let distance=0, speed=points[0].y;
  for(let i=1;i<points.length;i++) {
    const a=points[i-1], b=points[i], dt=Math.min(at,b.t)-a.t;
    if(dt<=0) break;
    speed=a.y+dt*gradient(a.t,a.y,b.t,b.y);
    distance += (a.y+speed)*dt/2;
    if(at<=b.t) break;
  }
  return {speed,distance};
}

export const stageRun = (peakTime:2|4):Point[] => [point(0,0),point(peakTime,3),point(6,0)];
export function stageAt(peakTime:2|4,t:number) {
  const r=reading(stageRun(peakTime),bound(t,6));
  return {...r,lit:r.distance>=2};
}

/** Moving a knot is a construction, not selection from a list of graphs. */
export function stageDesign(riseEnd:number,brakeStart:number):Point[] {
  if(!Number.isFinite(riseEnd)||!Number.isFinite(brakeStart)||riseEnd<=0||brakeStart>=6||riseEnd>brakeStart) return [];
  return riseEnd===brakeStart ? [point(0,0),point(riseEnd,3),point(6,0)]
    : [point(0,0),point(riseEnd,3),point(brakeStart,3),point(6,0)];
}

/** Accept extra collinear samples. Grade observable physical constraints, not a preset index. */
export function checkStage(points:readonly Point[]):GraphFeedback {
  if(!validTrace(points,6)) return stop('time','Place the first ramp before braking. The run must go forward from 0 to 6 s.');
  const first=points[0], last=points[points.length-1];
  if(!near(first.y,0)||!near(last.y,0)) return stop('rest','The cart must be at rest at both ends of the run.');
  if(points.some(p=>p.y < -EPS||p.y > 3+EPS)||!points.some(p=>near(p.y,3)))
    return stop('speed','The cart moves forward and reaches 3 m/s without going faster.');
  const top=points.filter(p=>near(p.y,3)), up=top[0].t, down=top[top.length-1].t;
  const expected=(t:number)=>t<up?3*t/up:t>down?3*(6-t)/(6-down):3;
  if(points.some(p=>!near(p.y,expected(p.t))))
    return stop('shape','Use one straight ramp up, a level section at 3 m/s, and one straight ramp down.');
  if(!near(up,6-down))
    return stop('unequal-ramps', 'The rise takes '+fmt(up)+' s and the fall takes '+fmt(6-down)+' s. Give them equal time.');
  const area=reading(points,6).distance;
  if(!near(area,12)) {
    const longer=area<12;
    return stop(longer?'short':'long','This graph covers '+fmt(area)+' m. '+(longer?'Lengthen the flat top to travel farther.':'Shorten the flat top to travel less far.'));
  }
  return go('Each ramp covers 3 m and the flat top adds 6 m. The cart travels 12 m.');
}

export function railAt(t:number) {
  const left=position(bound(t,4),{s0:2,u:2,a:0});
  return {left,right:16-left};
}
export const railDesign = (start:number,end:number):Point[] => [point(0,start),point(4,end)];
export const railRun = (sensor:Sensor):Point[] => railDesign(railAt(0)[sensor],railAt(4)[sensor]);
export function checkRail(points:readonly Point[],sensor:Sensor='right'):GraphFeedback {
  if(!validTrace(points,4)) return stop('time','Build one trace from 0 to 4 s in increasing time order.');
  const first=points[0].y,last=points[points.length-1].y, right=sensor==='right';
  if(points.some(p=>p.y < -EPS||p.y > 16+EPS)) return stop('range','Sensor distance stays between zero and the rail length.');
  if(!near(first,railAt(0)[sensor])) {
    if(near(first,railAt(0)[right?'left':'right'])) return stop('other-end','That start reading belongs to the opposite sensor. How much rail is on this side of the cart?');
    return stop('start','At 0 s the cart splits the 16 m rail in two. Set the first reading from the '+sensor+' end.');
  }
  if(!near(last,railAt(4)[sensor])) {
    if((right && last>=first)||(!right && last<=first))
      return stop('direction',right?'The cart is getting closer to the right sensor. Its distance reading must fall.':'The cart is moving away from the left sensor. Its distance reading must rise.');
    return stop('finish','At 4 s, match the other sensor at the same instant. The two distances must still sum to 16 m.');
  }
  if(points.some(p=>!near(p.y,railAt(p.t)[sensor]))) return stop('slope','The cart moves steadily. Join the measured ranges with a straight line.');
  return go(right?'The right range drops 8 m in 4 s. Its slope is −2 m/s even though the cart moves east.':'The left range grows 8 m in 4 s. Its slope is +2 m/s as the cart moves east.');
}

export function checkStageMark(mark:number):GraphFeedback {
  if(!Number.isFinite(mark)||mark<0) return stop('range','Choose a distance from the start in metres.');
  const t=3, a=4/4, distance=position(t,{s0:0,u:0,a});
  if(near(mark,distance)) return go('At 3 s the cart is moving at 3 m/s. The area is ½ × 3 s × 3 m/s = 4.5 m.');
  if(near(mark,3)) return stop('height','3 is the speed reading at 3 s. The switch needs a distance, not a speed.');
  if(near(mark,8)) return stop('end-time','That uses all 4 s of the run. Stop the area measurement at 3 s.');
  if(near(mark,9)) return stop('rectangle','The cart did not travel at its final speed for the full 3 s. Look at the shape under the line.');
  return stop('switch','At 3 s, read the height of the speed line. What is the area of the triangle up to that time?');
}

export function checkRailLength(length:number):GraphFeedback {
  if(!Number.isFinite(length)||length<0) return stop('range','Choose a sensor separation in metres.');
  const motion=position(4-1,{s0:0,u:2,a:0}), span=5+motion+4;
  if(near(length,span)) return go('The cart rolls 6 m between readings. The rail is 5 m + 6 m + 4 m = 15 m.');
  if(near(length,9)) return stop('different-times','Those ranges were recorded at different times. Include the distance travelled between them.');
  if(near(length,16)) return stop('old-rail','That was the first rail. Use the two timed readings on this different rail.');
  if(near(length,motion)) return stop('motion-only','That is how far the cart rolls between readings. The rail also extends beyond both cart positions.');
  return stop('span','Sketch the two positions between the sensors. The cart rolls east for 4 s − 1 s.');
}

type Values = Readonly<Record<string,number>>;
export function graphDefaults(id:GraphCaseId):Record<string,number> {
  return id==='stage-light' ? {peak:2,cursor:0,riseEnd:1,brakeStart:5,mark:0} : {sensor:0,cursor:0,start:8,end:8,length:8};
}
const discrete=(n:number,lo:number,hi:number,step=1)=>Number.isInteger((n-lo)/step)&&n>=lo&&n<=hi;
export function validGraphValue(id:GraphCaseId,key:string,value:number):boolean {
  if(!Number.isFinite(value)) return false;
  if(id==='stage-light') {
    switch(key) {
      case 'peak': return value===2||value===4;
      case 'cursor': return discrete(value,0,6);
      case 'riseEnd': case 'brakeStart': return discrete(value,1,5);
      case 'mark': return discrete(value,0,10,0.5);
      default: return false;
    }
  }
  switch(key) {
    case 'sensor': return value===0||value===1;
    case 'cursor': return discrete(value,0,4);
    case 'start': case 'end': return discrete(value,0,16);
    case 'length': return discrete(value,0,24);
    default: return false;
  }
}

/** Used for UI feedback AND recomputing a saved verdict from the submitted values. */
export function graphFeedback(id:GraphCaseId,phase:GraphPhase,v:Values):GraphFeedback {
  const keys=id==='stage-light'?(phase==='build'?['riseEnd','brakeStart']:['mark']):(phase==='build'?['start','end']:['length']);
  if(!keys.every(k=>validGraphValue(id,k,v[k]))) return stop('incomplete','Set the highlighted measurements before checking.');
  if(phase==='transfer') return id==='stage-light'?checkStageMark(v.mark):checkRailLength(v.length);
  if(id==='rail-sensors') return checkRail(railDesign(v.start,v.end));
  return checkStage(stageDesign(v.riseEnd,v.brakeStart));
}
export const graphVerdict=(id:GraphCaseId,phase:GraphPhase,values:Values)=>graphFeedback(id,phase,values).correct;
