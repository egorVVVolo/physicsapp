import {claimWorkbenchStore} from '@/session/storage';
import {CLAIM_KEY,claimSession,stepClaim,type ClaimAction,type ClaimDraft,type ClaimSession} from './claimState';
import type {ClaimCaseId} from './claimModel';
import {useOptionalWorkbench} from './useOptionalWorkbench';
export function useClaimWorkbench(scope:ClaimCaseId|null){
  return useOptionalWorkbench<ClaimCaseId,ClaimDraft,ClaimAction,ClaimSession>(scope,CLAIM_KEY,claimWorkbenchStore,stepClaim,claimSession);
}
