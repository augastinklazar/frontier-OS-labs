import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAMP_STATIONS,
  computeSequentialLanterns,
  evaluateCampAtmosphere,
  formatClock24,
  projectImageToViewportPercent,
  resolveCampPhase,
} from './campClock';
import { MockCampBridge } from '../bridge/campBridge';

test('resolveCampPhase maps all 5 real-time local clock windows accurately', () => {
  assert.equal(resolveCampPhase(5.0), 'dawn');
  assert.equal(resolveCampPhase(6.25), 'dawn');
  assert.equal(resolveCampPhase(7.49), 'dawn');

  assert.equal(resolveCampPhase(7.5), 'day');
  assert.equal(resolveCampPhase(12.0), 'day');
  assert.equal(resolveCampPhase(16.49), 'day');

  assert.equal(resolveCampPhase(16.5), 'dusk');
  assert.equal(resolveCampPhase(18.0), 'dusk');
  assert.equal(resolveCampPhase(18.99), 'dusk');

  assert.equal(resolveCampPhase(19.0), 'evening');
  assert.equal(resolveCampPhase(21.0), 'evening');
  assert.equal(resolveCampPhase(22.49), 'evening');

  assert.equal(resolveCampPhase(22.5), 'midnight');
  assert.equal(resolveCampPhase(0.5), 'midnight');
  assert.equal(resolveCampPhase(4.99), 'midnight');
});

test('computeSequentialLanterns ignites table, tent, and pavilion lanterns one by one during Dusk', () => {
  // Midday: all off
  const noon = computeSequentialLanterns(12.0);
  assert.equal(noon.table, 0);
  assert.equal(noon.tent, 0);
  assert.equal(noon.pavilion, 0);

  // Early dusk (17:05): table lantern lit first, tent & pavilion still dark
  const earlyDusk = computeSequentialLanterns(17.08);
  assert.ok(earlyDusk.table > 0.6);
  assert.equal(earlyDusk.tent, 0);
  assert.equal(earlyDusk.pavilion, 0);

  // Mid dusk (17:45): table & tent lit, pavilion still dark
  const midDusk = computeSequentialLanterns(17.75);
  assert.equal(midDusk.table, 1);
  assert.equal(midDusk.tent, 1);
  assert.equal(midDusk.pavilion, 0);

  // Late dusk / Evening (19:15): all lanterns glowing
  const evening = computeSequentialLanterns(19.25);
  assert.equal(evening.table, 1);
  assert.equal(evening.tent, 1);
  assert.equal(evening.pavilion, 1);
  assert.equal(evening.corner, 1);
});

test('evaluateCampAtmosphere produces strong Dawn god-rays, Dusk crimson, and Midnight stars/moonlight', () => {
  const dawn = evaluateCampAtmosphere(6.25);
  assert.equal(dawn.phase, 'dawn');
  assert.ok(dawn.godRayIntensity > 0.8);
  assert.ok(dawn.mistIntensity > 0.7);

  const dusk = evaluateCampAtmosphere(17.75);
  assert.equal(dusk.phase, 'dusk');
  assert.ok(dusk.duskCrimson > 0.8);

  const midnight = evaluateCampAtmosphere(0.5);
  assert.equal(midnight.phase, 'midnight');
  assert.ok(midnight.starVisibility > 0.85);
  assert.ok(midnight.moonlight > 0.8);
  assert.equal(midnight.godRayIntensity, 0);
});

test('projectImageToViewportPercent keeps all 6 stations within bounds and preserves exact 16:9 mapping', () => {
  assert.equal(CAMP_STATIONS.length, 6);
  assert.equal(formatClock24(6.25), '06:15');

  const exact = projectImageToViewportPercent(0.5, 0.5, 1920, 1080);
  assert.equal(exact.xPct, 50);
  assert.equal(exact.yPct, 50);

  for (const s of CAMP_STATIONS) {
    const pos = projectImageToViewportPercent(s.imgX, s.imgY, 1440, 900);
    assert.ok(pos.xPct >= 3 && pos.xPct <= 97);
    assert.ok(pos.yPct >= 6 && pos.yPct <= 94);
  }
});

test('MockCampBridge serves vaults, recent files, git repos, bookmarks, media transport, and power modes', async () => {
  const bridge = new MockCampBridge(false);
  const events: string[] = [];
  const unsub = bridge.onHostEvent((e) => events.push(e.type));

  const vaults = await bridge.getPinnedVaults();
  const files = await bridge.getRecentFiles();
  const repos = await bridge.getGitRepos();
  const bookmarks = await bridge.getBookmarks();
  assert.ok(vaults.length >= 4);
  assert.ok(files.length >= 5);
  assert.ok(repos.length >= 4);
  assert.ok(bookmarks.length >= 4);

  const track1 = await bridge.getMediaState();
  const track2 = await bridge.controlMedia('next');
  assert.notEqual(track1.id, track2.id);

  await bridge.setPowerMode('eco-30');
  const tel = await bridge.getSystemTelemetry();
  assert.equal(tel.ecoFpsCap, 30);

  const res = await bridge.openUrl('github.com/augastinklazar/frontier-os');
  assert.equal(res.ok, true);
  assert.ok(events.includes('toast'));

  unsub();
  bridge.dispose();
});
