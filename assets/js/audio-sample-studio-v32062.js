/* Browser-only Alert Sample Studio. Audio source bytes never leave this tab. */
(() => {
  'use strict';
  document.addEventListener('DOMContentLoaded', () => {
    const core = window.CFSAudioSampleCore;
    const root = document.getElementById('alertToneStudio');
    if (!root || !core) return;
    const $ = id => root.querySelector(`#${id}`);
    const fileInput = $('toneFile'), drop = $('toneDrop'), status = $('toneStatus');
    const controls = ['toneStart','toneEnd','toneFadeIn','toneFadeOut','toneGain','tonePeakLimit'].map($);
    const play = $('tonePlay'), stop = $('toneStop'), download = $('toneDownload'), library = $('toneLibrarySave'), persist = $('tonePersist'), openCut = $('toneOpenCut');
    const canvas = $('toneWave'), ctx = canvas.getContext('2d');
    let audioContext = null, decoded = null, activeSource = null, sourceName = 'alert-sound', loadId = 0;
    let audioVersion = null, persistedSample = null, savedAsset = null;
    const announce = (message, error = false) => { status.textContent = message; status.className = `notice ${error ? 'danger' : ''}`; };
    const fmt = n => `${Number(n).toFixed(2).replace('.', ',')} s`;
    const audio = () => {
      if (!audioContext) {
        const AudioClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioClass) throw new Error('Dieser Browser unterstützt Web Audio nicht.');
        audioContext = new AudioClass();
      }
      return audioContext;
    };
    function halt() {
      if (activeSource) {
        const src = activeSource;
        activeSource = null;
        src.onended = null;
        try { src.stop(); } catch (_) { /* already ended */ }
        try { src.disconnect(); } catch (_) { /* disconnected */ }
      }
      stop.disabled = true;
      play.textContent = '▶ AUSSCHNITT ANHÖREN';
    }
    function updateCutHandoff() {
      const assetId = savedAsset?.id || persistedSample?.asset_id || '';
      if (openCut) {
        openCut.href = assetId ? `/pages/cut-studio.html?audio_asset=${encodeURIComponent(assetId)}` : '/pages/cut-studio.html';
        openCut.setAttribute('aria-disabled', assetId ? 'false' : 'true');
        openCut.classList.toggle('disabled', !assetId);
      }
    }
    function setEnabled(yes) {
      for (const item of [...controls, play, download, library]) if (item) item.disabled = !yes;
      stop.disabled = true;
      updateCutHandoff();
    }
    const opts = () => ({start:Number($('toneStart').value), end:Number($('toneEnd').value), fadeIn:Number($('toneFadeIn').value), fadeOut:Number($('toneFadeOut').value), gainDb:Number($('toneGain').value), peakLimit:$('tonePeakLimit').checked});
    function labels() {
      $('toneStartText').textContent = fmt($('toneStart').value);
      $('toneEndText').textContent = fmt($('toneEnd').value);
      $('toneGainText').textContent = `${Number($('toneGain').value)>0?'+':''}${$('toneGain').value} dB`;
      $('toneFadeInText').textContent = fmt($('toneFadeIn').value);
      $('toneFadeOutText').textContent = fmt($('toneFadeOut').value);
      if (decoded) {
        try { const s = core.sanitizeSelection(decoded, opts()); $('toneSelection').textContent = `Ausschnitt: ${fmt(s.duration)} · WAV, ${decoded.numberOfChannels === 1 ? 'Mono' : 'Stereo'} · ${(decoded.sampleRate/1000).toFixed(1).replace('.', ',')} kHz`; }
        catch (e) { $('toneSelection').textContent = e.message; }
      }
    }
    function waveform() {
      if (!ctx) return;
      const {width:w,height:h} = canvas;
      ctx.clearRect(0,0,w,h);
      ctx.fillStyle = '#0b1225'; ctx.fillRect(0,0,w,h);
      if (!decoded) { ctx.fillStyle = '#9caecf'; ctx.font = '15px sans-serif'; ctx.fillText('Audiodatei auswählen, um die Wellenform anzuzeigen.', 15,h/2); return; }
      const x0 = Math.round(Number($('toneStart').value)/decoded.duration*w);
      const x1 = Math.round(Number($('toneEnd').value)/decoded.duration*w);
      ctx.fillStyle = 'rgba(14,165,233,.2)';ctx.fillRect(x0,0,Math.max(1,x1-x0),h);
      const wave = decoded.getChannelData(0), step = Math.max(1,Math.floor(wave.length/w));
      ctx.strokeStyle='#6ee7f9';ctx.lineWidth=1;ctx.beginPath();
      for(let x=0;x<w;x++){
        const start=Math.floor(x*wave.length/w),end=Math.min(wave.length, start+step);
        let min=1,max=-1;for(let i=start;i<end;i++){const v=wave[i];if(v<min)min=v;if(v>max)max=v;}
        if(end===start){min=0;max=0;}
        ctx.moveTo(x,(1-max)*h/2);ctx.lineTo(x,(1-min)*h/2);
      }
      ctx.stroke();ctx.strokeStyle='#f6c453';ctx.beginPath();ctx.moveTo(x0,0);ctx.lineTo(x0,h);ctx.moveTo(x1,0);ctx.lineTo(x1,h);ctx.stroke();
    }
    function editChanged() { halt(); labels(); waveform(); }
    function applySavedSelection(sample) {
      if (!sample) return;
      $('toneStart').value = (Number(sample.start_ms || 0) / 1000).toFixed(2);
      $('toneEnd').value = (Number(sample.end_ms || 0) / 1000).toFixed(2);
      $('toneFadeIn').value = (Number(sample.fade_in_ms || 0) / 1000).toFixed(2);
      $('toneFadeOut').value = (Number(sample.fade_out_ms || 0) / 1000).toFixed(2);
      $('toneGain').value = String(sample.gain_db ?? 0);
      $('tonePeakLimit').checked = sample.peak_limit !== false;
      editChanged();
    }
    function samplePayload() {
      if (!decoded && !persistedSample) return null;
      const selection = decoded ? core.sanitizeSelection(decoded, opts()) : null;
      return {
        source_name: sourceName,
        asset_id: savedAsset?.id || persistedSample?.asset_id || null,
        duration_ms: decoded ? Math.round(decoded.duration * 1000) : persistedSample.duration_ms,
        start_ms: decoded ? Math.round(Number($('toneStart').value) * 1000) : persistedSample.start_ms,
        end_ms: decoded ? Math.round(Number($('toneEnd').value) * 1000) : persistedSample.end_ms,
        fade_in_ms: decoded ? Math.round(selection.fadeIn * 1000) : persistedSample.fade_in_ms,
        fade_out_ms: decoded ? Math.round(selection.fadeOut * 1000) : persistedSample.fade_out_ms,
        gain_db: decoded ? selection.gainDb : persistedSample.gain_db,
        peak_limit: decoded ? selection.peakLimit : persistedSample.peak_limit
      };
    }
    async function readEditorState() {
      const response = await fetch('/api/creator/modules/audio_studio/state', {credentials: 'same-origin'});
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Audio-Projekt konnte nicht geladen werden.');
      audioVersion = Number.isSafeInteger(data.version) ? data.version : null;
      persistedSample = data.sample || null;
      updateCutHandoff();
      if (persistedSample) applySavedSelection(persistedSample);
      if (persistedSample?.asset_id) {
        try {
          const assetsResponse = await fetch('/api/creator/widget-studio/assets', {credentials: 'same-origin'});
          const assetsData = await assetsResponse.json();
          savedAsset = (assetsData.assets || []).find(asset => asset.id === persistedSample.asset_id) || null;
          if (savedAsset?.url && !decoded) {
            const fileResponse = await fetch(savedAsset.url, {credentials: 'same-origin'});
            if (fileResponse.ok) {
              const blob = await fileResponse.blob();
              await load(new File([blob], savedAsset.name || persistedSample.source_name || 'audio.wav', {type: blob.type || 'audio/wav'}));
              applySavedSelection(persistedSample);
              $('toneSource').textContent = `${savedAsset.name} · gespeichertes Audio-Projekt wiederhergestellt`;
            }
          }
        } catch (_) { /* Missing/deleted asset remains an honest editable recipe. */ }
      }
      updateCutHandoff();
    }
    async function persistEditorState() {
      const sample = samplePayload();
      if (!sample) throw new Error('Lade zuerst eine Audiodatei oder öffne ein gespeichertes Audio-Projekt.');
      let data = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        const response = await fetch('/api/creator/modules/audio_studio/state', {
          method: 'PUT', credentials: 'same-origin', headers: {'content-type': 'application/json'},
          body: JSON.stringify({sample, expected_version: audioVersion})
        });
        data = await response.json().catch(() => ({}));
        if (response.ok) break;
        if (response.status !== 409 || attempt > 0) throw new Error(data.error || 'Audio-Projekt konnte nicht gespeichert werden.');
        const fresh = await fetch('/api/creator/modules/audio_studio/state', {credentials: 'same-origin'});
        const current = await fresh.json().catch(() => ({}));
        if (!fresh.ok) throw new Error(current.error || 'Aktuelle Audio-Projektversion konnte nicht gelesen werden.');
        audioVersion = Number.isSafeInteger(current.version) ? current.version : null;
      }
      audioVersion = Number.isSafeInteger(data.version) ? data.version : audioVersion;
      persistedSample = data.sample || sample;
      updateCutHandoff();
      announce('Audio-Projekt dauerhaft gespeichert. Die Auswahl kann nach einem Neustart wieder geöffnet werden.');
    }
    for (const control of controls) control.addEventListener('input', () => {
      if (decoded && (control === $('toneStart') || control === $('toneEnd'))) {
        const begin = Number($('toneStart').value),end=Number($('toneEnd').value);
        if (control === $('toneStart') && begin >= end) $('toneEnd').value = Math.min(decoded.duration, begin + 0.01);
        if (control === $('toneEnd') && end <= begin) $('toneStart').value = Math.max(0,end-0.01);
        const currentStart = Number($('toneStart').value), currentEnd = Number($('toneEnd').value);
        if (currentEnd - currentStart > core.MAX_CLIP_SECONDS) {
          if (control === $('toneStart')) $('toneEnd').value = Math.min(decoded.duration,currentStart+core.MAX_CLIP_SECONDS);
          else $('toneStart').value = Math.max(0,currentEnd-core.MAX_CLIP_SECONDS);
        }
      }
      editChanged();
    });
    async function load(file) {
      const token = ++loadId;
      halt(); decoded = null; setEnabled(false); waveform();
      if (!file) return;
      try {
        core.checkFile(file);
        announce('Datei wird ausschließlich lokal im Browser entschlüsselt …');
        const bytes = await file.arrayBuffer();
        if (token !== loadId) return;
        const buffer = await audio().decodeAudioData(bytes);
        if (token !== loadId) return;
        core.validateBuffer(buffer);
        decoded = buffer; sourceName = file.name;
        $('toneStart').max = (buffer.duration-0.01).toFixed(2);$('toneStart').value='0';
        $('toneEnd').max=buffer.duration.toFixed(2);$('toneEnd').value=Math.min(buffer.duration,core.MAX_CLIP_SECONDS).toFixed(2);
        $('toneSource').textContent=`${file.name} · ${fmt(buffer.duration)} · lokal geladen`;
        setEnabled(true); labels(); waveform();
        if (persistedSample?.source_name === sourceName || savedAsset?.name === sourceName) applySavedSelection(persistedSample);
        announce('Sound geladen. Markiere einen Ausschnitt und höre ihn mit echten Audiodaten an. Keine Datei wurde hochgeladen.');
      } catch (error) {
        if (token!==loadId) return;
        $('toneSource').textContent='Keine Audiodatei geladen';
        announce(`Sound konnte nicht geladen werden: ${error.message || 'Unbekannter Fehler'}`,true);
      }
    }
    fileInput.addEventListener('change', () => { const f=fileInput.files?.[0];load(f);fileInput.value=''; });
    drop.addEventListener('dragover', e => {e.preventDefault();drop.classList.add('drag');});
    drop.addEventListener('dragleave', () => drop.classList.remove('drag'));
    drop.addEventListener('drop', e => {e.preventDefault();drop.classList.remove('drag'); if (e.dataTransfer?.files?.length) load(e.dataTransfer.files[0]);});
    play.addEventListener('click', async () => {
      if (!decoded) return;
      halt();
      try {
        const context=audio();await context.resume();
        const edited=core.process(decoded,opts());
        const source=context.createBufferSource();source.buffer=core.buildPreviewBuffer(context,edited);
        source.connect(context.destination);activeSource=source;
        source.onended=()=>{if(activeSource===source){activeSource=null;stop.disabled=true;play.textContent='▶ AUSSCHNITT ANHÖREN';}};
        source.start();stop.disabled=false;play.textContent='↻ ERNEUT ANHÖREN';
        announce(`Echte Audio-Vorschau läuft (${fmt(edited.duration)}). ${edited.limited?'Pegelschutz aktiv.':''}`);
      } catch (error) {halt();announce(`Wiedergabe nicht möglich: ${error.message}`,true);}
    });
    stop.addEventListener('click',halt);
    download.addEventListener('click', () => {
      if (!decoded) return;
      try {
        halt();const edited=core.process(decoded,opts());const bytes=core.encodeWav(edited);
        const url=URL.createObjectURL(new Blob([bytes],{type:'audio/wav'}));
        const link=document.createElement('a');link.href=url;link.download=core.safeFilename(sourceName);
        document.body.appendChild(link);link.click();link.remove();
        setTimeout(()=>URL.revokeObjectURL(url),3000);
        announce(`WAV exportiert (${fmt(edited.duration)}, 16 Bit PCM). ${edited.limited?'Pegelspitzen wurden auf −1 dBFS abgesenkt.':'Keine Pegelabsenkung nötig.'} Die Datei liegt nur auf deinem Gerät.`);
      } catch (error) {announce(`WAV-Export fehlgeschlagen: ${error.message}`,true);}
    });
    library?.addEventListener('click', async () => {
      if (!decoded || library.disabled) return;
      library.disabled = true;
      try {
        halt();
        const bytes = core.encodeWav(core.process(decoded, opts()));
        const response = await fetch('/api/creator/widget-studio/assets', {
          method: 'POST', credentials: 'same-origin',
          headers: {'content-type': 'audio/wav', 'x-cfs-file-name': encodeURIComponent(core.safeFilename(sourceName))},
          body: bytes
        });
        let payload = null;
        try { payload = await response.json(); } catch (_) { /* classify below */ }
        if (!response.ok) throw new Error(payload?.error || (response.status === 401 ? 'AUTHENTICATION_REQUIRED' : 'AUDIO_LIBRARY_SAVE_FAILED'));
        savedAsset = payload?.asset || null;
        persistedSample = samplePayload();
        await persistEditorState();
        announce(`WAV in der Creator-Medienbibliothek gespeichert und Audio-Projekt verknüpft: ${savedAsset?.name || core.safeFilename(sourceName)}.`);
      } catch (error) { announce(`Bibliotheksspeicherung fehlgeschlagen: ${error.message || 'Unbekannter Fehler'}`, true); }
      finally { library.disabled = !decoded; }
    });
    persist?.addEventListener('click', async () => {
      if (persist.disabled) return;
      persist.disabled = true;
      try { await persistEditorState(); }
      catch (error) { announce(`Audio-Projekt konnte nicht gespeichert werden: ${error.message || 'Unbekannter Fehler'}`, true); }
      finally { persist.disabled = false; }
    });
    openCut?.addEventListener('click', event => {
      if (!savedAsset?.id && !persistedSample?.asset_id) {
        event.preventDefault();
        announce('Speichere das WAV zuerst in der Medienbibliothek, damit Cut Studio eine sichere Referenz erhält.', true);
      }
    });
    window.addEventListener('pagehide', () => {halt();if (audioContext) audioContext.close().catch(()=>{});});
    setEnabled(false);labels();waveform();
    readEditorState().catch(() => { /* Anonymous/local-only editing remains available. */ });
  });
})();
