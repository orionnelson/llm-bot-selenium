import {useEffect,useRef} from 'react';

// Let the native number input retain incomplete keystrokes ("-", "", "1e").
// Only complete values cross the validated workflow boundary on blur/Enter.
export default function LoopNumberInput({label,value,onCommit,onInvalid,min,max}:{label:string;value:number;onCommit:(next:number)=>boolean;onInvalid:(message:string)=>void;min?:number;max?:number}){
 const input=useRef<HTMLInputElement>(null);
 useEffect(()=>{if(input.current)input.current.value=String(value);},[value]);
 function commit(element:HTMLInputElement){
  const next=Number(element.value);
  if(!element.value.trim()||!Number.isSafeInteger(next)){
   onInvalid('Enter a complete integer before applying this loop value.');element.value=String(value);return false;
  }
  if(next===value){onInvalid('');return true;}
  const accepted=onCommit(next);if(!accepted)element.value=String(value);return accepted;
 }
 return <input ref={input} aria-label={label} type="number" min={min} max={max} defaultValue={value} onBlur={event=>commit(event.currentTarget)} onKeyDown={event=>{
  if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='s'){
   if(!commit(event.currentTarget)){event.preventDefault();event.stopPropagation();}
   return;
  }
  if(event.key!=='Enter'&&event.key!=='Escape')return;
  event.preventDefault();event.stopPropagation();
  if(event.key==='Escape'){event.currentTarget.value=String(value);onInvalid('');}
  event.currentTarget.blur();
 }}/>;
}
