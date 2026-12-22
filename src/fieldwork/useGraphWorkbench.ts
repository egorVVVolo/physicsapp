import {graphWorkbenchStore} from '@/session/storage';
import {GRAPH_KEY,graphSession,stepGraph,type GraphAction,type GraphDraft,type GraphSession} from './graphState';
import type {GraphCaseId} from './graphModel';
import {useOptionalWorkbench} from './useOptionalWorkbench';
export function useGraphWorkbench(scope:GraphCaseId|null){
  return useOptionalWorkbench<GraphCaseId,GraphDraft,GraphAction,GraphSession>(scope,GRAPH_KEY,graphWorkbenchStore,stepGraph,graphSession);
}
