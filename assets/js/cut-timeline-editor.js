(() => {
  const full = () => ({x:0,y:0,width:10000,height:10000});
  const defaults = () => ({version:1,duration_ms:10000,video:[{source_key:"video1",in_ms:0,start_ms:0,end_ms:10000,rect:full(),layer:0,opacity:1,audio_enabled:false}],overlays:[],audio:[]});
  let projectId = null, model = null;
  const root = document.querySelector("#cutTimelineEditor");
  if (!root) return;
  const enabled = root.querySelector("[data-timeline-enable]"), body = root.querySelector("[data-timeline-body]");
  const mark = () => root.dispatchEvent(new Event("input",{bubbles:true}));
  function field(row, label, value, type, set, options) {
    const wrap=document.createElement("label"), caption=document.createElement("span");
    caption.textContent=label; wrap.append(caption);
    const input=document.createElement(options?"select":"input");
    if(options) for(const option of options){const o=document.createElement("option");o.value=option;o.textContent=option;input.append(o);}
    else input.type=type;
    if(type==="checkbox") input.checked=!!value; else input.value=String(value??"");
    input.addEventListener("input",()=>{set(type==="checkbox"?input.checked:type==="number"?Number(input.value):input.value);});
    wrap.append(input);row.append(wrap);
  }
  function button(parent,label,fn) {
    const b=document.createElement("button");b.type="button";b.className="btn";b.textContent=label;
    b.addEventListener("click",()=>{fn();draw();mark();});parent.append(b);
  }
  function draw() {
    body.replaceChildren();body.hidden=!enabled.checked;
    if(!enabled.checked)return;
    const duration=document.createElement("div");duration.className="cut-timeline-fields";body.append(duration);
    field(duration,"Dauer (ms)",model.duration_ms,"number",v=>model.duration_ms=v);
    for(const [section,label] of [["video","Videospuren"],["overlays","Einblendungen"],["audio","Audiospuren"]]){
      const group=document.createElement("fieldset"), legend=document.createElement("legend");legend.textContent=label;group.append(legend);body.append(group);
      model[section].forEach((item,index)=>{
        const row=document.createElement("div");row.className="cut-timeline-fields";group.append(row);
        if(section==="overlays"){
          field(row,"Art",item.kind,"text",v=>{item.kind=v;if(v==="text"){item.text??="Text";item.color??="#ffffff";item.font_size??=48;}else item.source_key??="image1";draw();},["image","text","scene","widget"]);
        }
        if(item.kind==="text"){
          field(row,"Text",item.text,"text",v=>item.text=v);
          field(row,"Farbe",item.color,"color",v=>item.color=v);
          field(row,"Schriftgröße",item.font_size,"number",v=>item.font_size=v);
        }else field(row,"Lokaler Medienschlüssel",item.source_key,"text",v=>item.source_key=v);
        for(const [key,title] of [["start_ms","Start (ms)"],["end_ms","Ende (ms)"]]) field(row,title,item[key],"number",v=>item[key]=v);
        if(section!=="overlays") field(row,"Quellstart (ms)",item.in_ms,"number",v=>item.in_ms=v);
        if(section==="audio") field(row,"Pegel (dB)",item.gain_db,"number",v=>item.gain_db=v);
        else {
          field(row,"Ebene",item.layer,"number",v=>item.layer=v);
          field(row,"Deckkraft 0–1",item.opacity,"number",v=>item.opacity=v);
          for(const [key,title] of [["x","X"],["y","Y"],["width","Breite"],["height","Höhe"]])
            field(row,title+" (0–10000)",item.rect[key],"number",v=>item.rect[key]=v);
          if(section==="video") field(row,"Quellton",item.audio_enabled,"checkbox",v=>item.audio_enabled=v);
        }
        button(row,"Entfernen",()=>model[section].splice(index,1));
      });
      button(group,"Hinzufügen",()=>{
        const n=model[section].length, end_ms=model.duration_ms;
        if(section==="video") model.video.push({source_key:"video"+(n+1),in_ms:0,start_ms:0,end_ms,rect:full(),layer:n,opacity:1,audio_enabled:false});
        if(section==="overlays") model.overlays.push({kind:"image",source_key:"image"+(n+1),start_ms:0,end_ms,rect:full(),layer:10+n,opacity:1});
        if(section==="audio") model.audio.push({source_key:"audio"+(n+1),in_ms:0,start_ms:0,end_ms,gain_db:0});
      });
    }
  }
  enabled.addEventListener("change",()=>{model??=defaults();draw();mark();});
  document.addEventListener("cfs:cut-project-open",()=>{projectId=null;});
  window.CFSCutTimeline={
    load(id,value){if(projectId===id)return;projectId=id;model=value?structuredClone(value):defaults();enabled.checked=!!value;draw();},
    read(){return enabled.checked?structuredClone(model):null;}
  };
})();
