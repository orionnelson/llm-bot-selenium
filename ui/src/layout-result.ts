import {draftKey} from './backend';
import type {Workflow} from './sre';

// Layout is presentation only. Never restore the older graph captured before
// the asynchronous ELK import/computation over an intervening author edit.
export function applyLayoutResult(before:Workflow,current:Workflow,positions:{id:string;x?:number;y?:number}[]):Workflow{
 if(draftKey(before)!==draftKey(current))throw Error('Draft changed during automatic layout. Your edits were kept; retry layout on the current draft.');
 const byId=new Map(positions.map(position=>[position.id,position]));
 if(byId.size!==positions.length||positions.length!==current.nodes.length)throw Error('Automatic layout returned an incomplete node set; draft unchanged.');
 return {...current,nodes:current.nodes.map(node=>{
  const position=byId.get(node.id);
  if(!position||!Number.isFinite(position.x)||!Number.isFinite(position.y))throw Error('Automatic layout returned an invalid node position; draft unchanged.');
  return {...node,position:{x:position.x!,y:position.y!}};
 })};
}
