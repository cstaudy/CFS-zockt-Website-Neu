import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
require('../assets/js/audio-mixer-core-v1.js');
const core = globalThis.CFSAudioMixerCore;

function buffer(values, sampleRate = 48000, channels = 1) {
  const data = channels === 1 ? [Float32Array.from(values)] : [Float32Array.from(values), Float32Array.from(values)];
  return {numberOfChannels: data.length, sampleRate, length: data[0].length, duration: data[0].length / sampleRate, getChannelData: index => data[index]};
}
const mono = buffer([0.75, 0.75, 0.75, 0.75]);
const leftPan = core.mixTracks([{buffer: mono, pan: -1}]);
assert(leftPan.channels[0][0] > 0.7);
assert(Math.abs(leftPan.channels[1][0]) < 1e-6);
const center = core.mixTracks([{buffer: mono, pan: 0}]);
assert.equal(center.channels[0][0], center.channels[1][0]);
const muted = core.mixTracks([{buffer: mono}, {buffer: mono, muted: true}]);
assert.equal(muted.trackCount, 1);
const summed = core.mixTracks([{buffer: mono}, {buffer: mono}]);
assert.equal(summed.limited, true);
assert(summed.peak <= Math.pow(10, -1 / 20) + 1e-6);
const resampled = core.mixTracks([{buffer: buffer([1, 0, -1, 0], 24000)}]);
assert.equal(resampled.sampleRate, 48000);
assert.equal(resampled.frames, 8);
const wav = new DataView(core.encodeWav(summed));
assert.equal(String.fromCharCode(...new Uint8Array(wav.buffer, 0, 4)), 'RIFF');
assert.equal(wav.getUint16(22, true), 2);
assert.equal(wav.getUint32(24, true), 48000);
assert.throws(() => core.mixTracks([{buffer: {...mono, duration: 31}}]), /30 Sekunden/);
assert.throws(() => core.mixTracks([{buffer: mono, muted: true}]), /nicht stumme/);
assert.throws(() => core.mixTracks(Array.from({length: 5}, () => ({buffer: mono}))), /vier Spuren/);
console.log('Audio local mixdown core: mono/stereo routing, pan, gain sum, peak limit, resampling, WAV format and safety bounds PASS.');
