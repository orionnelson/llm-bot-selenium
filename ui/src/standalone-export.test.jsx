import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {isValidElement} from 'react';
import {exportStandaloneDAG,rememberDAGRevision} from './backend';
import {useGrid} from './grid-state';
import {buildDAG,fromDAG} from './dag';
import {template} from './sre';
import DAGInspector from './DAGInspector';
const h=vi.hoisted(()=>({cells:[],cursor:0}));
vi.mock('react',async original=>({...await original(),useState(initial){const i=h.cursor++;if(!(i in h.cells))h.cells[i]=initial;return [h.cells[i],value=>{h.cells[i]=value;}];},useRef(initial){const i=h.cursor++;return h.cells[i]??(h.cells[i]={current:initial});},useEffect(){}}));
let workflow,saved,download,blob;
function render(){h.cursor=0;return DAGInspector({workflow});}
function elements(value){if(Array.isArray(value))return value.flatMap(elements);if(!isValidElement(value))return [];return [value,...elements(value.props.children)];}
function text(value){return Array.isArray(value)?value.map(text).join(''):isValidElement(value)?text(value.props.children):value??'';}
function button(tree,label){return elements(tree).find(e=>e.type==='button'&&text(e.props.children)===label);}
beforeEach(()=>{
 h.cells=[];h.cursor=0;workflow=template();saved={definition:buildDAG(workflow),revision:'a'.repeat(64),python:'# canonical',plan:{execution:'not started'}};workflow=fromDAG(saved.definition);
 rememberDAGRevision(saved.revision);useGrid.setState({view:'grid',run:undefined});
 download={click:vi.fn()};blob=null;
 vi.stubGlobal('document',{createElement:vi.fn(()=>download)});
 vi.spyOn(URL,'createObjectURL').mockImplementation(value=>{blob=value;return 'blob:synthetic';});vi.spyOn(URL,'revokeObjectURL').mockImplementation(()=>{});
 vi.stubGlobal('fetch',vi.fn(async path=>({ok:true,json:async()=>path==='/api/dag'?saved:{revision:saved.revision,filename:'workflow_dag.py',source:'# standalone Selenium\n'}})));
});
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals();});
it('normal Export Python DAG downloads the validated standalone response and sends exact saved revision',async()=>{
 const before=JSON.stringify(workflow);await button(render(),'Export Python DAG').props.onClick();
 expect(fetch.mock.calls.map(([path])=>path)).toEqual(['/api/dag','/api/dag/export']);expect(fetch.mock.calls[1][1].headers['If-Match']).toBe(saved.revision);
 expect(download.download).toBe('workflow_dag.py');expect(download.click).toHaveBeenCalledOnce();expect(await blob.text()).toBe('# standalone Selenium\n');expect(JSON.stringify(workflow)).toBe(before);
});
it('refuses unrelated recording/unsaved source before requesting a saved artifact',async()=>{
 workflow.name='Unsaved or unrelated recording';await expect(exportStandaloneDAG(workflow,saved.revision)).rejects.toThrow('Save and review this exact');expect(fetch).toHaveBeenCalledOnce();expect(download.click).not.toHaveBeenCalled();
});
it('shows backend rejection in the actual inspector and never downloads an inert fallback',async()=>{
 fetch.mockImplementation(async path=>({ok:path==='/api/dag',json:async()=>path==='/api/dag'?saved:{error:'Standalone export rejected: missing locator'}}));
 await button(render(),'Export Python DAG').props.onClick();const tree=render();expect(text(elements(tree).find(e=>e.props.role==='alert'))).toContain('missing locator');expect(download.click).not.toHaveBeenCalled();expect(button(tree,'Export Python DAG').props.disabled).toBe(false);
 expect(button(tree,'Export canonical definition')).toBeDefined();expect(button(tree,'Export layout only')).toBeDefined();expect(button(tree,'Export DAG bundle')).toBeDefined();
});
it.each([{revision:'stale',filename:'workflow_dag.py',source:'x'},{revision:'a'.repeat(64),filename:'wrong.py',source:'x'},{revision:'a'.repeat(64),filename:'workflow_dag.py',source:''}])('rejects malformed or stale artifact metadata %j',async artifact=>{
 fetch.mockImplementation(async path=>({ok:true,json:async()=>path==='/api/dag'?saved:artifact}));await expect(exportStandaloneDAG(workflow,saved.revision)).rejects.toThrow('Invalid standalone export');expect(download.click).not.toHaveBeenCalled();
});
it('requires the already-reviewed revision even if refreshed canonical content is equivalent',async()=>{
 const reviewed=saved.revision;saved={...saved,revision:'b'.repeat(64)};
 await expect(exportStandaloneDAG(workflow,reviewed)).rejects.toThrow('changed since review');expect(fetch).toHaveBeenCalledOnce();
 await expect(exportStandaloneDAG(workflow,null)).rejects.toThrow('Load and review');expect(fetch).toHaveBeenCalledOnce();
});
it.each(['workflow','recording'])('suppresses a delayed export completion after changing the displayed %s',async change=>{
 let deliver;fetch.mockImplementation(async path=>path==='/api/dag'?{ok:true,json:async()=>saved}:new Promise(resolve=>{deliver=()=>resolve({ok:true,json:async()=>({revision:saved.revision,filename:'workflow_dag.py',source:'# standalone'})});}));
 const pending=button(render(),'Export Python DAG').props.onClick();await vi.waitFor(()=>expect(deliver).toBeTypeOf('function'));
 if(change==='workflow'){workflow={...workflow,name:'New draft'};render();}else useGrid.setState({run:{id:'different-recording'}});
 deliver();await pending;expect(download.click).not.toHaveBeenCalled();
});
it('retains explicitly separate canonical definition export without a backend or executor call',async()=>{
 button(render(),'Export canonical definition').props.onClick();expect(fetch).not.toHaveBeenCalled();expect(download.download).toBe('workflow_definition.py');expect(await blob.text()).toContain('from triage.dag import');
});
