import {beforeEach,expect,it,vi} from 'vitest';
import {isValidElement} from 'react';
import GridSessionView from './GridSessionView';
const h=vi.hoisted(()=>({cells:[],cursor:0}));
vi.mock('react',async original=>({...await original(),useState(initial){const i=h.cursor++;if(!(i in h.cells))h.cells[i]=initial;return [h.cells[i],value=>{h.cells[i]=value;}];},useRef(initial){const i=h.cursor++;return h.cells[i]??(h.cells[i]={current:initial});},useEffect(){}}));
const id='a'.repeat(32),asset=n=>`/api/browser/runs/${id}/frame-0${n}.png`,run={id,status:'passed',frames:[asset(0)],steps:[]};
function render(props={}){h.cursor=0;return GridSessionView({run,...props});}
function elements(value){if(Array.isArray(value))return value.flatMap(elements);if(!isValidElement(value))return [];return [value,...elements(value.props.children)];}
const img=tree=>elements(tree).find(e=>e.type==='img');
beforeEach(()=>{h.cells=[];h.cursor=0;});
it('shows unavailable evidence after an actual image failure without mutating/substituting the recording',()=>{
 const before=JSON.stringify(run);img(render()).props.onError();const tree=render();expect(img(tree)).toBeUndefined();expect(JSON.stringify(tree)).toContain('could not be loaded');expect(JSON.stringify(run)).toBe(before);
});
it('retries exactly the same asset with a fresh request key and ignores the older failed request',()=>{
 const old=img(render());old.props.onError();elements(render()).find(e=>e.type==='button'&&e.props.children==='Retry frame').props.onClick();const current=img(render());expect(current.props.src).toBe(old.props.src);expect(current.key).not.toBe(old.key);old.props.onError();expect(img(render())).toBeDefined();
});
it('does not carry an image failure into a different recording or select a fallback image',()=>{
 const old=img(render());old.props.onError();const other={...run,id:'b'.repeat(32),frames:[asset(1)]};expect(img(render({run:other})).props.src).toBe(asset(1));old.props.onError();expect(img(render({run:other}))).toBeDefined();
});
it('keeps an absent capture explicit instead of manufacturing a retry asset or adding a size cap',()=>{
 const tree=render({run:{...run,frames:[]}});expect(img(tree)).toBeUndefined();expect(JSON.stringify(tree)).not.toContain('Retry frame');
});
