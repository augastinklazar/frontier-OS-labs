export type RGB = [number, number, number];

export type FrontierPeriod =
  | 'Valentine Dawn'
  | 'Heartlands Noon'
  | 'New Austin Dusk'
  | 'Campfire Night';

export interface AtmosphereState {
  hour: number;
  period: FrontierPeriod;
  skyZenith: RGB;
  skyMid: RGB;
  skyHorizon: RGB;
  skyLower: RGB;
  sunColor: RGB;
  sunPos: [number, number]; // Normalized screen coords (x: 0..1, y: 0..1)
  sunIntensity: number;
  starOpacity: number;
  milkyWayOpacity: number;
  mistColor: RGB;
  mistDensity: number;
  cloudTint: RGB;
  cloudShadow: RGB;
  cloudCoverage: number;
  ridgeFarColor: RGB;
  ridgeMidFarColor: RGB;
  ridgeMidNearColor: RGB;
  ridgeForeColor: RGB;
  rimSunColor: RGB;
  campfireGlowStrength: number;
  ambientDarkness: number; // 0 = bright day, 1 = deep night
  stormIntensity: number; // 0..1 derived from CPU/GPU load > 65%
  windSpeed: number;
  emberTurbulence: number;
}

interface PaletteKeyframe {
  hour: number;
  skyZenith: RGB;
  skyMid: RGB;
  skyHorizon: RGB;
  skyLower: RGB;
  sunColor: RGB;
  sunIntensity: number;
  starOpacity: number;
  milkyWayOpacity: number;
  mistColor: RGB;
  mistDensity: number;
  cloudTint: RGB;
  cloudShadow: RGB;
  ridgeFarColor: RGB;
  ridgeMidFarColor: RGB;
  ridgeMidNearColor: RGB;
  ridgeForeColor: RGB;
  rimSunColor: RGB;
  campfireGlowStrength: number;
  ambientDarkness: number;
}

export function hexToRgb(hex: string): RGB {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [
    ((num >> 16) & 255) / 255,
    ((num >> 8) & 255) / 255,
    (num & 255) / 255,
  ];
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function lerpRgb(a: RGB, b: RGB, t: number): RGB {
  return [
    lerp(a[0], b[0], t),
    lerp(a[1], b[1], t),
    lerp(a[2], b[2], t),
  ];
}

const KEYFRAMES: PaletteKeyframe[] = [
  // 00:00 — Deep Campfire Night (#11100E ink black sky, silver starlight)
  {
    hour: 0.0,
    skyZenith: hexToRgb('#0C0C0D'),
    skyMid: hexToRgb('#11100E'),
    skyHorizon: hexToRgb('#1C222B'),
    skyLower: hexToRgb('#15171A'),
    sunColor: hexToRgb('#C8D6E8'),
    sunIntensity: 0.22,
    starOpacity: 1.0,
    milkyWayOpacity: 0.85,
    mistColor: hexToRgb('#242D38'),
    mistDensity: 0.42,
    cloudTint: hexToRgb('#2A313D'),
    cloudShadow: hexToRgb('#111216'),
    ridgeFarColor: hexToRgb('#181E26'),
    ridgeMidFarColor: hexToRgb('#14171D'),
    ridgeMidNearColor: hexToRgb('#111112'),
    ridgeForeColor: hexToRgb('#0B0A09'),
    rimSunColor: hexToRgb('#5A6E88'),
    campfireGlowStrength: 1.0,
    ambientDarkness: 0.95,
  },
  // 04:30 — Pre-dawn ink blue
  {
    hour: 4.5,
    skyZenith: hexToRgb('#10131C'),
    skyMid: hexToRgb('#1A2033'),
    skyHorizon: hexToRgb('#31344A'),
    skyLower: hexToRgb('#222129'),
    sunColor: hexToRgb('#D6A48E'),
    sunIntensity: 0.28,
    starOpacity: 0.85,
    milkyWayOpacity: 0.55,
    mistColor: hexToRgb('#3A435C'),
    mistDensity: 0.55,
    cloudTint: hexToRgb('#49475E'),
    cloudShadow: hexToRgb('#1A1C28'),
    ridgeFarColor: hexToRgb('#23293A'),
    ridgeMidFarColor: hexToRgb('#1B1F2B'),
    ridgeMidNearColor: hexToRgb('#14151B'),
    ridgeForeColor: hexToRgb('#0D0C0B'),
    rimSunColor: hexToRgb('#8D7888'),
    campfireGlowStrength: 0.94,
    ambientDarkness: 0.85,
  },
  // 06:30 — Valentine Dawn (Indigo-to-peach mist, cool morning fog)
  {
    hour: 6.5,
    skyZenith: hexToRgb('#253152'),
    skyMid: hexToRgb('#645B7A'),
    skyHorizon: hexToRgb('#E6A078'),
    skyLower: hexToRgb('#F2C59B'),
    sunColor: hexToRgb('#FFD9B3'),
    sunIntensity: 0.82,
    starOpacity: 0.08,
    milkyWayOpacity: 0.0,
    mistColor: hexToRgb('#B4B7CC'),
    mistDensity: 0.78,
    cloudTint: hexToRgb('#F0B38F'),
    cloudShadow: hexToRgb('#595670'),
    ridgeFarColor: hexToRgb('#676E87'),
    ridgeMidFarColor: hexToRgb('#464B5E'),
    ridgeMidNearColor: hexToRgb('#2D303A'),
    ridgeForeColor: hexToRgb('#181615'),
    rimSunColor: hexToRgb('#F3BC91'),
    campfireGlowStrength: 0.58,
    ambientDarkness: 0.35,
  },
  // 08:30 — Early Heartlands Morning
  {
    hour: 8.5,
    skyZenith: hexToRgb('#2A5F94'),
    skyMid: hexToRgb('#649AC2'),
    skyHorizon: hexToRgb('#DEC8A8'),
    skyLower: hexToRgb('#ECDAC0'),
    sunColor: hexToRgb('#FFF2D6'),
    sunIntensity: 0.9,
    starOpacity: 0.0,
    milkyWayOpacity: 0.0,
    mistColor: hexToRgb('#D6CCB9'),
    mistDensity: 0.52,
    cloudTint: hexToRgb('#F5EEDF'),
    cloudShadow: hexToRgb('#8A9BAE'),
    ridgeFarColor: hexToRgb('#7B90A6'),
    ridgeMidFarColor: hexToRgb('#55656E'),
    ridgeMidNearColor: hexToRgb('#353F3A'),
    ridgeForeColor: hexToRgb('#1F201B'),
    rimSunColor: hexToRgb('#F2D8AC'),
    campfireGlowStrength: 0.32,
    ambientDarkness: 0.12,
  },
  // 13:00 — Heartlands Noon (Crisp cerulean sky, warm golden haze)
  {
    hour: 13.0,
    skyZenith: hexToRgb('#225C96'),
    skyMid: hexToRgb('#5E9AC9'),
    skyHorizon: hexToRgb('#DFCCA8'),
    skyLower: hexToRgb('#EBD9B5'),
    sunColor: hexToRgb('#FFF8E3'),
    sunIntensity: 0.96,
    starOpacity: 0.0,
    milkyWayOpacity: 0.0,
    mistColor: hexToRgb('#DDD0B4'),
    mistDensity: 0.44,
    cloudTint: hexToRgb('#FAF4E8'),
    cloudShadow: hexToRgb('#8C9DB0'),
    ridgeFarColor: hexToRgb('#7C91A1'),
    ridgeMidFarColor: hexToRgb('#596566'),
    ridgeMidNearColor: hexToRgb('#3A4136'),
    ridgeForeColor: hexToRgb('#211E18'),
    rimSunColor: hexToRgb('#F5E2B8'),
    campfireGlowStrength: 0.25,
    ambientDarkness: 0.05,
  },
  // 16:30 — Late Golden Afternoon
  {
    hour: 16.5,
    skyZenith: hexToRgb('#2C5278'),
    skyMid: hexToRgb('#7E8794'),
    skyHorizon: hexToRgb('#D99B5E'),
    skyLower: hexToRgb('#E6B274'),
    sunColor: hexToRgb('#FFD699'),
    sunIntensity: 0.92,
    starOpacity: 0.0,
    milkyWayOpacity: 0.0,
    mistColor: hexToRgb('#CCA47A'),
    mistDensity: 0.5,
    cloudTint: hexToRgb('#F0BE84'),
    cloudShadow: hexToRgb('#6E5B5A'),
    ridgeFarColor: hexToRgb('#7D6963'),
    ridgeMidFarColor: hexToRgb('#57443D'),
    ridgeMidNearColor: hexToRgb('#362A24'),
    ridgeForeColor: hexToRgb('#1C1511'),
    rimSunColor: hexToRgb('#E8A65D'),
    campfireGlowStrength: 0.45,
    ambientDarkness: 0.2,
  },
  // 18:30 — New Austin Dusk (Deep crimson #B81D24 & burnt amber #A86E32 horizon)
  {
    hour: 18.5,
    skyZenith: hexToRgb('#21131C'),
    skyMid: hexToRgb('#6E1B24'),
    skyHorizon: hexToRgb('#B81D24'),
    skyLower: hexToRgb('#A86E32'),
    sunColor: hexToRgb('#F29C4B'),
    sunIntensity: 0.88,
    starOpacity: 0.14,
    milkyWayOpacity: 0.05,
    mistColor: hexToRgb('#994C33'),
    mistDensity: 0.62,
    cloudTint: hexToRgb('#D4563B'),
    cloudShadow: hexToRgb('#3A161E'),
    ridgeFarColor: hexToRgb('#5B272B'),
    ridgeMidFarColor: hexToRgb('#3B1D1F'),
    ridgeMidNearColor: hexToRgb('#241414'),
    ridgeForeColor: hexToRgb('#120C0A'),
    rimSunColor: hexToRgb('#D97E3B'),
    campfireGlowStrength: 0.82,
    ambientDarkness: 0.58,
  },
  // 20:15 — Twilight Settling into Campfire Night
  {
    hour: 20.25,
    skyZenith: hexToRgb('#11100E'),
    skyMid: hexToRgb('#1A171C'),
    skyHorizon: hexToRgb('#3B2222'),
    skyLower: hexToRgb('#291A16'),
    sunColor: hexToRgb('#A86E32'),
    sunIntensity: 0.25,
    starOpacity: 0.78,
    milkyWayOpacity: 0.52,
    mistColor: hexToRgb('#2E2629'),
    mistDensity: 0.48,
    cloudTint: hexToRgb('#472E2E'),
    cloudShadow: hexToRgb('#141112'),
    ridgeFarColor: hexToRgb('#231C20'),
    ridgeMidFarColor: hexToRgb('#1A1517'),
    ridgeMidNearColor: hexToRgb('#131110'),
    ridgeForeColor: hexToRgb('#0C0B0A'),
    rimSunColor: hexToRgb('#7D533C'),
    campfireGlowStrength: 0.96,
    ambientDarkness: 0.88,
  },
  // 24:00 — Wrap back to 00:00
  {
    hour: 24.0,
    skyZenith: hexToRgb('#0C0C0D'),
    skyMid: hexToRgb('#11100E'),
    skyHorizon: hexToRgb('#1C222B'),
    skyLower: hexToRgb('#15171A'),
    sunColor: hexToRgb('#C8D6E8'),
    sunIntensity: 0.22,
    starOpacity: 1.0,
    milkyWayOpacity: 0.85,
    mistColor: hexToRgb('#242D38'),
    mistDensity: 0.42,
    cloudTint: hexToRgb('#2A313D'),
    cloudShadow: hexToRgb('#111216'),
    ridgeFarColor: hexToRgb('#181E26'),
    ridgeMidFarColor: hexToRgb('#14171D'),
    ridgeMidNearColor: hexToRgb('#111112'),
    ridgeForeColor: hexToRgb('#0B0A09'),
    rimSunColor: hexToRgb('#5A6E88'),
    campfireGlowStrength: 1.0,
    ambientDarkness: 0.95,
  },
];

export function normalizeHour(hour: number): number {
  if (!Number.isFinite(hour)) return 0;
  const mod = hour % 24;
  return mod < 0 ? mod + 24 : mod;
}

export function getPeriodForHour(hour: number): FrontierPeriod {
  const h = normalizeHour(hour);
  if (h >= 5 && h < 8) return 'Valentine Dawn';
  if (h >= 8 && h < 17) return 'Heartlands Noon';
  if (h >= 17 && h < 20) return 'New Austin Dusk';
  return 'Campfire Night';
}

export function formatHourClock(hour: number): string {
  const h = normalizeHour(hour);
  const wholeHours = Math.floor(h);
  const minutes = Math.floor((h - wholeHours) * 60);
  return `${String(wholeHours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function getLocalClockHour(date: Date = new Date()): number {
  return date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600;
}

/**
 * Computes normalized storm intensity (0..1) from CPU/GPU load percentage (0..100).
 * Threshold starts at > 65% as specified in the FrontierOS Lively integration spec.
 */
export function computeStormFromLoad(cpuLoadPercent: number): {
  stormIntensity: number;
  windSpeed: number;
  emberTurbulence: number;
} {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(cpuLoadPercent) ? cpuLoadPercent : 0));
  const stormIntensity = smoothstep(65, 96, clamped);
  // Base calm breeze scales gently up to 65%, then surges during frontier storm load
  const baseWind = 0.28 + (Math.min(clamped, 65) / 65) * 0.22;
  const windSpeed = baseWind + stormIntensity * 1.45;
  const emberTurbulence = 0.25 + (clamped / 100) * 0.35 + stormIntensity * 1.35;
  return { stormIntensity, windSpeed, emberTurbulence };
}

/**
 * Computes sun or moon position across the sky dome in normalized screen coordinates.
 */
function computeCelestialPos(hour: number): [number, number] {
  const h = normalizeHour(hour);
  if (h >= 5.2 && h <= 19.8) {
    // Daytime sun arc from lower-left (east) across upper sky to lower-right-center (west)
    const t = (h - 5.2) / (19.8 - 5.2);
    const x = lerp(0.18, 0.78, t);
    const arc = Math.sin(t * Math.PI);
    const y = 0.34 + arc * 0.44;
    return [x, y];
  }
  // Nighttime subtle moon arc
  const nightElapsed = h >= 19.8 ? h - 19.8 : h + (24 - 19.8);
  const nightDuration = 24 - 19.8 + 5.2;
  const t = nightElapsed / nightDuration;
  const x = lerp(0.24, 0.74, t);
  const y = 0.58 + Math.sin(t * Math.PI) * 0.22;
  return [x, y];
}

export function evaluateAtmosphere(hourInput: number, cpuLoadPercent: number = 15): AtmosphereState {
  const hour = normalizeHour(hourInput);
  const period = getPeriodForHour(hour);

  // Locate surrounding keyframes
  let k0 = KEYFRAMES[0];
  let k1 = KEYFRAMES[KEYFRAMES.length - 1];
  for (let i = 0; i < KEYFRAMES.length - 1; i++) {
    if (hour >= KEYFRAMES[i].hour && hour <= KEYFRAMES[i + 1].hour) {
      k0 = KEYFRAMES[i];
      k1 = KEYFRAMES[i + 1];
      break;
    }
  }

  const span = Math.max(0.0001, k1.hour - k0.hour);
  const rawT = Math.max(0, Math.min(1, (hour - k0.hour) / span));
  const t = rawT * rawT * (3 - 2 * rawT); // smooth cubic easing between keyframes

  const { stormIntensity, windSpeed, emberTurbulence } = computeStormFromLoad(cpuLoadPercent);

  // Storm overcast darkens and cools the upper sky and boosts cloud coverage
  const stormSkyDark: RGB = hexToRgb('#161A21');
  const stormHorizon: RGB = hexToRgb('#3D383A');
  const stormCloudDark: RGB = hexToRgb('#1B1D24');

  const skyZenith = lerpRgb(lerpRgb(k0.skyZenith, k1.skyZenith, t), stormSkyDark, stormIntensity * 0.65);
  const skyMid = lerpRgb(lerpRgb(k0.skyMid, k1.skyMid, t), stormSkyDark, stormIntensity * 0.55);
  const skyHorizon = lerpRgb(lerpRgb(k0.skyHorizon, k1.skyHorizon, t), stormHorizon, stormIntensity * 0.45);
  const skyLower = lerpRgb(lerpRgb(k0.skyLower, k1.skyLower, t), stormHorizon, stormIntensity * 0.35);

  const cloudTint = lerpRgb(lerpRgb(k0.cloudTint, k1.cloudTint, t), hexToRgb('#595A66'), stormIntensity * 0.6);
  const cloudShadow = lerpRgb(lerpRgb(k0.cloudShadow, k1.cloudShadow, t), stormCloudDark, stormIntensity * 0.7);
  const cloudCoverage = Math.min(1.0, 0.36 + stormIntensity * 0.56);

  const starOpacity = lerp(k0.starOpacity, k1.starOpacity, t) * (1 - stormIntensity * 0.78);
  const milkyWayOpacity = lerp(k0.milkyWayOpacity, k1.milkyWayOpacity, t) * (1 - stormIntensity * 0.85);
  const sunIntensity = lerp(k0.sunIntensity, k1.sunIntensity, t) * (1 - stormIntensity * 0.55);

  return {
    hour,
    period,
    skyZenith,
    skyMid,
    skyHorizon,
    skyLower,
    sunColor: lerpRgb(k0.sunColor, k1.sunColor, t),
    sunPos: computeCelestialPos(hour),
    sunIntensity,
    starOpacity,
    milkyWayOpacity,
    mistColor: lerpRgb(lerpRgb(k0.mistColor, k1.mistColor, t), hexToRgb('#363B45'), stormIntensity * 0.45),
    mistDensity: Math.min(1.0, lerp(k0.mistDensity, k1.mistDensity, t) + stormIntensity * 0.18),
    cloudTint,
    cloudShadow,
    cloudCoverage,
    ridgeFarColor: lerpRgb(k0.ridgeFarColor, k1.ridgeFarColor, t),
    ridgeMidFarColor: lerpRgb(k0.ridgeMidFarColor, k1.ridgeMidFarColor, t),
    ridgeMidNearColor: lerpRgb(k0.ridgeMidNearColor, k1.ridgeMidNearColor, t),
    ridgeForeColor: lerpRgb(k0.ridgeForeColor, k1.ridgeForeColor, t),
    rimSunColor: lerpRgb(k0.rimSunColor, k1.rimSunColor, t),
    campfireGlowStrength: Math.min(1.0, lerp(k0.campfireGlowStrength, k1.campfireGlowStrength, t) + stormIntensity * 0.15),
    ambientDarkness: Math.min(1.0, lerp(k0.ambientDarkness, k1.ambientDarkness, t) + stormIntensity * 0.2),
    stormIntensity,
    windSpeed,
    emberTurbulence,
  };
}
