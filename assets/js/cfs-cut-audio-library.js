(() => {
  'use strict';
  document.addEventListener('DOMContentLoaded', async () => {
    const musicSelect = document.getElementById('cutMusicAsset');
    const voiceSelect = document.getElementById('cutVoiceAsset');
    const musicName = document.getElementById('cutMusicName');
    const voiceName = document.getElementById('cutVoiceName');
    const musicEnabled = document.getElementById('cutMusicEnabled');
    const voiceEnabled = document.getElementById('cutVoiceEnabled');
    if (!musicSelect || !voiceSelect || !musicName || !voiceName) return;

    const params = new URLSearchParams(location.search);
    let assets = [];
    let pendingAssetId = params.get('audio_asset') || '';

    function selectFor(kind) { return kind === 'voice' ? voiceSelect : musicSelect; }
    function nameFor(kind) { return kind === 'voice' ? voiceName : musicName; }
    function enabledFor(kind) { return kind === 'voice' ? voiceEnabled : musicEnabled; }

    function renderOptions() {
      for (const [kind, select] of [['music', musicSelect], ['voice', voiceSelect]]) {
        const current = nameFor(kind).value;
        select.innerHTML = '<option value="">Keine Bibliotheksdatei gewählt</option>' + assets.map(asset =>
          `<option value="${asset.id}">${String(asset.name).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]))}</option>`
        ).join('');
        const match = assets.find(asset => asset.url === current);
        select.value = match?.id || '';
      }
    }

    function applyAsset(kind, id) {
      const select = selectFor(kind), name = nameFor(kind), enabled = enabledFor(kind);
      const asset = assets.find(row => row.id === id);
      if (!asset) {
        name.value = '';
        select.value = '';
        return;
      }
      name.value = asset.url;
      select.value = asset.id;
      enabled.value = 'true';
      name.dataset.assetId = asset.id;
      name.dispatchEvent(new Event('input', { bubbles: true }));
    }

    try {
      const response = await fetch('/api/creator/widget-studio/assets', { credentials: 'same-origin' });
      if (!response.ok) return;
      const data = await response.json();
      assets = (data.assets || []).filter(asset => asset.media_type === 'audio' && typeof asset.url === 'string');
      renderOptions();
      if (pendingAssetId && assets.some(asset => asset.id === pendingAssetId)) {
        applyAsset('music', pendingAssetId);
        pendingAssetId = '';
      }
    } catch (_) {
      return;
    }

    musicSelect.addEventListener('change', () => applyAsset('music', musicSelect.value));
    voiceSelect.addEventListener('change', () => applyAsset('voice', voiceSelect.value));
    for (const [kind, name] of [['music', musicName], ['voice', voiceName]]) {
      name.addEventListener('input', () => {
        const match = assets.find(asset => asset.url === name.value);
        selectFor(kind).value = match?.id || '';
      });
    }

    // Cut Studio renders its project fields asynchronously. Keep the selector
    // synchronized with the already persisted URL reference without auto-saving.
    let attempts = 0;
    const sync = window.setInterval(() => {
      for (const [kind, name] of [['music', musicName], ['voice', voiceName]]) {
        const match = assets.find(asset => asset.url === name.value);
        if (match) selectFor(kind).value = match.id;
      }
      if (++attempts >= 40) window.clearInterval(sync);
    }, 250);
  });
})();
