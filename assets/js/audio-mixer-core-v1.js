/* Local, bounded PCM file mixdown. No network, microphone or system-audio access. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.CFSAudioMixerCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const MAX_TRACKS = 4;
  const MAX_SECONDS = 30;
  const MAX_FILE_BYTES = 20 * 1024 * 1024;
  const SAMPLE_RATE = 48000;
  const CEILING = Math.pow(10, -1 / 20);
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

  function validateBuffer(buffer) {
    if (!buffer || !Number.isInteger(buffer.numberOfChannels) || buffer.numberOfChannels < 1 || buffer.numberOfChannels > 2 ||
        !Number.isInteger(buffer.sampleRate) || buffer.sampleRate < 8000 || buffer.sampleRate > 192000 ||
        !Number.isInteger(buffer.length) || buffer.length < 1 || !Number.isFinite(buffer.duration) || buffer.duration <= 0 || buffer.duration > MAX_SECONDS) {
      throw new Error('Jede Audiodatei muss Mono oder Stereo, 30 Sekunden oder kürzer und mit 8–192 kHz abgetastet sein.');
    }
    for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
      const data = buffer.getChannelData(channel);
      if (!data || data.length !== buffer.length) throw new Error('Die Audiodatei enthält unvollständige Samples.');
    }
    return true;
  }

  function mixTracks(tracks, options = {}) {
    if (!Array.isArray(tracks) || tracks.length < 1 || tracks.length > MAX_TRACKS) throw new Error('Der Mix unterstützt bis zu vier Spuren.');
    const active = tracks.filter(track => track && track.buffer && !track.muted);
    if (!active.length) throw new Error('Lade mindestens eine nicht stumme Audiodatei.');
    for (const track of active) validateBuffer(track.buffer);
    const duration = Math.max(...active.map(track => track.buffer.duration));
    const frames = Math.max(1, Math.ceil(duration * SAMPLE_RATE));
    if (frames > MAX_SECONDS * SAMPLE_RATE) throw new Error('Der Mix darf maximal 30 Sekunden dauern.');
    const left = new Float32Array(frames), right = new Float32Array(frames);
    const master = Math.pow(10, clamp(Number(options.masterGainDb) || 0, -24, 6) / 20);
    for (const track of active) {
      const buffer = track.buffer;
      const gain = Math.pow(10, clamp(Number(track.gainDb) || 0, -24, 12) / 20);
      const pan = clamp(Number(track.pan) || 0, -1, 1);
      const leftPan = pan > 0 ? Math.cos(pan * Math.PI / 2) : 1;
      const rightPan = pan < 0 ? Math.cos(-pan * Math.PI / 2) : 1;
      const sourceLeft = buffer.getChannelData(0);
      const sourceRight = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : sourceLeft;
      for (let frame = 0; frame < frames; frame++) {
        const sourcePosition = frame * buffer.sampleRate / SAMPLE_RATE;
        if (sourcePosition >= buffer.length) continue;
        const index = Math.floor(sourcePosition), fraction = sourcePosition - index;
        const next = Math.min(index + 1, buffer.length - 1);
        const l = ((Number(sourceLeft[index]) || 0) * (1 - fraction) + (Number(sourceLeft[next]) || 0) * fraction) * gain * master;
        const r = ((Number(sourceRight[index]) || 0) * (1 - fraction) + (Number(sourceRight[next]) || 0) * fraction) * gain * master;
        left[frame] += l * leftPan;
        right[frame] += r * rightPan;
      }
    }
    let peakBeforeLimit = 0;
    for (let i = 0; i < frames; i++) peakBeforeLimit = Math.max(peakBeforeLimit, Math.abs(left[i]), Math.abs(right[i]));
    const attenuation = options.peakLimit === false || peakBeforeLimit <= CEILING || peakBeforeLimit === 0 ? 1 : CEILING / peakBeforeLimit;
    let peak = 0;
    for (let i = 0; i < frames; i++) {
      left[i] = clamp(left[i] * attenuation, -1, 1);
      right[i] = clamp(right[i] * attenuation, -1, 1);
      peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
    }
    return {channels: [left, right], sampleRate: SAMPLE_RATE, frames, duration: frames / SAMPLE_RATE, peak, peakBeforeLimit, limited: attenuation < 1, trackCount: active.length};
  }

  function encodeWav(mix) {
    if (!mix || !Array.isArray(mix.channels) || mix.channels.length !== 2 || mix.sampleRate !== SAMPLE_RATE ||
        !Number.isInteger(mix.frames) || mix.frames < 1 || mix.frames > MAX_SECONDS * SAMPLE_RATE ||
        mix.channels.some(channel => !(channel instanceof Float32Array) || channel.length !== mix.frames)) throw new Error('Ungültiger Stereo-WAV-Mix.');
    const payloadBytes = mix.frames * 4;
    const output = new ArrayBuffer(44 + payloadBytes), view = new DataView(output);
    const write = (offset, text) => { for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i)); };
    write(0, 'RIFF'); view.setUint32(4, 36 + payloadBytes, true); write(8, 'WAVE'); write(12, 'fmt ');
    view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 2, true);
    view.setUint32(24, SAMPLE_RATE, true); view.setUint32(28, SAMPLE_RATE * 4, true);
    view.setUint16(32, 4, true); view.setUint16(34, 16, true); write(36, 'data'); view.setUint32(40, payloadBytes, true);
    let offset = 44;
    for (let i = 0; i < mix.frames; i++) for (const channel of mix.channels) {
      const sample = clamp(Number(channel[i]) || 0, -1, 1);
      view.setInt16(offset, sample < 0 ? Math.round(sample * 32768) : Math.round(sample * 32767), true);
      offset += 2;
    }
    return output;
  }

  function buildPreviewBuffer(context, mix) {
    if (!context || typeof context.createBuffer !== 'function') throw new Error('Audio-Vorschau wird von diesem Browser nicht unterstützt.');
    const buffer = context.createBuffer(2, mix.frames, mix.sampleRate);
    buffer.copyToChannel(mix.channels[0], 0);
    buffer.copyToChannel(mix.channels[1], 1);
    return buffer;
  }

  return {MAX_TRACKS, MAX_SECONDS, MAX_FILE_BYTES, SAMPLE_RATE, validateBuffer, mixTracks, encodeWav, buildPreviewBuffer};
});
