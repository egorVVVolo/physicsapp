import { CLAIM_CASES, isClaimId, checkClaim, checkClaimTransfer, validConclusion, validTransferValue, validTrialId, type ClaimCaseId, type Conclusion, type TrialId } from './claimModel.ts';
import { createOptionalBookStore, type OptionalDriver, type OptionalLock } from './optionalBookStore.ts';
export const CLAIM_KEY='fieldwork/claim-lab/v1';
export {isClaimId};
type Phase='setup'|'evidence'|'judge'|'claim-result'|'transfer'|'transfer-result';
type Verdict='correct'|'incorrect';
type ClaimTry={one:TrialId;two:TrialId;conclusion:Conclusion;helped:boolean};
type TransferTry={value:number;helped:boolean};
type Runs=[TrialId|null,TrialId|null];
export type ClaimDraft={
  id:ClaimCaseId;phase:Phase;slot:0|1;trial:TrialId;runs:Runs;choice:Conclusion|null;
  answer:number;edited:boolean;claimHelped:boolean;transferHelped:boolean;firstClaim:ClaimTry|null;firstControlled:ClaimTry|null;firstTransfer:TransferTry|null;
};
export type ClaimBook=Partial<Record<ClaimCaseId,ClaimDraft>>;
export type ClaimSession=ClaimDraft&{checked:Verdict|null;first:Verdict|null;matched:boolean;helped:boolean;firstHelped:boolean};
export type ClaimAction={type:'set'|'select';trial:TrialId}|{type:'slot';slot:0|1}|{type:'pick';choice:Conclusion}|{type:'answer';value:number}|
 {type:'run'|'compare'|'judge'|'check'|'retry'|'hint'|'replay'|'setup'|'transfer'};
type Action=ClaimAction|{type:'choose'};
const obj=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const verdict=(yes:boolean):Verdict=>yes?'correct':'incorrect';
function blank(id:ClaimCaseId):ClaimDraft{
  return {id,phase:'setup',slot:0,trial:'A',runs:[null,null],choice:null,answer:CLAIM_CASES[id].transferStart,edited:false,claimHelped:false,transferHelped:false,firstClaim:null,firstControlled:null,firstTransfer:null};
}
function validResponse(x:unknown):x is ClaimTry{
  return obj(x)&&validTrialId(x.one)&&validTrialId(x.two)&&validConclusion(x.conclusion)&&typeof x.helped==='boolean';
}
const isTransfer=(phase:Phase)=>phase==='transfer'||phase==='transfer-result';
function valid(id:ClaimCaseId,x:unknown):x is ClaimDraft{
  if(!obj(x)||x.id!==id||!['setup','evidence','judge','claim-result','transfer','transfer-result'].some(p=>p===x.phase)||
    (x.slot!==0&&x.slot!==1)||!validTrialId(x.trial)||!Array.isArray(x.runs)||x.runs.length!==2||
    !x.runs.every(k=>k===null||validTrialId(k))||(x.choice!==null&&!validConclusion(x.choice))||
    (x.firstClaim!==null&&!validResponse(x.firstClaim))||(x.firstControlled!==null&&!validResponse(x.firstControlled))||
    typeof x.claimHelped!=='boolean'||typeof x.transferHelped!=='boolean'||typeof x.edited!=='boolean'||typeof x.answer!=='number'||!validTransferValue(id,x.answer))return false;
  const [one,two]=x.runs;
  if((two!==null||x.slot===1)&&!validTrialId(one))return false;
  if(x.phase!=='setup'&&(!validTrialId(one)||!validTrialId(two)))return false;
  if((x.phase==='setup'||x.phase==='evidence')&&x.choice!==null)return false;
  if(x.firstControlled&&(!x.firstClaim||!checkClaim(id,x.firstControlled.one,x.firstControlled.two,x.firstControlled.conclusion).matched))return false;
  if((x.firstClaim?.helped||x.firstControlled?.helped)&&!x.claimHelped)return false;
  // The first decision itself may already have been made on controlled evidence.
  // Such a record cannot truthfully lack or replace its first controlled receipt.
  const first=x.firstClaim, controlled=x.firstControlled;
  if(first&&checkClaim(id,first.one,first.two,first.conclusion).matched&&
     (!controlled||first.one!==controlled.one||first.two!==controlled.two||first.conclusion!==controlled.conclusion||first.helped!==controlled.helped))return false;
  if(x.phase==='claim-result'&&validConclusion(x.choice)&&checkClaim(id,one,two,x.choice).matched&&!controlled)return false;
  if(x.firstTransfer!==null&&(!obj(x.firstTransfer)||!x.firstControlled||typeof x.firstTransfer.value!=='number'||!validTransferValue(id,x.firstTransfer.value)||
    typeof x.firstTransfer.helped!=='boolean'||(x.firstTransfer.helped&&!x.transferHelped)))return false;
  if((x.phase==='claim-result'||isTransfer(x.phase as Phase))&&(!x.firstClaim||!validConclusion(x.choice)))return false;
  if(isTransfer(x.phase as Phase)&&(!x.firstControlled||!validConclusion(x.choice)||!checkClaim(id,one,two,x.choice).correct||!checkClaim(id,one,two,x.choice).matched))return false;
  if(x.phase==='transfer-result'&&(!x.edited||x.firstTransfer===null))return false;
  return true;
}
export function parseClaimBook(raw:string|null):ClaimBook{
  if(raw===null)return {};
  const data:unknown=JSON.parse(raw);
  if(!obj(data)||data.v!==1||!obj(data.book))throw Error('Unreadable claim investigations');
  const book:ClaimBook={};
  for(const [id,draft] of Object.entries(data.book)){
    if(!isClaimId(id)||!valid(id,draft))throw Error('Invalid claim investigation');
    book[id]=draft;
  }
  return book;
}
export function claimSession(s:ClaimDraft):ClaimSession{
  const [one,two]=s.runs,f=s.firstClaim,t=s.firstTransfer,transfer=isTransfer(s.phase);
  const assessment=one&&two&&s.choice?checkClaim(s.id,one,two,s.choice):null;
  return {...s,matched:!!assessment?.matched&&assessment.correct,
    checked:s.phase==='claim-result'&&assessment?verdict(assessment.correct):s.phase==='transfer-result'?verdict(checkClaimTransfer(s.id,s.answer).correct):null,
    first:transfer?t?verdict(checkClaimTransfer(s.id,t.value).correct):null:f?verdict(checkClaim(s.id,f.one,f.two,f.conclusion).correct):null,
    helped:transfer?s.transferHelped:s.claimHelped,firstHelped:transfer?t?.helped??false:f?.helped??false};
}
export function stepClaim(book:ClaimBook,id:ClaimCaseId,a:Action):ClaimBook{
  if(!isClaimId(id))return book;
  if(a.type==='choose')return book[id]?book:{...book,[id]:blank(id)};
  const s=book[id];if(!s)return book;
  const put=(p:Partial<ClaimDraft>)=>({...book,[id]:{...s,...p}});
  const [one,two]=s.runs;
  switch(a.type){
    case 'slot':
      if(s.phase!=='setup'||(a.slot!==0&&a.slot!==1)||s.slot===a.slot||(!one&&a.slot===1))return book;
      return put({slot:a.slot,trial:s.runs[a.slot]??s.trial});
    case 'select':case 'set':
      return s.phase==='setup'&&validTrialId(a.trial)&&s.trial!==a.trial?put({trial:a.trial}):book;
    case 'run':{
      if(s.phase!=='setup')return book;
      const runs:Runs=[one,two];runs[s.slot]=s.trial;
      const ready=!!runs[0]&&!!runs[1];
      return put({runs,slot:ready?s.slot:1,phase:ready?'evidence':'setup',choice:null});
    }
    case 'judge':return s.phase==='evidence'?put({phase:'judge'}):book;
    case 'compare':return s.phase==='judge'||(s.phase==='setup'&&one&&two&&s.runs[s.slot]===s.trial)?put({phase:'evidence',choice:null}):book;
    case 'setup':return s.phase==='evidence'||s.phase==='judge'||s.phase==='claim-result'?put({phase:'setup',choice:null}):book;
    case 'pick':return s.phase==='judge'&&validConclusion(a.choice)&&s.choice!==a.choice?put({choice:a.choice}):book;
    case 'answer':return s.phase==='transfer'&&validTransferValue(id,a.value)&&s.answer!==a.value?put({answer:a.value,edited:true}):book;
    case 'hint':return (s.phase==='evidence'||s.phase==='judge')&&!s.claimHelped?put({claimHelped:true}):
      s.phase==='transfer'&&!s.transferHelped?put({transferHelped:true}):book;
    case 'check':{
      if(s.phase==='judge'&&one&&two&&s.choice){
        const shot={one,two,conclusion:s.choice,helped:s.claimHelped};
        const matched=checkClaim(id,one,two,s.choice).matched;
        return put({phase:'claim-result',firstClaim:s.firstClaim??shot,firstControlled:s.firstControlled??(matched?shot:null)});
      }
      return s.phase==='transfer'&&s.edited?put({phase:'transfer-result',firstTransfer:s.firstTransfer??{value:s.answer,helped:s.transferHelped}}):book;
    }
    case 'transfer':return s.phase==='claim-result'&&claimSession(s).matched?put({phase:'transfer'}):book;
    case 'retry':return s.phase==='claim-result'?put({phase:'judge',choice:null}):s.phase==='transfer-result'?put({phase:'transfer',edited:false}):book;
    case 'replay':return s.phase==='transfer-result'?put({...blank(id),claimHelped:s.claimHelped,transferHelped:s.transferHelped,
      firstClaim:s.firstClaim,firstControlled:s.firstControlled,firstTransfer:s.firstTransfer}):book;
  }
}
export function createClaimStore(io:OptionalDriver,lock:OptionalLock,limit=1200){
  return createOptionalBookStore<ClaimCaseId,ClaimDraft,Action>(io,lock,CLAIM_KEY,parseClaimBook,stepClaim,limit);
}
