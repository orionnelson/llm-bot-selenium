import { buildDAG, fromDAG, type DAGSpec, type LayoutSpec } from './dag';
import type { Workflow } from './sre';
export interface BackendDAG { definition:DAGSpec; revision:string; python:string; plan:{root:string[];bodies:Record<string,string[]>;execution:string} }
export async function loadDAG():Promise<BackendDAG> { return request(); }
let reviewedRevision:string|null=null;
// Called only when App explicitly accepts or successfully saves canonical data.
export function rememberDAGRevision(revision:string|null){reviewedRevision=revision;}
export function currentReviewedDAGRevision(){return reviewedRevision;}
// A displayed recording or unsaved draft must never download an unrelated saved DAG.
export async function exportStandaloneDAG(workflow:Workflow,reviewed:string|null):Promise<string> {
 if(!reviewed)throw Error('Load and review the saved canonical DAG before standalone export.');
 const saved=await loadDAG();
 if(saved.revision!==reviewed)throw Error('Saved DAG changed since review; explicitly reload and review before export.');
 if(JSON.stringify(buildDAG(workflow))!==JSON.stringify(buildDAG(fromDAG(saved.definition))))throw Error('Save and review this exact editable DAG before standalone export. Recording evidence alone is not a runnable workflow.');
 const response=await fetch('/api/dag/export',{headers:{'If-Match':reviewed},cache:'no-store',signal:AbortSignal.timeout(10000)});
 const value=await response.json();
 if(!response.ok)throw Error(typeof value.error==='string'?value.error:'Standalone export rejected');
 if(value.revision!==saved.revision||value.filename!=='workflow_dag.py'||typeof value.source!=='string'||!value.source.length||value.source.length>1000000)throw Error('Invalid standalone export response; no file downloaded');
 return value.source;
}
export async function commitDAG(workflow:Workflow,revision:string):Promise<BackendDAG> {
 return request({method:'PUT',headers:{'Content-Type':'application/json','If-Match':revision},body:JSON.stringify(buildDAG(workflow))});
}
async function request(init?:RequestInit):Promise<BackendDAG> {
 const response=await fetch('/api/dag',{...init,cache:'no-store',signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error(response.status===409?'Backend DAG changed. Load DAG before saving; local draft retained.':`DAG backend unavailable or rejected the definition (${response.status}); local draft retained.`);
 const value=await response.json();
 if(typeof value.revision!=='string'||typeof value.python!=='string'||!value.plan||value.plan.execution!=='not started')throw Error('Invalid DAG backend response');
 fromDAG(value.definition);return value;
}
export function projectDAG(value:BackendDAG,layout?:LayoutSpec):Workflow {return fromDAG(value.definition,layout);}

// React Flow measurements/selection are not author edits and must not block DAG loading.
export function draftKey(w:Workflow):string {return JSON.stringify([w.name,w.nodes.map(n=>({id:n.id,data:n.data,position:n.position})),w.edges.map(e=>({source:e.source,target:e.target,sourceHandle:e.sourceHandle??null,targetHandle:e.targetHandle??null})),w.snippets]);}
