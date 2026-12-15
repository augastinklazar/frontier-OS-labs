import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseAudioArray,
  parseCurrentTrack,
  parseLivelyProperty,
  parsePlaybackChanged,
  parseSystemInformation,
} from './livelyBridge';

test('parseSystemInformation handles JSON strings and object payloads', () => {
  const jsonPayload = JSON.stringify({
    CurrentCpu: 78.4,
    CurrentGpu3D: 54.2,
    TotalRam: 8192,
    CurrentRamAvail: 2048,
  });

  const parsed = parseSystemInformation(jsonPayload);
  assert.equal(parsed.cpuLoad, 78.4);
  assert.equal(parsed.gpuLoad, 54.2);
  assert.equal(parsed.effectiveLoad, 78.4);
  assert.equal(parsed.ramUsedPercent, 75);

  const objPayload = parseSystemInformation({ CurrentCpu: 22, CurrentGpu3D: 88 });
  assert.equal(objPayload.effectiveLoad, 88);
});

test('parseAudioArray extracts low-frequency bass energy from bands 0..12', () => {
  const silent = new Array(128).fill(0);
  assert.equal(parseAudioArray(silent), 0);

  const highOnly = new Array(128).fill(0);
  for (let i = 30; i < 128; i++) highOnly[i] = 1.0;
  assert.equal(parseAudioArray(highOnly), 0);

  const bassHeavy = new Array(128).fill(0);
  for (let i = 0; i <= 12; i++) bassHeavy[i] = 0.6;
  const energy = parseAudioArray(bassHeavy);
  assert.ok(energy > 0.7 && energy <= 1.0);
});

test('parseCurrentTrack parses valid media and auto-hides cleanly on null/empty', () => {
  assert.equal(parseCurrentTrack(null), null);
  assert.equal(parseCurrentTrack('null'), null);
  assert.equal(parseCurrentTrack(''), null);
  assert.equal(parseCurrentTrack(JSON.stringify({ Title: '', Artist: '' })), null);

  const track = parseCurrentTrack(
    JSON.stringify({
      Title: 'Unshaken',
      Artist: "D'Angelo",
      AlbumTitle: 'The Music of Red Dead Redemption 2',
    }),
  );
  assert.deepEqual(track, {
    title: 'Unshaken',
    artist: "D'Angelo",
    album: 'The Music of Red Dead Redemption 2',
  });
});

test('parsePlaybackChanged handles paused and resumed states', () => {
  assert.equal(parsePlaybackChanged({ IsPaused: true }), true);
  assert.equal(parsePlaybackChanged(JSON.stringify({ IsPaused: false })), false);
  assert.equal(parsePlaybackChanged(null), false);
});

test('parseLivelyProperty maps LivelyProperties.json fields cleanly', () => {
  assert.deepEqual(parseLivelyProperty('fpsCap', 0), { fpsCap: 60 });
  assert.deepEqual(parseLivelyProperty('fpsCap', 1), { fpsCap: 30 });
  assert.deepEqual(parseLivelyProperty('filmGrain', false), { filmGrain: false });
  assert.deepEqual(parseLivelyProperty('timeOverrideEnabled', true), {
    timeOverrideEnabled: true,
  });
  assert.deepEqual(parseLivelyProperty('timeOverrideHour', 19.25), {
    timeOverrideHour: 19.25,
  });
  assert.deepEqual(parseLivelyProperty('campfireEcoMode', true), {
    campfireEcoMode: true,
  });
});
