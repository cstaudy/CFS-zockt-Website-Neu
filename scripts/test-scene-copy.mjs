import assert from "node:assert/strict";
import "../assets/js/scene-copy.js";

const copy=globalThis.CFSSceneCopy;
assert(copy,"Scene copy helper must be available");
const source={profile:"landscape",canvas:{width:1920,height:1080,background:"#020711"},transition:{type:"fade",duration_ms:450},items:[
  {id:"front",widget_id:"123e4567-e89b-42d3-a456-426614174000",x:12,y:30,scale:1.2,visible:true,locked:true,z_index:2,metadata:{label:"A"}},
  {id:"back",widget_id:"123e4567-e89b-42d3-a456-426614174001",x:-10,y:15,scale:.8,visible:false,locked:false,z_index:1}
]};
const before=structuredClone(source);
let generated=0;
const result=copy.duplicateConfig(source,()=>`copy_${++generated}`);
assert.deepEqual(source,before,"Duplicating must never mutate the source configuration");
assert.deepEqual({...result,items:result.items.map((item,index)=>({...item,id:source.items[index].id}))},source);
assert.deepEqual(result.items.map(item=>item.id),["copy_1","copy_2"]);
assert.equal(new Set(result.items.map(item=>item.id)).size,result.items.length);
assert.equal(result.items[0].widget_id,source.items[0].widget_id);
assert.equal(result.items[0].metadata.label,"A");
assert.equal(result.items[1].visible,false);
assert.equal(copy.copyName("Main Scene",["main scene","Kopie von Main Scene"]),"Kopie von Main Scene (2)");
assert.throws(()=>copy.duplicateConfig({items:[{id:"front"}]},()=> "front"),/Eindeutige/);
assert.throws(()=>copy.duplicateConfig({items:"bad"}),/ungültig/);
console.log("Scene copy helper: deep draft copy, unique safe layer IDs, name collision handling and source immutability PASS");
