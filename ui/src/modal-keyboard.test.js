// Attach the actual hook ref before effects, unlike the component tree harness.
// Native browser defaults and real DOM traversal are additionally covered in Grid.
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {useModalKeyboard} from './useModalKeyboard';
const h=vi.hoisted(()=>({refs:[],cursor:0,effect:null,deps:null,cleanup:null,pending:null}));
vi.mock('react',()=>({
 useRef(initial){const i=h.cursor++;return h.refs[i]??(h.refs[i]={current:initial});},
 useEffect(effect,deps){if(!h.deps||deps.some((value,i)=>value!==h.deps[i])){h.pending=effect;h.deps=deps;}},
}));
class Events{
 listeners=[];
 addEventListener(type,fn,capture=false){this.listeners.push({type,fn,capture});}
 removeEventListener(type,fn,capture=false){this.listeners=this.listeners.filter(row=>row.type!==type||row.fn!==fn||row.capture!==capture);}
 dispatch(type,event={}){event.type=type;event.preventDefault=()=>{event.defaultPrevented=true;};event.stopImmediatePropagation=()=>{event.stopped=true;};
  for(const row of [...this.listeners].sort((a,b)=>Number(b.capture)-Number(a.capture)))if(row.type===type){row.fn(event);if(event.stopped)break;}return event;
 }
}
class Element{
 constructor(name,parent=null){this.name=name;this.parentElement=parent;this.children=[];this.inert=false;this.tabIndex=0;this.visible=true;this.disabled=false;this.isConnected=true;parent?.children.push(this);}
 contains(node){return node===this||this.children.some(child=>child.contains(node));}
 querySelectorAll(){return this.children.flatMap(child=>[child,...child.querySelectorAll()]);}
 matches(){return this.disabled;}
 closest(){return this.inert||this.hidden?this:this.parentElement?.closest()??null;}
 getClientRects(){return this.visible?[{}]:[];}
 focus(){document.activeElement=this;document.dispatch('focusin',{target:this});}
}
let opener,dialog,closeButton,exports,background,preserved,onClose;
function render(open=true,callback=onClose){h.cursor=0;const ref=useModalKeyboard(open,callback);ref.current=open?dialog:null;if(h.pending){h.cleanup?.();h.effect=h.pending;h.pending=null;h.cleanup=h.effect();}}
function key(key,options={}){return window.dispatch('keydown',{key,target:document.activeElement,...options});}
beforeEach(()=>{
 vi.stubGlobal('window',new Events());vi.stubGlobal('document',new Events());vi.stubGlobal('HTMLElement',Element);
 const body=new Element('body'),root=new Element('root',body);background=new Element('background',root);preserved=new Element('already inert',root);preserved.inert=true;
 opener=new Element('Full DAG',background);const backdrop=new Element('backdrop',root);dialog=new Element('dialog',backdrop);dialog.tabIndex=-1;
 closeButton=new Element('Close',dialog);exports=[new Element('Python',dialog),new Element('layout',dialog),new Element('bundle',dialog)];
 document.activeElement=opener;onClose=vi.fn();
});
afterEach(()=>{h.cleanup?.();Object.assign(h,{refs:[],cursor:0,effect:null,deps:null,cleanup:null,pending:null});vi.unstubAllGlobals();});
it('focuses Close on mount and isolates all ancestor background branches, preserving preexisting inert',()=>{
 render();expect(document.activeElement).toBe(closeButton);expect(background.inert).toBe(true);expect(preserved.inert).toBe(true);expect(dialog.inert).toBe(false);
});
it('wraps both directions but leaves interior Tab movement to native browser defaults',()=>{
 render();exports[2].focus();expect(key('Tab').defaultPrevented).toBe(true);expect(document.activeElement).toBe(closeButton);
 expect(key('Tab',{shiftKey:true}).defaultPrevented).toBe(true);expect(document.activeElement).toBe(exports[2]);
 exports[0].focus();expect(key('Tab').defaultPrevented).not.toBe(true);expect(key('Tab',{shiftKey:true}).defaultPrevented).not.toBe(true);
});
it('re-queries enabled visible controls after dynamic changes and handles a removed focused control',()=>{
 render();exports[2].disabled=true;exports[1].visible=false;exports[0].focus();key('Tab');expect(document.activeElement).toBe(closeButton);
 const added=new Element('new export',dialog);key('Tab',{shiftKey:true});expect(document.activeElement).toBe(added);
 dialog.children=dialog.children.filter(child=>child!==added);document.activeElement=opener;key('Tab');expect(document.activeElement).toBe(closeButton);
});
it('focuses the dialog and contains Tab when no eligible controls remain',()=>{
 dialog.children.forEach(control=>{control.disabled=true;});render();expect(document.activeElement).toBe(dialog);
 key('Tab');expect(document.activeElement).toBe(dialog);key('Tab',{shiftKey:true});expect(document.activeElement).toBe(dialog);
});
it('allows native Tab traversal from browser-focusable scrollable content inside the dialog',()=>{
 render();const source=new Element('scrollable DAG source',dialog);source.tabIndex=-1;source.focus();
 expect(key('Tab').defaultPrevented).not.toBe(true);expect(key('Tab',{shiftKey:true}).defaultPrevented).not.toBe(true);
});
it('uses the latest close callback without recapturing the opener or reinstalling listeners',()=>{
 render();const count=window.listeners.length,next=vi.fn();exports[0].focus();render(true,next);
 expect(window.listeners).toHaveLength(count);expect(document.activeElement).toBe(exports[0]);
 const event=key('Escape');expect(event.defaultPrevented).toBe(true);expect(next).toHaveBeenCalledOnce();expect(onClose).not.toHaveBeenCalled();
 render(false);expect(document.activeElement).toBe(opener);
});
it.each([' ','Enter','ArrowRight','s','z'])('isolates %s from background/global handlers without cancelling native actions inside',value=>{
 const global=vi.fn();window.addEventListener('keydown',global);window.addEventListener('keyup',global);render();
 expect(key(value,{ctrlKey:value==='s'||value==='z'}).defaultPrevented).not.toBe(true);
 expect(window.dispatch('keyup',{key:value,target:closeButton}).defaultPrevented).not.toBe(true);expect(global).not.toHaveBeenCalled();
 render(false);window.dispatch('keydown',{key:value,target:opener});expect(global).toHaveBeenCalledOnce();
});
it('recovers external focus and cancels keys delivered outside instead of activating background controls',()=>{
 render();opener.focus();expect(document.activeElement).toBe(closeButton);
 document.activeElement=opener;expect(key('Enter').defaultPrevented).toBe(true);expect(document.activeElement).toBe(closeButton);
 expect(window.dispatch('keyup',{key:' ',target:opener}).defaultPrevented).toBe(true);
});
it('cleans up inert and listeners and restores the opener on close or unmount, including Strict Mode replay',()=>{
 render();h.cleanup();expect(background.inert).toBe(false);expect(preserved.inert).toBe(true);expect(document.activeElement).toBe(opener);
 expect(window.listeners).toHaveLength(0);expect(document.listeners).toHaveLength(0);
 h.cleanup=h.effect();expect(document.activeElement).toBe(closeButton);h.cleanup();h.cleanup=null;
 expect(background.inert).toBe(false);expect(preserved.inert).toBe(true);expect(document.activeElement).toBe(opener);
});
it('does not restore focus to a disconnected opener and stays inactive while closed',()=>{
 render(false);expect(window.listeners).toHaveLength(0);expect(document.activeElement).toBe(opener);
 render();opener.isConnected=false;render(false);expect(document.activeElement).toBe(closeButton);expect(background.inert).toBe(false);
});
