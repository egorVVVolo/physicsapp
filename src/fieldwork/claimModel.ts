// Two controlled experiments, each with a genuine second variable. Factor codes are
// settings, not answers. Readings are calculated from the same model for either order.
import { weight } from '../physics/dynamics.ts';
import { apparentWeight, RHO_WATER, upthrust } from '../physics/fluids.ts';
import { wireExtension } from '../physics/young.ts';

export const CLAIM_CASE_IDS = ['floating-force','stretch-test'] as const;
export type ClaimCaseId = typeof CLAIM_CASE_IDS[number];
export const TRIAL_IDS = ['A','B','C','D'] as const;
export type TrialId = typeof TRIAL_IDS[number];
export const CONCLUSIONS = ['supports','challenges','inconclusive'] as const;
export type Conclusion = typeof CONCLUSIONS[number];
export const validTrialId=(v:unknown):v is TrialId=>TRIAL_IDS.some(k=>k===v);
export const validConclusion=(v:unknown):v is Conclusion=>CONCLUSIONS.some(k=>k===v);
export const isClaimId=(v:unknown):v is ClaimCaseId=>CLAIM_CASE_IDS.some(k=>k===v);

export const CLAIM_CASES = {
  'floating-force': {
    title:'The underwater balance',
    hook:'Does a heavier capsule really get a bigger upward push?',
    claim:'Adding ballast increases upthrust.',
    setup:'A rigid, sealed capsule hangs from a force meter. Take a dry reading, then hold it fully underwater, clear of the tank. Ignore air upthrust. Use g = 10 N/kg.',
    controls:['Total mass','Outer volume'],
    quantity:'Upthrust', hint:'Compare dry minus wet for each run. Which setting must stay the same when you add ballast?',
    transfer:'A different sealed capsule reads 2.5 N in air and 1.3 N fully submerged. Water: 1 g/cm³. Use g = 10 N/kg. What is its volume?',
    transferHint:'The drop in tension is the weight of the displaced water. Find its mass, then its volume.',
    transferUnit:'cm³',transferMin:20,transferMax:180,transferStep:10,transferStart:80,
  },
  'stretch-test': {
    title:'A longer wire',
    hook:'What makes one wire stretch twice as far as another?',
    claim:'Doubling wire length doubles extension.',
    setup:'Hang the same 20 N load from wires of one alloy, all in their linear elastic range. Compare extension, not final length.',
    controls:['Wire length','Cross-section'],
    quantity:'Extension',hint:'Change the length. Which other setting must stay fixed for a fair comparison?',
    transfer:'A new 0.80 m wire extends 0.24 mm. Keep its alloy, cross-section and load. For 0.60 mm of extension in the linear range, how long should the wire be?',
    transferHint:'Find the extension factor. In the linear range, the original wire length scales by the same factor.',
    transferUnit:'m',transferMin:0.4,transferMax:3.2,transferStep:0.2,transferStart:0.8,
  },
} as const;

const G=10, E=100e9, LOAD=20;
const fmt=(n:number)=>String(Number(n.toFixed(5)));
export const trialFromFactors=(targetChanged:boolean,nuisanceChanged:boolean):TrialId=>
  TRIAL_IDS[Number(targetChanged)+2*Number(nuisanceChanged)];
export function trialFactors(id:ClaimCaseId,k:TrialId) {
  const high=k==='B'||k==='D', other=k==='C'||k==='D';
  return id==='floating-force'?{target:high?250:150,nuisance:other?80:100}
    :{target:high?2:1,nuisance:other?2:1};
}

export type TrialReading = Readonly<{label:string;value:string}>;
export type ClaimTrial = Readonly<{
  id:TrialId;label:string;group:string;setting:string;
  readings:readonly [TrialReading,TrialReading];summary:string;
}>;

/** Baseline/changed in the interface refer to settings, never to the scientific verdict. */
export function getTrial(id:ClaimCaseId,k:TrialId):ClaimTrial {
  const {target,nuisance}=trialFactors(id,k);
  if(id==='floating-force') {
    const group=target+' g',setting=nuisance+' cm³';
    const dry=weight(target*1e-3,G),wet=apparentWeight(dry,upthrust(RHO_WATER,nuisance*1e-6,G));
    return {id:k,label:group+' · '+setting,group,setting,readings:[
      {label:'Dry tension',value:fmt(dry)+' N'}, {label:'Wet tension',value:fmt(wet)+' N'}],
      summary:'Dry '+fmt(dry)+' N; wet '+fmt(wet)+' N.'};
  }
  const group=target+' m',setting=nuisance+' mm²', extension=wireExtension(LOAD,target,nuisance*1e-6,E)*1000;
  return {id:k,label:group+' · '+setting,group,setting,readings:[
    {label:'Load',value:LOAD+' N'}, {label:'Extension',value:fmt(extension)+' mm'}],
    summary:'Under '+LOAD+' N the wire extends '+fmt(extension)+' mm.'};
}

export type PairKind = 'repeat'|'no-target'|'confounded'|'controlled';
export function pairKind(id:ClaimCaseId,a:TrialId,b:TrialId):PairKind {
  const first=trialFactors(id,a), second=trialFactors(id,b);
  if(first.target===second.target) return first.nuisance===second.nuisance?'repeat':'no-target';
  return first.nuisance===second.nuisance?'controlled':'confounded';
}

type Feedback = Readonly<{correct:boolean;code:string;feedback:string}>;
export type ClaimFeedback=Feedback & {matched:boolean};
/** matched = informative experimental design; correct = correct *interpretation*.
 * A student can correctly identify weak evidence without having tested the claim. */
export function checkClaim(id:ClaimCaseId,a:TrialId,b:TrialId,choice:Conclusion):ClaimFeedback {
  const kind=pairKind(id,a,b), fluid=id==='floating-force', pick=trialFactors(id,a);
  const target=fluid?'mass':'length', other=fluid?'volume':'cross-section';
  if(kind!=='controlled') {
    const causes={
      repeat:'Both runs use identical settings. They do not test what changing '+target+' does.',
      'no-target':'The '+target+' stayed fixed. Changing only '+other+' does not test this claim.',
      confounded:'Both '+target+' and '+other+' changed. These runs cannot separate their effects.',
    };
    return {correct:choice==='inconclusive',code:kind,feedback:causes[kind],matched:false};
  }
  if(fluid) {
    const lift=upthrust(RHO_WATER,pick.nuisance*1e-6,G);
    if(choice==='challenges') return {correct:true,code:'counterexample',matched:true,
      feedback:'The heavier capsule still loses '+fmt(lift)+' N of tension underwater. For this shell the upthrust did not increase.'};
    return {correct:false,code:'compare-lift',matched:true,
      feedback:choice==='supports'?'The wet tension rises, but so does the dry tension. Compare dry minus wet for each capsule.'
        :'The shell volume was fixed. Compare the drop in tension before deciding what the extra mass changed.'};
  }
  const low=wireExtension(LOAD,1,pick.nuisance*1e-6,E)*1000,high=2*low;
  if(choice==='supports') return {correct:true,code:'consistent',matched:true,
    feedback:'At fixed area and load, 1 m gives '+fmt(low)+' mm; 2 m gives '+fmt(high)+' mm. This pair supports the claim.'};
  return {correct:false,code:'compare-extension',matched:true,
    feedback:choice==='challenges'?'Read the extension of the shorter wire, then the longer one. How does their ratio compare with the length ratio?'
      :'These wires have the same alloy, cross-section and load. Their lengths differ, so compare the extensions.'};
}

export function validTransferValue(id:ClaimCaseId,n:number):boolean {
  const c=CLAIM_CASES[id], tick=(n-c.transferMin)/c.transferStep;
  return Number.isFinite(n) && n>=c.transferMin-1e-8 && n<=c.transferMax+1e-8 && Math.abs(tick-Math.round(tick))<1e-8;
}
export function checkClaimTransfer(id:ClaimCaseId,n:number):Feedback {
  if(!validTransferValue(id,n)) return {correct:false,code:'range',feedback:'Choose a measurement on this instrument’s scale.'};
  if(id==='floating-force') {
    const delta=2.5-1.3, expected=delta/(RHO_WATER*G)*1e6;
    if(Math.abs(n-expected)<1e-7) return {correct:true,code:'correct',feedback:'The 1.2 N drop means 120 g of water was displaced. At 1 g/cm³ that takes up 120 cm³.'};
    return {correct:false,code:'displaced-water',feedback:n===130?'1.3 N is the wet tension, not the upthrust. Subtract the two readings first.'
      :'Use the drop in tension, not either scale reading alone. Convert the displaced water’s weight to mass.'};
  }
  const expected=0.8*(0.6/0.24);
  if(Math.abs(n-expected)<1e-7) return {correct:true,code:'correct',feedback:'The required extension is 2.5 times as large, so the wire must be 2.5 × 0.80 m = 2.0 m long.'};
  return {correct:false,code:'length-ratio',feedback:Math.abs(n-0.8)<1e-7?'The original wire extends only 0.24 mm. What factor takes 0.24 mm to 0.60 mm?'
    :'The load and cross-section have not changed. Scale the original length by the required extension ratio.'};
}
