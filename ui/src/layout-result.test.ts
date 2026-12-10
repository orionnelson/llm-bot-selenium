import {expect,it} from 'vitest';
import {applyLayoutResult} from './layout-result';
import {template} from './sre';
const positions=(w:ReturnType<typeof template>)=>w.nodes.map((node,index)=>({id:node.id,x:index*250,y:100}));
it.each(['name','source','topology','position'])('keeps intervening %s edits instead of restoring the older layout snapshot',field=>{
 const original=template(),edited=structuredClone(original);
 if(field==='name')edited.name='New owner edit';
 if(field==='source')edited.nodes[1].data.config.python={source:'# reviewed owner source',origin:'user',review:'pending'};
 if(field==='topology')edited.edges.pop();
 if(field==='position')edited.nodes[1].position.x+=25;
 const bytes=JSON.stringify(edited);expect(()=>applyLayoutResult(original,edited,positions(original))).toThrow('Your edits were kept');expect(JSON.stringify(edited)).toBe(bytes);
});
it('applies only coordinates while preserving current measurements, selection and source',()=>{
 const original=template(),current=structuredClone(original);current.nodes[1].measured={width:215,height:180};current.nodes[1].selected=true;
 const result=applyLayoutResult(original,current,positions(original));expect(result.nodes[1].position).toEqual({x:250,y:100});expect(result.nodes[1].measured).toEqual(current.nodes[1].measured);expect(result.nodes[1].selected).toBe(true);expect(result.nodes[1].data).toBe(current.nodes[1].data);expect(result.edges).toBe(current.edges);
});
it.each(['missing','duplicate','nonfinite'])('rejects %s layout output without partial graph mutation',kind=>{
 const original=template(),result=positions(original),bytes=JSON.stringify(original);
 if(kind==='missing')result.pop();if(kind==='duplicate')result[0]={...result[1]};if(kind==='nonfinite')result[0].x=NaN;
 expect(()=>applyLayoutResult(original,original,result)).toThrow('draft unchanged');expect(JSON.stringify(original)).toBe(bytes);
});
