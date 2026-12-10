import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {isValidElement} from 'react';
import App from './App';
import {useStudio} from './store';
import {useGrid} from './grid-state';
import {template} from './sre';
const h=vi.hoisted(()=>({cells:[],effects:[],queue:[],cursor:0,dirty:false,complete:null,flow:{fitView:vi.fn(),fitBounds:vi.fn(),getNodesBounds:vi.fn(()=>({x:0,y:0,width:800,height:600})),zoomIn:vi.fn(),zoomOut:vi.fn()}}));
vi.mock('react',async original=>({...await original(),
 useState(initial){const i=h.cursor++;if(!(i in h.cells))h.cells[i]=typeof initial==='function'?initial():initial;return [h.cells[i],value=>{const next=typeof value==='function'?value(h.cells[i]):value;if(!Object.is(next,h.cells[i])){h.cells[i]=next;h.dirty=true;}}];},
 useRef(initial){const i=h.cursor++;return h.cells[i]??(h.cells[i]={current:initial});},
 useCallback(fn,deps){const i=h.cursor++,old=h.cells[i];if(!old||deps.some((v,j)=>!Object.is(v,old.deps[j])))h.cells[i]={fn,deps};return h.cells[i].fn;},
 useImperativeHandle(){},
 useEffect(effect,deps){const i=h.cursor++,old=h.effects[i];if(!old||!deps||deps.some((v,j)=>!Object.is(v,old.deps[j])))h.queue.push(()=>{old?.cleanup?.();h.effects[i]={deps,cleanup:effect()};});},
}));
vi.mock('@xyflow/react',async original=>({...await original(),ReactFlow:'flow-harness',useReactFlow:()=>h.flow,useNodesInitialized:()=>true}));
vi.mock('./store',async original=>{const m=await original();return {...m,useStudio:Object.assign(selector=>selector?selector(m.useStudio.getState()):m.useStudio.getState(),m.useStudio)};});
vi.mock('./grid-state',async original=>{const m=await original();return {...m,useGrid:Object.assign(selector=>selector?selector(m.useGrid.getState()):m.useGrid.getState(),m.useGrid)};});
vi.mock('./journey-state',async original=>{const m=await original();return {...m,useJourneyDraft:Object.assign(selector=>selector?selector(m.useJourneyDraft.getState()):m.useJourneyDraft.getState(),m.useJourneyDraft)};});
vi.mock('elkjs/lib/elk.bundled.js',()=>({default:class{layout(graph){return new Promise(resolve=>{h.complete=()=>resolve({...graph,children:graph.children.map((node,index)=>({...node,x:index*250,y:100}))});});}}}));
function elements(value){if(Array.isArray(value))return value.flatMap(elements);if(!isValidElement(value))return [];return [value,...elements(value.props.children)];}
function render(){let tree,count=0;do{h.dirty=false;h.cursor=0;tree=App();h.queue.splice(0).forEach(effect=>effect());if(++count>20)throw Error('Unstable hooks');}while(h.dirty);return tree;}
beforeEach(()=>{
 useStudio.setState({workflow:template(),selected:'check-lambda',past:[],future:[],run:undefined,playing:false,mode:'Demo'});useGrid.setState({run:undefined,view:'grid',history:[]});
 vi.stubGlobal('window',{innerWidth:1400,innerHeight:900,addEventListener(){},removeEventListener(){}});vi.stubGlobal('localStorage',{getItem:()=>null,setItem:vi.fn()});vi.stubGlobal('requestAnimationFrame',vi.fn(()=>1));vi.stubGlobal('cancelAnimationFrame',vi.fn());vi.stubGlobal('fetch',vi.fn(async()=>{throw Error('offline fixture');}));
});
afterEach(()=>{h.effects.forEach(effect=>effect?.cleanup?.());Object.assign(h,{cells:[],effects:[],queue:[],cursor:0,dirty:false,complete:null});vi.unstubAllGlobals();});
it('actual Automatic layout handler preserves source/history when a user edits during ELK computation',async()=>{
 const tree=render(),action=elements(tree).find(e=>e.props.title==='Automatic layout').props.onClick;
 const pending=action();await vi.waitFor(()=>expect(h.complete).toBeTypeOf('function'));
 useStudio.getState().change({...useStudio.getState().workflow,name:'New edit while layout runs'});const edited=useStudio.getState(),bytes=JSON.stringify(edited.workflow);requestAnimationFrame.mockClear();
 h.complete();await pending;expect(JSON.stringify(useStudio.getState().workflow)).toBe(bytes);expect(useStudio.getState().past).toBe(edited.past);expect(useStudio.getState().future).toBe(edited.future);expect(useStudio.getState().notice).toContain('Your edits were kept');expect(requestAnimationFrame).not.toHaveBeenCalled();
});
it('actual Automatic layout handler preserves Redo after edit then Undo returns to identical source',async()=>{
 const tree=render(),action=elements(tree).find(e=>e.props.title==='Automatic layout').props.onClick,original=JSON.stringify(useStudio.getState().workflow);
 const pending=action();await vi.waitFor(()=>expect(h.complete).toBeTypeOf('function'));
 useStudio.getState().change({...useStudio.getState().workflow,name:'Recoverable edit'});useStudio.getState().undo();const restored=useStudio.getState();expect(JSON.stringify(restored.workflow)).toBe(original);expect(restored.future).toHaveLength(1);
 h.complete();await pending;expect(useStudio.getState().past).toBe(restored.past);expect(useStudio.getState().future).toBe(restored.future);expect(useStudio.getState().notice).toContain('Your edits were kept');
 useStudio.getState().redo();expect(useStudio.getState().workflow.name).toBe('Recoverable edit');
});
