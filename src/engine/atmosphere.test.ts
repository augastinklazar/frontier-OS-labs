import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeStormFromLoad,
  evaluateAtmosphere,
  formatHourClock,
  getPeriodForHour,
  normalizeHour,
} from './atmosphere';
import { createSpring2D, expDamp, stepSpring2D } from './spring';

test('getPeriodForHour maps all four Frontier time-of-day periods accurately', () => {
  assert.equal(getPeriodForHour(5.0), 'Valentine Dawn');
  assert.equal(getPeriodForHour(7.9), 'Valentine Dawn');
  assert.equal(getPeriodForHour(8.0), 'Heartlands Noon');
  assert.equal(getPeriodForHour(13.5), 'Heartlands Noon');
  assert.equal(getPeriodForHour(17.0), 'New Austin Dusk');
  assert.equal(getPeriodForHour(19.9), 'New Austin Dusk');
  assert.equal(getPeriodForHour(20.0), 'Campfire Night');
  assert.equal(getPeriodForHour(0.0), 'Campfire Night');
  assert.equal(getPeriodForHour(4.99), 'Campfire Night');
});

test('normalizeHour and formatHourClock wrap 24h inputs cleanly', () => {
  assert.equal(normalizeHour(24), 0);
  assert.equal(normalizeHour(-1), 23);
  assert.equal(formatHourClock(6.5), '06:30');
  assert.equal(formatHourClock(18.75), '18:45');
  assert.equal(formatHourClock(0), '00:00');
});

test('evaluateAtmosphere produces vivid dusk crimson/amber and night starfield', () => {
  const dusk = evaluateAtmosphere(18.5, 10);
  assert.equal(dusk.period, 'New Austin Dusk');
  // Horizon red channel should dominate blue at New Austin Dusk (#B81D24)
  assert.ok(dusk.skyHorizon[0] > 0.65);
  assert.ok(dusk.skyHorizon[0] > dusk.skyHorizon[2] * 3);

  const night = evaluateAtmosphere(23.5, 10);
  assert.equal(night.period, 'Campfire Night');
  assert.ok(night.starOpacity > 0.8);
  assert.ok(night.milkyWayOpacity > 0.7);
  assert.ok(night.campfireGlowStrength > 0.9);

  const noon = evaluateAtmosphere(13.0, 10);
  assert.equal(noon.period, 'Heartlands Noon');
  assert.equal(noon.starOpacity, 0);
  assert.ok(noon.skyZenith[2] > noon.skyZenith[0]); // Cerulean blue sky
});

test('computeStormFromLoad activates storm intensity above 65% CPU load', () => {
  const calm = computeStormFromLoad(30);
  const threshold = computeStormFromLoad(65);
  const storm = computeStormFromLoad(90);

  assert.equal(calm.stormIntensity, 0);
  assert.equal(threshold.stormIntensity, 0);
  assert.ok(storm.stormIntensity > 0.7);
  assert.ok(storm.windSpeed > calm.windSpeed * 2.5);
  assert.ok(storm.emberTurbulence > calm.emberTurbulence * 2.5);
});

test('stepSpring2D smoothly converges toward target without exploding on large dt', () => {
  const spring = createSpring2D(0, 0);
  for (let i = 0; i < 120; i++) {
    stepSpring2D(spring, 1.0, -0.5, 0.016);
  }
  assert.ok(Math.abs(spring.x - 1.0) < 0.01);
  assert.ok(Math.abs(spring.y - -0.5) < 0.01);

  const damped = expDamp(0, 10, 8, 0.5);
  assert.ok(damped > 5 && damped < 10);
});
