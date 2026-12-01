import {useEffect,useRef} from 'react';

// Full DAG contains native controls only. Keep their default keyboard actions,
// but never deliver modal keystrokes to the editor/canvas's global listeners.
export function useModalKeyboard(open:boolean,onClose:()=>void){
 const dialog=useRef<HTMLElement|null>(null),close=useRef(onClose);
 close.current=onClose;
 useEffect(()=>{
  const element=dialog.current;if(!open||!element)return;
  const opener=document.activeElement as HTMLElement|null;
  const controls=()=>Array.from(element.querySelectorAll<HTMLElement>('button,input,select,textarea,a[href],summary,[tabindex],[contenteditable="true"]')).filter(control=>control.tabIndex>=0&&!control.matches(':disabled')&&!control.closest('[hidden],[inert]')&&control.getClientRects().length>0);
  const focus=()=>{(controls()[0]??element).focus();};
  const background=new Map<HTMLElement,boolean>();
  for(let branch:HTMLElement=element;branch.parentElement;branch=branch.parentElement){
   for(const sibling of Array.from(branch.parentElement.children))if(sibling!==branch&&sibling instanceof HTMLElement){background.set(sibling,sibling.inert);sibling.inert=true;}
  }
  const key=(event:KeyboardEvent)=>{
   event.stopImmediatePropagation();
   if(event.type==='keyup'){if(!element.contains(event.target as Node))event.preventDefault();return;}
   if(event.key==='Escape'){event.preventDefault();close.current();return;}
   if(event.key==='Tab'){
    const items=controls(),index=items.indexOf(document.activeElement as HTMLElement);
    // Browsers may also tab to scrollable content without an explicit tabindex.
    if(!element.contains(document.activeElement)||document.activeElement===element||(!event.shiftKey&&index===items.length-1)||(event.shiftKey&&index===0)){
     event.preventDefault();(event.shiftKey?items.at(-1)??element:items[0]??element).focus();
    }
   }else if(!element.contains(event.target as Node)){event.preventDefault();focus();}
  };
  const contain=()=>{if(!element.contains(document.activeElement))focus();};
  window.addEventListener('keydown',key,true);window.addEventListener('keyup',key,true);
  document.addEventListener('focusin',contain,true);
  focus();
  return()=>{
   window.removeEventListener('keydown',key,true);window.removeEventListener('keyup',key,true);
   document.removeEventListener('focusin',contain,true);
   background.forEach((inert,node)=>{node.inert=inert;});
   if(opener?.isConnected)opener.focus();
  };
 },[open]);
 return dialog;
}
