import { create } from 'zustand';
import { activeRun, browserHistory, browserRun, type BrowserRun } from './browser';
export interface GridStatus {grid:{ready:boolean;status:string;nodes?:number;browsers?:string[];edgeAvailable?:boolean};modelBusy:boolean;approvedUrls:string[];videoAvailable:boolean}
export async function gridStatus():Promise<GridStatus>{
 const response=await fetch('/api/test/status',{cache:'no-store',signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error(`Grid backend unavailable (${response.status}). Serve this UI from the Python test backend; the static template host has no browser API.`);
 const value=await response.json();
 if(value.mode!=='test'||typeof value.grid?.ready!=='boolean'||!Array.isArray(value.approvedUrls)||!value.approvedUrls.every((u:unknown)=>typeof u==='string'))throw Error('Invalid Grid backend response');
 return value;
}
let selectionGeneration=0;
export function beginRecordingSelection(){const generation=++selectionGeneration;return ()=>generation===selectionGeneration;}
interface GridState {view:'grid'|'demo';run?:BrowserRun;history:BrowserRun[];status?:GridStatus;error:string;setRun:(run:BrowserRun)=>void;refresh:()=>Promise<void>;open:(id:string,isMounted?:()=>boolean)=>Promise<boolean>}
export const useGrid=create<GridState>((set,get)=>({view:'grid',history:[],error:'',
 setRun:(run)=>{if(get().run?.id!==run.id)selectionGeneration++;set(s=>({view:'grid',run,history:[run,...s.history.filter(r=>r.id!==run.id)].slice(0,20)}));},
 refresh:async()=>{try{const [status,history]=await Promise.all([gridStatus(),browserHistory()]);set(s=>({status,history,error:'',run:s.run?history.find(r=>r.id===s.run!.id)??s.run:history.find(activeRun)}));}catch(e){set({status:undefined,error:String(e)});}},
 open:async(id,isMounted=()=>true)=>{const ownsSelection=beginRecordingSelection();try{const run=await browserRun(id);if(!ownsSelection()||!isMounted())return false;set({view:'grid',run,error:''});return true;}catch(e){if(ownsSelection()&&isMounted())set({error:String(e)});return false;}},
}));
