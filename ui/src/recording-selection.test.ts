import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {useGrid,beginRecordingSelection} from './grid-state';
import type {BrowserRun} from './browser';
const recording=(id:string):BrowserRun=>({version:'browser-run/v1',id:id.repeat(32),taskId:'sample',status:'passed',evidenceKind:'simulated',startedAt:'2026-12-10T00:00:00Z',url:'https://fixture.example/',model:'none',modelCalls:0,frames:[],steps:[],triage:{version:'triage-session/v1',id:'synthetic',mode:'recorded',provenance:'imported',url:'https://fixture.example/',events:[]}});
const a=recording('a'),b=recording('b'),c=recording('c');
let pending:Map<string,{resolve:(value:Response)=>void;reject:(error:Error)=>void}>;
beforeEach(()=>{useGrid.getState().setRun(c);useGrid.setState({error:''});pending=new Map();vi.stubGlobal('fetch',vi.fn((url:string)=>new Promise<Response>((resolve,reject)=>{pending.set(url.split('/').at(-1)!,{resolve,reject});})));});
afterEach(()=>vi.unstubAllGlobals());
function finish(run:BrowserRun){pending.get(run.id)!.resolve(Response.json(run));}
it('keeps the newest selected recording when an older success arrives',async()=>{
 const first=useGrid.getState().open(a.id),last=useGrid.getState().open(b.id);finish(b);expect(await last).toBe(true);finish(a);expect(await first).toBe(false);expect(useGrid.getState().run).toEqual(b);expect(fetch).toHaveBeenCalledTimes(2);
});
it('ignores a superseded error after the newest recording succeeds',async()=>{
 const first=useGrid.getState().open(a.id),last=useGrid.getState().open(b.id);finish(b);await last;pending.get(a.id)!.reject(Error('Old request failed'));await first;expect(useGrid.getState().run?.id).toBe(b.id);expect(useGrid.getState().error).toBe('');
});
it('keeps the newest failure and never applies an older successful load',async()=>{
 const first=useGrid.getState().open(a.id),last=useGrid.getState().open(b.id);pending.get(b.id)!.reject(Error('Newest unavailable'));await last;finish(a);await first;expect(useGrid.getState().run?.id).toBe(c.id);expect(useGrid.getState().error).toContain('Newest unavailable');
});
it('invalidates pending history on a new run, but not on same-ID source polling',async()=>{
 const first=useGrid.getState().open(a.id);useGrid.getState().setRun(b);finish(a);expect(await first).toBe(false);
 const next=useGrid.getState().open(c.id);useGrid.getState().setRun({...b,modelCalls:1});finish(c);expect(await next).toBe(true);
});
it.each(['success','error'])('suppresses a caller-owned %s after unmount while preserving independent history callers',async outcome=>{
 let mounted=true;const first=useGrid.getState().open(a.id,()=>mounted);mounted=false;if(outcome==='success')finish(a);else pending.get(a.id)!.reject(Error('Unmounted'));expect(await first).toBe(false);expect(useGrid.getState().run?.id).toBe(c.id);expect(useGrid.getState().error).toBe('');
 const independent=useGrid.getState().open(b.id);finish(b);expect(await independent).toBe(true);
});
it('new explicit history intent supersedes an earlier pending start selection owner',async()=>{
 const ownsStart=beginRecordingSelection();expect(ownsStart()).toBe(true);const history=useGrid.getState().open(b.id);expect(ownsStart()).toBe(false);finish(b);await history;expect(useGrid.getState().run?.id).toBe(b.id);
});
