import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cycleRingIndex,
  describeAnnularWedge,
  getSectorCentroid,
  resolveWheelSector,
  WHEEL_RINGS,
} from './wheelMath';
import { filterFuzzyItems, fuzzyScore } from './fuzzySearch';
import {
  advanceHonor,
  buildInkSparklinePath,
  computeCoreReadings,
  computeInkSparkline,
  formatTimerMMSS,
  getHonorTitle,
} from './frontierState';
import { MockShellBridge } from '../bridge/shellBridge';

test('resolveWheelSector respects center dead-zone and maps 8 radial sectors clockwise from 12 oclock', () => {
  // Inside dead zone -> null
  assert.equal(resolveWheelSector(0, 0, 56), null);
  assert.equal(resolveWheelSector(30, 30, 56), null);

  // 12 o'clock (top) -> sector 0
  assert.equal(resolveWheelSector(0, -120, 56), 0);
  // 1:30 (top-right) -> sector 1
  assert.equal(resolveWheelSector(90, -90, 56), 1);
  // 3 o'clock (right) -> sector 2
  assert.equal(resolveWheelSector(120, 0, 56), 2);
  // 6 o'clock (bottom) -> sector 4
  assert.equal(resolveWheelSector(0, 120, 56), 4);
  // 9 o'clock (left) -> sector 6
  assert.equal(resolveWheelSector(-120, 0, 56), 6);
  // 10:30 (top-left) -> sector 7
  assert.equal(resolveWheelSector(-90, -90, 56), 7);
});

test('cycleRingIndex wraps cleanly across Arsenal, Camp, and Provisions', () => {
  assert.equal(WHEEL_RINGS.length, 3);
  assert.equal(cycleRingIndex(0, 1), 1);
  assert.equal(cycleRingIndex(2, 1), 0);
  assert.equal(cycleRingIndex(0, -1), 2);
});

test('describeAnnularWedge and getSectorCentroid generate valid geometry', () => {
  const path = describeAnnularWedge(220, 220, 74, 195, 0);
  assert.ok(path.startsWith('M '));
  assert.ok(path.endsWith('Z'));

  const topCentroid = getSectorCentroid(220, 220, 140, 0);
  assert.ok(Math.abs(topCentroid.x - 220) < 0.01);
  assert.ok(Math.abs(topCentroid.y - 80) < 0.01);
});

test('fuzzyScore and filterFuzzyItems rank word-boundary and consecutive matches accurately', () => {
  assert.equal(fuzzyScore('xyz', 'Antigravity'), null);
  const exactStart = fuzzyScore('dead', 'Dead Eye Focus');
  const scattered = fuzzyScore('dead', 'Download Eagle Archive Data');
  assert.ok(exactStart !== null && scattered !== null && exactStart > scattered);

  const items = [
    { name: 'Spotify Phonograph' },
    { name: 'Settings Control' },
    { name: 'Antigravity IDE' },
  ];
  const filtered = filterFuzzyItems(items, 'anti', (i) => i.name);
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].name, 'Antigravity IDE');
});

test('computeCoreReadings computes headroom and flags critical Heart core below 20%', () => {
  const healthy = computeCoreReadings({ batteryPercent: 82, cpuUsage: 25, ramUsage: 55 });
  assert.deepEqual(healthy, {
    heartPercent: 82,
    boltPercent: 75,
    eyePercent: 45,
    heartCritical: false,
  });

  const low = computeCoreReadings({ batteryPercent: 14, cpuUsage: 40, ramUsage: 60 });
  assert.equal(low.heartCritical, true);
  assert.equal(low.heartPercent, 14);
});

test('advanceHonor, getHonorTitle, formatTimerMMSS, and buildInkSparklinePath behave deterministically', () => {
  assert.equal(advanceHonor(95, 12), 100);
  assert.equal(advanceHonor(5, -20), 0);
  assert.equal(getHonorTitle(90), 'High Plains Legend');
  assert.equal(formatTimerMMSS(1500), '25:00');
  assert.equal(formatTimerMMSS(65), '01:05');

  const spark = buildInkSparklinePath([10, 50, 90], 200, 48);
  assert.ok(spark.startsWith('M '));
  assert.equal(spark.split(' L ').length, 3);

  const auto = computeInkSparkline([42, 46, 44, 51], 360, 64, 6, { autoScale: true, minSpan: 22 });
  assert.ok(auto.areaPath.endsWith('Z'));
  assert.ok(auto.lastPoint !== null && Math.abs(auto.lastPoint.x - 354) < 0.1);
});

test('MockShellBridge executes actions, toggles low battery, and records interactive rects', async () => {
  const bridge = new MockShellBridge(false);
  const events: string[] = [];
  const unsub = bridge.onHostEvent((e) => events.push(e.type));

  const res = await bridge.executeAction('launch:terminal');
  assert.equal(res.ok, true);
  assert.ok(events.includes('toast'));

  bridge.setForceLowBattery(true);
  const telemetry = await bridge.getTelemetry();
  assert.equal(telemetry.batteryPercent, 12);

  bridge.reportInteractiveRects([{ id: 'cores', x: 20, y: 800, width: 180, height: 90 }]);
  assert.equal(bridge.getLastReportedRects().length, 1);

  unsub();
  bridge.dispose();
});
