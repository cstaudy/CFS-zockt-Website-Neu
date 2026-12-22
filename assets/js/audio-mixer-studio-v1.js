/* Four-track, file-only mixer. Input files are decoded and processed in this tab. */
(() => {
  'use strict';
  function init() {
    const root = document.getElementById('audioMixdown');
    const core = window.CFSAudioMixerCore;
    if (!root || !core || root.dataset.initialized === 'true') return;
    root.dataset.initialized = 'true';
    const tracks = [...root.querySelectorAll('[data-audio-track]')].map(element => ({
      element, buffer: null, fileName: '', loadId: 0,
      file: element.querySelector('[data-track-file]'), gain: element.querySelector('[data-track-gain]'),
      pan: element.querySelector('[data-track-pan]'), mute: element.querySelector('[data-track-mute]'), name: element.querySelector('[data-track-name]')
    }));
    const status = root.querySelector('#mixStatus'), play = root.querySelector('#mixPlay'), stop = root.querySelector('#mixStop'), download = root.querySelector('#mixDownload');
    const saveToLibrary = root.querySelector('#mixSaveToLibrary'), openCut = root.querySelector('#mixOpenCut');
    const master = root.querySelector('#mixMasterGain'), peakLimit = root.querySelector('#mixPeakLimit');
    let audioContext = null, activeSource = null, loading = 0, saving = false, savedAsset = null, mixRevision = 0;
    const setStatus = (message, isError = false) => { status.textContent = message; status.classList.toggle('danger', isError); };
    const updateButtons = () => {
      const usable = tracks.some(track => track.buffer && !track.mute.checked);
      play.disabled = !usable || loading > 0;
      download.disabled = !usable || loading > 0;
      saveToLibrary.disabled = !usable || loading > 0 || saving;
    };
    const clearSavedMix = () => {
      mixRevision++;
      savedAsset = null;
      openCut.hidden = true;
      openCut.href = '/pages/cut-studio.html';
      openCut.setAttribute('aria-disabled', 'true');
    };
    const context = () => {
      if (!audioContext) {
        const AudioClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioClass) throw new Error('Dieser Browser unterstützt keine Audio-Vorschau.');
        audioContext = new AudioClass();
      }
      return audioContext;
    };
    const halt = () => {
      if (activeSource) {
        const source = activeSource; activeSource = null; source.onended = null;
        try { source.stop(); } catch (_) { /* playback already ended */ }
        try { source.disconnect(); } catch (_) { /* source already disconnected */ }
      }
      stop.disabled = true;
    };
    const readMix = () => core.mixTracks(tracks.map(track => ({
      buffer: track.buffer, gainDb: Number(track.gain.value), pan: Number(track.pan.value) / 100, muted: track.mute.checked
    })), {masterGainDb: Number(master.value), peakLimit: peakLimit.checked});

    for (const track of tracks) {
      track.file.addEventListener('change', async () => {
        const file = track.file.files?.[0] || null;
        const token = ++track.loadId;
        halt(); clearSavedMix(); track.buffer = null; track.fileName = '';
        track.name.textContent = 'Keine Datei geladen · max. 20 MB und 30 Sekunden';
        for (const control of [track.gain, track.pan, track.mute]) control.disabled = true;
        if (!file) { updateButtons(); setStatus('Wähle mindestens eine nicht stumme Audiodatei aus.'); return; }
        if (file.size < 1 || file.size > core.MAX_FILE_BYTES) {
          setStatus('Datei abgelehnt: zulässig sind Dateien bis 20 MB.', true); track.file.value = ''; updateButtons(); return;
        }
        if (file.type && !file.type.startsWith('audio/') && file.type !== 'application/ogg' && file.type !== 'application/octet-stream') {
          setStatus('Datei abgelehnt: der ausgewählte Dateityp ist kein Audio.', true); track.file.value = ''; updateButtons(); return;
        }
        loading++;
        setStatus(track.element.querySelector('legend').textContent + ': Datei wird lokal im Browser geladen …');
        try {
          const bytes = await file.arrayBuffer();
          if (token !== track.loadId) return;
          const decoded = await context().decodeAudioData(bytes);
          if (token !== track.loadId) return;
          core.validateBuffer(decoded);
          track.buffer = decoded; track.fileName = file.name;
          track.name.textContent = file.name + ' · ' + decoded.duration.toFixed(2).replace('.', ',') + ' s · lokal geladen';
          for (const control of [track.gain, track.pan, track.mute]) control.disabled = false;
          setStatus(track.element.querySelector('legend').textContent + ' geladen. Die Datei wurde nicht hochgeladen.');
        } catch (error) {
          if (token === track.loadId) {
            track.file.value = '';
            setStatus('Datei konnte nicht geladen werden: ' + (error.message || 'unbekannter Audiofehler'), true);
          }
        } finally {
          loading = Math.max(0, loading - 1);
          updateButtons();
        }
      });
      track.gain.addEventListener('input', () => {
        track.element.querySelector('[data-gain-label]').textContent = Number(track.gain.value) > 0 ? '+' + track.gain.value + ' dB' : track.gain.value + ' dB';
        halt(); clearSavedMix(); updateButtons();
      });
      track.pan.addEventListener('input', () => {
        const amount = Number(track.pan.value);
        track.element.querySelector('[data-pan-label]').textContent = amount === 0 ? 'Mitte' : (amount < 0 ? Math.abs(amount) + '% links' : amount + '% rechts');
        halt(); clearSavedMix(); updateButtons();
      });
      track.mute.addEventListener('change', () => { halt(); clearSavedMix(); updateButtons(); });
    }
    master.addEventListener('input', () => {
      root.querySelector('#mixMasterLabel').textContent = Number(master.value) > 0 ? '+' + master.value + ' dB' : master.value + ' dB';
      halt(); clearSavedMix(); updateButtons();
    });
    peakLimit.addEventListener('change', () => { halt(); clearSavedMix(); updateButtons(); });
    play.addEventListener('click', async () => {
      halt();
      try {
        const mix = readMix(), ctx = context();
        if (ctx.state === 'suspended') await ctx.resume();
        const source = ctx.createBufferSource(); source.buffer = core.buildPreviewBuffer(ctx, mix); source.connect(ctx.destination);
        activeSource = source; stop.disabled = false; source.onended = () => { if (activeSource === source) activeSource = null; stop.disabled = true; };
        source.start();
        setStatus('Vorschau läuft · ' + mix.trackCount + ' Spur(en) · ' + mix.duration.toFixed(2).replace('.', ',') + ' s' + (mix.limited ? ' · Spitzen bei −1 dBFS begrenzt' : '') + '.');
      } catch (error) { setStatus(error.message || 'Mix-Vorschau fehlgeschlagen.', true); }
    });
    stop.addEventListener('click', () => { halt(); setStatus('Vorschau angehalten.'); });
    download.addEventListener('click', () => {
      try {
        const mix = readMix(), blob = new Blob([core.encodeWav(mix)], {type: 'audio/wav'}), url = URL.createObjectURL(blob);
        const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'cfs_zockt-audio-mix.wav';
        document.body.appendChild(anchor); anchor.click(); anchor.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        setStatus('Stereo-WAV exportiert · ' + mix.trackCount + ' Spur(en) · ' + mix.duration.toFixed(2).replace('.', ',') + ' s · 48 kHz / 16 Bit' + (mix.limited ? ' · Spitzen bei −1 dBFS begrenzt' : '') + '.');
      } catch (error) { setStatus(error.message || 'WAV-Export fehlgeschlagen.', true); }
    });
    saveToLibrary.addEventListener('click', async () => {
      if (saving || saveToLibrary.disabled) return;
      saving = true; updateButtons(); clearSavedMix();
      try {
        const mix = readMix(), revision = mixRevision, wav = core.encodeWav(mix);
        const response = await fetch('/api/creator/widget-studio/assets', {
          method: 'POST', credentials: 'same-origin',
          headers: {'content-type': 'audio/wav', 'x-cfs-file-name': encodeURIComponent('cfs_zockt-audio-mix.wav')},
          body: wav
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(payload.error === 'AUTHENTICATION_REQUIRED' || response.status === 401 ? 'Melde dich an, um den Mix in deiner Medienbibliothek zu speichern.' : payload.error || 'Der Mix konnte nicht gespeichert werden.');
        const asset = payload.asset;
        if (!asset || asset.media_type !== 'audio' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(asset.id || ''))) throw new Error('Die Medienbibliothek hat keine gültige Audio-Referenz zurückgegeben.');
        if (revision !== mixRevision) {
          setStatus('Der Upload enthält den vorherigen Mix. Deine neueren Änderungen sind nicht verknüpft; speichere den aktuellen Mix erneut.', true);
          return;
        }
        savedAsset = asset;
        openCut.href = '/pages/cut-studio.html?audio_asset=' + encodeURIComponent(asset.id);
        openCut.hidden = false;
        openCut.setAttribute('aria-disabled', 'false');
        setStatus('Mix in deiner Creator-Mediathek gespeichert. Du kannst ihn jetzt in Cut Studio öffnen.');
      } catch (error) {
        setStatus(error.message || 'Speichern in der Medienbibliothek fehlgeschlagen.', true);
      } finally {
        saving = false; updateButtons();
      }
    });
    updateButtons();
    setStatus('Wähle mindestens eine nicht stumme Audiodatei aus.');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once: true});
  else init();
  if (typeof window !== 'undefined') window.CFSAudioMixerStudio = {init};
})();
