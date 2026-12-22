(() => {
  const root=document.getElementById("refYoutubeVideos");
  const meta=document.getElementById("refYoutubeMeta");
  if(!root)return;
  const safeUrl=value=>{try{const url=new URL(String(value||""));if(url.protocol!=="https:"||url.hostname.toLowerCase()!=="www.youtube.com"||url.pathname!=="/watch"||!url.searchParams.get("v"))return"";return `https://www.youtube.com/watch?v=${encodeURIComponent(url.searchParams.get("v"))}`}catch{return""}};
  const text=value=>typeof value==="string"&&value.trim()?value.trim():"YouTube-Video";
  const render=data=>{
    const videos=Array.isArray(data?.videos)?data.videos.filter(item=>safeUrl(item?.url)):[];
    root.replaceChildren();
    if(meta)meta.textContent=data?.available?`${data.channel?.title||"Konfigurierter Kanal"} · ${data.last_success_at?`Aktualisiert ${new Date(data.last_success_at).toLocaleString("de-DE")}`:"Zeitpunkt unbekannt"}`:"Keine bestätigten YouTube-Daten verfügbar.";
    if(!videos.length){const empty=document.createElement("p");empty.textContent=data?.provider_status==="NOT CONFIGURED"?"YouTube ist noch nicht konfiguriert.":"Keine bestätigten YouTube-Videos verfügbar.";root.append(empty);return}
    for(const item of videos.slice(0,6)){const link=document.createElement("a");link.className="ref-video-card";link.href=safeUrl(item.url);link.target="_blank";link.rel="noopener noreferrer";if(item.thumbnail_url){const image=document.createElement("img");image.src=item.thumbnail_url;image.alt=`Vorschaubild: ${text(item.title)}`;image.loading="lazy";link.append(image)}const body=document.createElement("span");const title=document.createElement("strong");title.textContent=text(item.title);const date=document.createElement("small");date.textContent=item.published_at?new Date(item.published_at).toLocaleDateString("de-DE"):"Veröffentlichungsdatum unbekannt";body.append(title,date);link.append(body);root.append(link)}
  };
  fetch("/api/public/youtube",{headers:{Accept:"application/json"},cache:"no-store"}).then(response=>response.ok?response.json():Promise.reject(new Error("YouTube nicht verfügbar"))).then(render).catch(()=>render({available:false,provider_status:"UNAVAILABLE",videos:[]}));
})();
