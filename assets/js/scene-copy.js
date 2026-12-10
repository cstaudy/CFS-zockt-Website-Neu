(function(root){
  "use strict";
  function idValue(value){return /^[a-z0-9_-]{1,80}$/i.test(String(value||""))}
  function createItemId(){
    const uuid=root.crypto?.randomUUID?.();
    if(uuid)return "copy_"+uuid.replace(/-/g,"");
    return "copy_"+Date.now().toString(36)+"_"+Math.random().toString(36).slice(2,14);
  }
  function copyName(sourceName,existingNames=[]){
    const source=String(sourceName||"Scene").trim()||"Scene";
    const taken=new Set((Array.isArray(existingNames)?existingNames:[]).map(name=>String(name||"").trim().toLocaleLowerCase("de")));
    const base=("Kopie von "+source).slice(0,120);
    if(!taken.has(base.toLocaleLowerCase("de")))return base;
    for(let suffix=2;suffix<10000;suffix++){
      const tag=" ("+suffix+")",candidate=base.slice(0,120-tag.length)+tag;
      if(!taken.has(candidate.toLocaleLowerCase("de")))return candidate;
    }
    throw new Error("Für diese Scene konnte kein eindeutiger Kopiename gefunden werden.");
  }
  function duplicateConfig(config,idFactory=createItemId){
    if(!config||typeof config!=="object"||Array.isArray(config)||!Array.isArray(config.items))
      throw new TypeError("Scene-Konfiguration ist ungültig.");
    if(typeof idFactory!=="function")throw new TypeError("ID-Erzeuger ist ungültig.");
    const copy=JSON.parse(JSON.stringify(config)),used=new Set();
    copy.items=copy.items.map((item,index)=>{
      if(!item||typeof item!=="object"||Array.isArray(item))throw new TypeError("Scene-Ebene ist ungültig.");
      let id="",attempt=0;
      do{
        id=String(idFactory(index,item,attempt)||"");
        attempt++;
      }while((!idValue(id)||used.has(id)||id===String(item.id||""))&&attempt<20);
      if(!idValue(id)||used.has(id)||id===String(item.id||""))throw new Error("Eindeutige Scene-Ebenen-ID konnte nicht erzeugt werden.");
      used.add(id);
      return {...item,id};
    });
    return copy;
  }
  root.CFSSceneCopy=Object.freeze({copyName,duplicateConfig});
})(globalThis);
