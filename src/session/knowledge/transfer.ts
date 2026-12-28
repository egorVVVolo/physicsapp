import type { Skill } from './graph.ts';

// Each transfer problem changes representation or the unknown.
type Extension = readonly [Skill,string,string,number,string,string,string,string];
export const extension: readonly Extension[] = [
  ['speed','return','A runner goes 60 m out in 10 s and back in 20 s. Average speed?',4,'m/s','60 m · 10 s →','← 60 m · 20 s','The return counts too. Divide 120 m by 30 s.'],
  ['stop','clock','A lift moves at 2 m/s, waits, then continues at 2 m/s. It climbs 18 m in 15 s. Find the pause.',6,'s','18 m ↑ at 2 m/s','15 s total','Moving takes 18 ÷ 2 = 9 s. The remaining 6 s are the pause.'],
  ['direction','sign','Right is positive. A robot moves from +3 m to −5 m in 4 s. Average velocity?',-2,'m/s','Start   +3 m','Finish   −5 m','Displacement is −5 − 3 = −8 m. Divide by 4 s.'],
  ['slope','predict','A velocity graph starts at −5 m/s and has a constant slope of +3 m/s². Velocity after 3 s?',4,'m/s','Start   −5 m/s','Slope   +3 m/s²','Velocity increases by 3 × 3 = 9 m/s. Add this to −5 m/s.'],
  ['area','cancel','A robot moves at +4 m/s for 3 s, then at −2 m/s. How long must it reverse to return to the start?',6,'s','+4 m/s × 3 s','−2 m/s × ?','The first leg adds 12 m. At −2 m/s it takes 6 s to cancel it.'],
  ['distance','path','A cart ends 4 m east of its start after moving 6 m west and then east. Total distance?',16,'m','← 6 m west','End   +4 m','From −6 m to +4 m is 10 m. Add the first 6 m.'],
  ['momentum','findv','A 500 g puck has momentum −3 kg m/s. Find its velocity.',-6,'m/s','Mass   500 g','p   −3 kg m/s','Convert 500 g to 0.5 kg. Divide −3 by 0.5.'],
  ['change','bounce','A 2 kg ball hits a wall at +3 m/s and returns at −2 m/s. Change in momentum?',-10,'kg m/s','Before   +3 m/s →','← −2 m/s   After','Final momentum is −4 and initial momentum is +6. Subtract to get −10 kg m/s.'],
  ['total','balance','Two skaters have zero total momentum. One has +12 kg m/s. Find the velocity of the other, whose mass is 6 kg.',-2,'m/s','A   +12 kg m/s','B   6 kg','B needs −12 kg m/s to cancel A. Divide by 6 kg.'],
];
