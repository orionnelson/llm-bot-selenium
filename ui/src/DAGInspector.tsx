import {useEffect,useRef,useState} from 'react';
import { buildDAG, exportDAGPython, layoutOnly, taskPython } from './dag';
import {currentReviewedDAGRevision,exportStandaloneDAG,draftKey} from './backend';
import {useGrid} from './grid-state';
function recordingPreviewActive(){const {run,view}=useGrid.getState();return view==='grid'&&!!run?.journey;}
import type { Workflow } from './sre';
function save(data:string,name:string,type:string){const u=URL.createObjectURL(new Blob([data],{type}));const a=document.createElement('a');a.href=u;a.download=name;a.click();URL.revokeObjectURL(u);}
export default function DAGInspector({workflow,selected}:{workflow:Workflow;selected?:string}){
 const [error,setError]=useState(''),[exporting,setExporting]=useState(false);
 const reviewed=currentReviewedDAGRevision(),identity=JSON.stringify([draftKey(workflow),selected,reviewed]);
 const current=useRef(identity),alive=useRef(true);current.current=identity;
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 async function standalone(){
  const owner=useGrid.getState().run?.id,key=current.current;
  const valid=()=>alive.current&&key===current.current&&owner===useGrid.getState().run?.id&&!recordingPreviewActive();
  setExporting(true);setError('');
  try{
   if(recordingPreviewActive())throw Error('Recording evidence is not a saved reviewed standalone workflow. Edit and review a complete canonical replay first.');
   const source=await exportStandaloneDAG(workflow,reviewed);
   if(valid())save(source,'workflow_dag.py','text/x-python');
  }catch(error){if(alive.current&&key===current.current&&owner===useGrid.getState().run?.id)setError(String(error));}
  finally{if(alive.current)setExporting(false);}
 }
 try{
  const definition=buildDAG(workflow),task=definition.tasks.find(t=>t.task_id===selected);
  return <div className="dag-inspector">
   <div className="python-heading"><b>{task?'Itemized Python task':'Functional Python DAG'}</b><span className="provenance">dataclasses + graphlib</span></div>
   <p>Functionality is declared as Python <code>DAG</code>, <code>Task</code>, <code>LoopSpec</code> and inert <code>PythonSource</code> items. Positions and pane sizes are not part of this definition.</p>
   {task&&<div className="control-preview"><b>{task.task_id} · {task.kind}</b><div>Scope: {task.scope??'root DAG'}</div><div>Depends on: {task.depends_on.join(', ')||'entry task'}</div>{task.loop&&<div>Body subgraph: {task.loop.body_ids.length} items · Repeat is loop control, not a cyclic dependency.</div>}</div>}
   <pre className="dag-code">{task?taskPython(task,''):exportDAGPython(workflow)}</pre>
   <div className="python-buttons"><button disabled={exporting} onClick={standalone}>Export Python DAG</button><button onClick={()=>save(JSON.stringify(layoutOnly(workflow),null,2),'workflow.layout.json','application/json')}>Export layout only</button><button onClick={()=>save(JSON.stringify({definition,layout:layoutOnly(workflow)},null,2),'workflow.dag-bundle.json','application/json')}>Export DAG bundle</button><button onClick={()=>save(exportDAGPython(workflow),'workflow_definition.py','text/x-python')}>Export canonical definition</button></div>
   {error&&<p role="alert">{error}</p>}
   <div className="dag-import-guidance" role="note">
    <p>Export Python DAG downloads standalone deterministic Selenium for this exact saved, reviewed synthetic workflow. It needs Python 3.10+, Selenium 4 and an explicitly configured Edge/Chrome Grid, not Studio or a model. Unresolved actions and unsupported control flow are rejected.</p>
    <code>python workflow_dag.py --check</code><br/><code>python workflow_dag.py --grid http://your-grid:4444 --browser edge</code>
    <p>Run only with consent for the artifact's approved synthetic URLs/actions. Named SRE_REPLAY_INPUT_* values are supplied through the runtime environment, never embedded. A changed element fails; review and export a new artifact to repair it.</p>
    <p>The canonical definition shown above remains inert and separate from replay. After hand-editing that definition, convert it safely:</p>
    <code>python -m triage.dag workflow_definition.py --format spec --output workflow.dag.json</code>
    <p>Use the visible <b>Import</b> button in the bottom toolbar to load DAG JSON or a bundle as a local draft. Review, then Save to commit.</p>
   </div>
  </div>;
 }catch(error){return <div className="dag-inspector"><b>Draft DAG needs complete control wiring</b><p role="alert">{String(error)}</p></div>;}
}
