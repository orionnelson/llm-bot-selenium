import {beforeEach,expect,it,vi} from 'vitest';
import {isValidElement} from 'react';
import ControlFlowEditor from './ControlFlowEditor';
import LoopNumberInput from './LoopNumberInput';
import {loopTemplate} from './control';
const h=vi.hoisted(()=>({cells:[],cursor:0}));
vi.mock('react',async original=>({...await original(),useState(initial){const i=h.cursor++;if(!(i in h.cells))h.cells[i]=initial;return [h.cells[i],v=>{h.cells[i]=v;}];},useRef(initial){const i=h.cursor++;return h.cells[i]??(h.cells[i]={current:initial});},useEffect(){}}));
function elements(value){if(Array.isArray(value))return value.flatMap(elements);if(!isValidElement(value))return [];return [value,...elements(value.props.children)];}
beforeEach(()=>{h.cells=[];h.cursor=0;});
it('keeps incomplete native number keystrokes outside workflow state and commits a complete negative integer on blur',()=>{
 const onCommit=vi.fn(()=>true),onInvalid=vi.fn(),tree=LoopNumberInput({label:'Loop step',value:1,onCommit,onInvalid});
 expect(tree.props.type).toBe('number');expect(tree.props.value).toBeUndefined();expect(tree.props.defaultValue).toBe(1);expect(tree.props.onChange).toBeUndefined();
 const input={value:'-1'};tree.props.onBlur({currentTarget:input});expect(onCommit).toHaveBeenCalledExactlyOnceWith(-1);expect(onInvalid).not.toHaveBeenCalled();
});
it.each(['','-','1e','1.5'])('rejects incomplete/noninteger %j without silently coercing it to zero',value=>{
 const onCommit=vi.fn(),onInvalid=vi.fn(),tree=LoopNumberInput({label:'Loop start',value:12,onCommit,onInvalid}),input={value};tree.props.onBlur({currentTarget:input});
 expect(onCommit).not.toHaveBeenCalled();expect(onInvalid).toHaveBeenCalled();expect(input.value).toBe('12');
});
it('Enter commits through blur, Escape cancels, and neither reaches global shortcuts',()=>{
 const onCommit=vi.fn(()=>true),onInvalid=vi.fn(),tree=LoopNumberInput({label:'Loop step',value:1,onCommit,onInvalid});
 const element={value:'-2',blur:vi.fn(()=>tree.props.onBlur({currentTarget:element}))};
 for(const key of ['Enter','Escape']){element.value='-2';const event={key,currentTarget:element,preventDefault:vi.fn(),stopPropagation:vi.fn()};tree.props.onKeyDown(event);expect(event.preventDefault).toHaveBeenCalledOnce();expect(event.stopPropagation).toHaveBeenCalledOnce();}
 expect(onCommit).toHaveBeenCalledExactlyOnceWith(-2);expect(element.value).toBe('1');
});
it('validates whole loop bounds even with hand-edited Python and preserves its source',()=>{
 const workflow=loopTemplate(),node=workflow.nodes.find(n=>n.data.action==='loop');node.data.config.python={source:'# reviewed custom source',origin:'user',review:'approved'};
 const update=vi.fn(),render=()=>{h.cursor=0;return ControlFlowEditor({workflow,node,update});};let tree=render();
 const number=label=>elements(tree).find(e=>e.type===LoopNumberInput&&e.props.label===label);
 expect(number('Loop step').props.onCommit(0)).toBe(false);expect(update).not.toHaveBeenCalled();tree=render();expect(JSON.stringify(tree)).toContain('nonzero step');
 expect(number('Loop iteration limit').props.onCommit(101)).toBe(false);expect(number('Loop start').props.onCommit(1000001)).toBe(false);expect(update).not.toHaveBeenCalled();
 expect(number('Loop step').props.onCommit(-2)).toBe(true);expect(update.mock.calls[0][0]).not.toHaveProperty('python');expect(update.mock.calls[0][0].loop.step).toBe(-2);
});
it.each(['ctrlKey','metaKey'])('commits and validates before allowing %s+S to reach application Save',modifier=>{
 const onCommit=vi.fn(()=>true),onInvalid=vi.fn(),tree=LoopNumberInput({label:'Loop stop',value:3,onCommit,onInvalid});
 const event={key:'s',[modifier]:true,currentTarget:{value:'12'},preventDefault:vi.fn(),stopPropagation:vi.fn()};tree.props.onKeyDown(event);expect(onCommit).toHaveBeenCalledExactlyOnceWith(12);expect(event.stopPropagation).not.toHaveBeenCalled();
 event.currentTarget.value='-';tree.props.onKeyDown(event);expect(event.preventDefault).toHaveBeenCalledOnce();expect(event.stopPropagation).toHaveBeenCalledOnce();expect(event.currentTarget.value).toBe('3');
});
