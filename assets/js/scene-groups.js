(function(root){
"use strict";
const ids=(items,selected)=>{const wanted=new Set((Array.isArray(selected)?selected:[]).map(String));return items.filter(item=>wanted.has(String(item.id)))};
function select(items,current,id,toggle=false){
 const item=items.find(value=>String(value.id)===String(id));if(!item)return [];
 const peers=item.group_id?items.filter(value=>String(value.group_id)===String(item.group_id)):[item];
 const selected=new Set((Array.isArray(current)?current:[]).map(String));
 if(!toggle)return peers.map(value=>String(value.id));
 const all=peers.every(value=>selected.has(String(value.id)));
 for(const peer of peers)all?selected.delete(String(peer.id)):selected.add(String(peer.id));
 return items.filter(value=>selected.has(String(value.id))).map(value=>String(value.id));
}
function assignGroup(items,selected,groupId){
 const chosen=ids(items,selected);if(chosen.length<2)throw new Error("Wähle mindestens zwei Ebenen für eine Gruppe.");
 if(!/^[a-z0-9_-]{1,80}$/i.test(String(groupId||"")))throw new TypeError("Gruppen-ID ist ungültig.");
 if(chosen.some(item=>item.locked))throw new Error("Entsperre ausgewählte Ebenen zuerst.");
 const chosenIds=new Set(chosen.map(item=>String(item.id)));
 return items.map(item=>chosenIds.has(String(item.id))?{...item,group_id:String(groupId)}:{...item});
}
function ungroup(items,selected){
 const chosen=ids(items,selected),groups=new Set(chosen.map(item=>item.group_id).filter(Boolean));
 const chosenIds=new Set(chosen.map(item=>String(item.id)));
 return items.map(item=>groups.has(item.group_id)||chosenIds.has(String(item.id))?Object.fromEntries(Object.entries(item).filter(([key])=>key!=="group_id")):{...item});
}
function translate(items,selected,dx,dy){
 const chosen=ids(items,selected);if(!chosen.length)return null;
 if(chosen.some(item=>item.locked))throw new Error("Entsperre alle ausgewählten Ebenen, bevor du sie gemeinsam verschiebst.");
 const x=Number(dx),y=Number(dy);if(!Number.isFinite(x)||!Number.isFinite(y))throw new TypeError("Verschiebung ist ungültig.");
 const chosenIds=new Set(chosen.map(item=>String(item.id)));
 return items.map(item=>chosenIds.has(String(item.id))?{...item,x:Math.max(-4000,Math.min(4000,Math.round(Number(item.x||0)+x))),y:Math.max(-4000,Math.min(4000,Math.round(Number(item.y||0)+y)))}:{...item});
}
function align(items,selected,axis,mode,sizes={}){
 const chosen=ids(items,selected);if(chosen.length<2)throw new Error("Wähle mindestens zwei Ebenen zum Ausrichten.");
 if(!["x","y"].includes(axis)||!["start","center","end"].includes(mode))throw new TypeError("Ausrichtung ist ungültig.");
 if(chosen.some(item=>item.locked))throw new Error("Entsperre alle ausgewählten Ebenen zuerst.");
 const dim=axis==="x"?"width":"height",positions=chosen.map(item=>Number(item[axis]||0)),ends=chosen.map(item=>Number(item[axis]||0)+Math.max(0,Number(sizes[item.id]?.[dim])||0));
 const target=mode==="start"?Math.min(...positions):mode==="end"?Math.max(...ends):chosen.reduce((sum,item)=>sum+Number(item[axis]||0)+(Number(sizes[item.id]?.[dim])||0)/2,0)/chosen.length;
 const chosenIds=new Set(chosen.map(item=>String(item.id)));
 return items.map(item=>{if(!chosenIds.has(String(item.id)))return {...item};const size=Math.max(0,Number(sizes[item.id]?.[dim])||0),value=mode==="start"?target:mode==="end"?target-size:target-size/2;return {...item,[axis]:Math.max(-4000,Math.min(4000,Math.round(value)))}});
}
function lock(items,selected,value){
 const chosenIds=new Set(ids(items,selected).map(item=>String(item.id)));
 return items.map(item=>chosenIds.has(String(item.id))?{...item,locked:Boolean(value)}:{...item});
}
root.CFSSceneGroups=Object.freeze({select,assignGroup,ungroup,translate,align,lock});
})(globalThis);
