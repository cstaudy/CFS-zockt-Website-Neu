/* CFS Shop: published custom Maker bundles only. No prebuilt design packages. */
(()=>{'use strict';
 const root=document.getElementById('makerShopTemplates');if(!root)return;
 const M=window.StreamMaker;
 const add=(config,title,description,href)=>{
  const card=document.createElement('article');card.className='sm-template-card';
  const cover=document.createElement('div');cover.className='sm-cover';const canvas=document.createElement('canvas');cover.append(canvas);
  const copy=document.createElement('div');copy.className='sm-template-copy';const h=document.createElement('h3');h.textContent=title;
  const p=document.createElement('p');p.textContent=description;const a=document.createElement('a');a.className='sm-btn';a.href=href;a.textContent='Im Maker anpassen ↗';copy.append(h,p,a);card.append(cover,copy);root.append(card);
  const e=config?.elements?.[0]||M.element();M.render(canvas,config,e,null);
  const src=M.source(config);if(src){const im=new Image();im.onload=()=>M.render(canvas,config,e,im);im.src=src;}
 };
 fetch('/api/creator/stream-maker-shop',{credentials:'same-origin',cache:'no-store'}).then(r=>{if(!r.ok)throw Error();return r.json();}).then(data=>{
  const templates=Array.isArray(data.templates)?data.templates:[];
  if(!templates.length){root.innerHTML='<p class="sm-hint">Noch keine veröffentlichten eigenen Maker-Vorlagen. Lade ein eigenes Bild hoch und speichere dein Bundle.</p>';return;}
  templates.forEach(t=>add(t.config,t.config.name,`${t.config.elements.length} Elemente · eigene Kopie · kostenlos`,'/pages/stream-maker.html?template='+encodeURIComponent(t.id)));
 }).catch(()=>{root.innerHTML='<p class="sm-hint">Melde dich an, um zusätzlich veröffentlichte eigene Maker-Vorlagen zu sehen.</p>';});
})();
