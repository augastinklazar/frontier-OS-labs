export type CampTimePhase = 'dawn' | 'day' | 'dusk' | 'evening' | 'midnight';

export type CampStationId = 'tent' | 'table' | 'pavilion' | 'bounty' | 'horizon' | 'watch';

export interface CampStationMeta {
  id: CampStationId;
  shortcut: string;
  objectName: string;
  title: string;
  subtitle: string;
  /** Normalized 0..1 coordinates directly on the 16:9 painted camp vista */
  imgX: number;
  imgY: number;
  /** Placement direction for the hover brass prompt relative to the pin */
  promptAlign: 'top' | 'bottom' | 'left' | 'right';
}

export interface CampAtmosphereState {
  phase: CampTimePhase;
  phaseLabel: string;
  phaseNote: string;
  hours: number;
  /** Overall scene color grading multiplier (RGB 0..1.3) */
  gradeColor: [number, number, number];
  /** Sky & upper canopy atmospheric wash */
  skyTint: [number, number, number];
  /** Exposure scalar */
  exposure: number;
  /** Color saturation scalar */
  saturation: number;
  /** Volumetric diagonal sunbeams piercing the live-oak canopy */
  godRayIntensity: number;
  /** Golden-green morning mist across the clearing */
  mistIntensity: number;
  /** Dusk crimson (#B81D24) & burnt amber (#A86E32) horizon/canopy wash */
  duskCrimson: number;
  /** Cool silver-blue moonlight rim-light on canopy & tent tops */
  moonlight: number;
  /** Twinkling midnight starfield visibility in sky opening */
  starVisibility: number;
  /** Campfire stone-pit glow pool intensity */
  campfireIntensity: number;
  /** Rising ember spark visibility */
  emberIntensity: number;
  /** Sunlit dust motes (0) vs evening fireflies (1) */
  fireflyBlend: number;
  /** Sequential kerosene lantern ignition levels (0..1) */
  lanterns: {
    table: number;
    tent: number;
    pavilion: number;
    corner: number;
  };
}

export const CAMP_IMAGE_ASPECT = 16 / 9;

/**
 * Exact spatial coordinates pinned to each painted landmark in the 16:9 camp vista.
 */
export const CAMP_STATIONS: CampStationMeta[] = [
  {
    id: 'tent',
    shortcut: '1',
    objectName: "Arthur's Tent & Brass Trunk",
    title: 'Workspace & Code Hub',
    subtitle: "Antigravity, Terminal, Git Repos & Arthur's Ledger",
    imgX: 0.195,
    imgY: 0.64,
    promptAlign: 'top',
  },
  {
    id: 'table',
    shortcut: '2',
    objectName: 'Center Table & Kerosene Lantern',
    title: 'Media & Campfire Ambience',
    subtitle: 'Now Playing & Procedural Camp Soundscape Mixer',
    imgX: 0.495,
    imgY: 0.725,
    promptAlign: 'top',
  },
  {
    id: 'pavilion',
    shortcut: '3',
    objectName: 'High-Canopy Pavilion & Supply Tarp',
    title: 'File Explorer & Satchel',
    subtitle: 'Pinned Vaults & Recent Camp Files',
    imgX: 0.79,
    imgY: 0.59,
    promptAlign: 'top',
  },
  {
    id: 'bounty',
    shortcut: '4',
    objectName: 'Oak Tree Bounty Post',
    title: 'Bounties & Telegrams',
    subtitle: 'Wax-Seal Task Ledger & Honor Dispatches',
    imgX: 0.386,
    imgY: 0.502,
    promptAlign: 'top',
  },
  {
    id: 'horizon',
    shortcut: '5',
    objectName: 'Sunlit Clearing Horizon',
    title: 'Browser & Network Telegraph',
    subtitle: 'Trail Bookmarks & Live Throughput Monitor',
    imgX: 0.565,
    imgY: 0.445,
    promptAlign: 'bottom',
  },
  {
    id: 'watch',
    shortcut: '6',
    objectName: 'Pocket Watch & Lantern Rim',
    title: 'Dead Eye & Camp Power',
    subtitle: 'Focus Timer, Eco Cap & Power Controls',
    imgX: 0.885,
    imgY: 0.865,
    promptAlign: 'left',
  },
];

export const PHASE_PRESET_HOURS: Record<CampTimePhase, number> = {
  dawn: 6.25, // 06:15 Clemens Point golden morning god-rays
  day: 11.5, // 11:30 Horseshoe Overlook sunlit clearing
  dusk: 17.75, // 17:45 Crimson & burnt amber dusk, lanterns igniting
  evening: 20.5, // 20:30 Deep indigo evening, glowing lanterns & embers
  midnight: 0.5, // 00:30 Starry ink-black sky & moonlight rim
};

export function normalizeHours(hours: number): number {
  if (!Number.isFinite(hours)) return 12;
  const mod = hours % 24;
  return mod < 0 ? mod + 24 : mod;
}

export function getLocalDecimalHours(date: Date = new Date()): number {
  return date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600;
}

export function formatClock24(hours: number): string {
  const h = normalizeHours(hours);
  const wholeHours = Math.floor(h);
  const mins = Math.floor((h - wholeHours) * 60);
  return `${String(wholeHours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

/**
 * 5-Phase Local Clock Classifier:
 * - Dawn:     05:00 - 07:30
 * - Day:      07:30 - 16:30
 * - Dusk:     16:30 - 19:00
 * - Evening:  19:00 - 22:30
 * - Midnight: 22:30 - 05:00
 */
export function resolveCampPhase(hours: number): CampTimePhase {
  const h = normalizeHours(hours);
  if (h >= 5.0 && h < 7.5) return 'dawn';
  if (h >= 7.5 && h < 16.5) return 'day';
  if (h >= 16.5 && h < 19.0) return 'dusk';
  if (h >= 19.0 && h < 22.5) return 'evening';
  return 'midnight';
}

export const PHASE_DISPLAY: Record<CampTimePhase, { label: string; note: string }> = {
  dawn: {
    label: 'Clemens Dawn',
    note: 'Golden-green morning mist & canopy sunbeams',
  },
  day: {
    label: 'Horseshoe Day',
    note: 'Crisp cerulean sky & sunlit meadow clearing',
  },
  dusk: {
    label: 'New Austin Dusk',
    note: 'Crimson-amber horizon · Kerosene lanterns igniting',
  },
  evening: {
    label: 'Campfire Evening',
    note: 'Indigo dusk · Warm lanterns & rising embers',
  },
  midnight: {
    label: 'Outlaw Midnight',
    note: 'Starry ink-black sky & cool moonlight rim',
  },
};

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(1e-5, edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

function lerp3(
  a: [number, number, number],
  b: [number, number, number],
  t: number,
): [number, number, number] {
  const k = clamp01(t);
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

interface Keyframe {
  hour: number;
  gradeColor: [number, number, number];
  skyTint: [number, number, number];
  exposure: number;
  saturation: number;
  godRayIntensity: number;
  mistIntensity: number;
  duskCrimson: number;
  moonlight: number;
  starVisibility: number;
  campfireIntensity: number;
  emberIntensity: number;
  fireflyBlend: number;
}

const ATMOSPHERE_KEYFRAMES: Keyframe[] = [
  // 00:00 Midnight (Ink-black sky, cool moonlight rim, quiet lanterns)
  {
    hour: 0.0,
    gradeColor: [0.34, 0.41, 0.56],
    skyTint: [0.06, 0.07, 0.11],
    exposure: 0.42,
    saturation: 0.58,
    godRayIntensity: 0.0,
    mistIntensity: 0.22,
    duskCrimson: 0.0,
    moonlight: 0.92,
    starVisibility: 1.0,
    campfireIntensity: 0.72,
    emberIntensity: 0.62,
    fireflyBlend: 0.95,
  },
  // 04:30 Pre-Dawn
  {
    hour: 4.5,
    gradeColor: [0.38, 0.45, 0.58],
    skyTint: [0.1, 0.13, 0.2],
    exposure: 0.48,
    saturation: 0.64,
    godRayIntensity: 0.0,
    mistIntensity: 0.44,
    duskCrimson: 0.0,
    moonlight: 0.72,
    starVisibility: 0.78,
    campfireIntensity: 0.62,
    emberIntensity: 0.45,
    fireflyBlend: 0.7,
  },
  // 06:15 Dawn (Clemens Point golden-green mist + dramatic diagonal god-rays)
  {
    hour: 6.25,
    gradeColor: [1.06, 0.99, 0.84],
    skyTint: [0.98, 0.84, 0.58],
    exposure: 0.98,
    saturation: 1.04,
    godRayIntensity: 0.96,
    mistIntensity: 0.88,
    duskCrimson: 0.12,
    moonlight: 0.0,
    starVisibility: 0.0,
    campfireIntensity: 0.25,
    emberIntensity: 0.14,
    fireflyBlend: 0.08,
  },
  // 08:30 Morning transitioning to Day
  {
    hour: 8.5,
    gradeColor: [1.02, 1.03, 0.99],
    skyTint: [0.64, 0.82, 0.98],
    exposure: 1.08,
    saturation: 1.08,
    godRayIntensity: 0.46,
    mistIntensity: 0.24,
    duskCrimson: 0.0,
    moonlight: 0.0,
    starVisibility: 0.0,
    campfireIntensity: 0.06,
    emberIntensity: 0.04,
    fireflyBlend: 0.0,
  },
  // 12:30 Midday (Horseshoe Overlook sunlit green clearing & crisp cerulean sky)
  {
    hour: 12.5,
    gradeColor: [1.0, 1.02, 1.01],
    skyTint: [0.56, 0.8, 1.0],
    exposure: 1.12,
    saturation: 1.12,
    godRayIntensity: 0.28,
    mistIntensity: 0.08,
    duskCrimson: 0.0,
    moonlight: 0.0,
    starVisibility: 0.0,
    campfireIntensity: 0.05,
    emberIntensity: 0.03,
    fireflyBlend: 0.0,
  },
  // 16:15 Late Afternoon warm golden light
  {
    hour: 16.25,
    gradeColor: [1.08, 0.95, 0.78],
    skyTint: [0.95, 0.74, 0.48],
    exposure: 1.02,
    saturation: 1.08,
    godRayIntensity: 0.52,
    mistIntensity: 0.18,
    duskCrimson: 0.22,
    moonlight: 0.0,
    starVisibility: 0.0,
    campfireIntensity: 0.16,
    emberIntensity: 0.12,
    fireflyBlend: 0.05,
  },
  // 17:45 Dusk (Deep crimson #B81D24 & burnt amber #A86E32)
  {
    hour: 17.75,
    gradeColor: [1.05, 0.64, 0.48],
    skyTint: [0.76, 0.22, 0.17],
    exposure: 0.78,
    saturation: 1.14,
    godRayIntensity: 0.34,
    mistIntensity: 0.32,
    duskCrimson: 0.95,
    moonlight: 0.06,
    starVisibility: 0.1,
    campfireIntensity: 0.68,
    emberIntensity: 0.56,
    fireflyBlend: 0.42,
  },
  // 20:15 Evening (Deep indigo sky, warm glowing lanterns + crackling campfire)
  {
    hour: 20.25,
    gradeColor: [0.46, 0.47, 0.64],
    skyTint: [0.12, 0.14, 0.28],
    exposure: 0.54,
    saturation: 0.82,
    godRayIntensity: 0.0,
    mistIntensity: 0.26,
    duskCrimson: 0.16,
    moonlight: 0.46,
    starVisibility: 0.65,
    campfireIntensity: 1.0,
    emberIntensity: 1.0,
    fireflyBlend: 0.92,
  },
  // 23:00 Midnight
  {
    hour: 23.0,
    gradeColor: [0.34, 0.41, 0.56],
    skyTint: [0.06, 0.07, 0.11],
    exposure: 0.42,
    saturation: 0.58,
    godRayIntensity: 0.0,
    mistIntensity: 0.22,
    duskCrimson: 0.0,
    moonlight: 0.92,
    starVisibility: 1.0,
    campfireIntensity: 0.74,
    emberIntensity: 0.64,
    fireflyBlend: 0.95,
  },
  // 24:00 Wrap match to 00:00
  {
    hour: 24.0,
    gradeColor: [0.34, 0.41, 0.56],
    skyTint: [0.06, 0.07, 0.11],
    exposure: 0.42,
    saturation: 0.58,
    godRayIntensity: 0.0,
    mistIntensity: 0.22,
    duskCrimson: 0.0,
    moonlight: 0.92,
    starVisibility: 1.0,
    campfireIntensity: 0.72,
    emberIntensity: 0.62,
    fireflyBlend: 0.95,
  },
];

/**
 * Computes sequential kerosene lantern ignition (0..1):
 * During Dusk (16:30–19:00), lanterns ignite one by one:
 *  1) Center table & corner bench lantern (16:40 -> 17:10)
 *  2) Arthur's tent lantern (17:15 -> 17:45)
 *  3) High-canopy supply pavilion lantern (17:50 -> 18:25)
 * And gently extinguish sequentially at Dawn (05:45 -> 06:55).
 */
export function computeSequentialLanterns(hours: number): {
  table: number;
  tent: number;
  pavilion: number;
  corner: number;
} {
  const h = normalizeHours(hours);
  const nightEnvelope = (igniteStart: number, igniteEnd: number, snuffStart: number, snuffEnd: number) => {
    if (h >= igniteStart) {
      return smoothstep(igniteStart, igniteEnd, h);
    }
    if (h <= snuffEnd) {
      return 1 - smoothstep(snuffStart, snuffEnd, h);
    }
    return 0;
  };

  return {
    table: nightEnvelope(16.65, 17.15, 6.1, 6.75),
    corner: nightEnvelope(16.75, 17.25, 6.0, 6.65),
    tent: nightEnvelope(17.25, 17.75, 5.85, 6.45),
    pavilion: nightEnvelope(17.85, 18.4, 5.7, 6.3),
  };
}

export function evaluateCampAtmosphere(rawHours: number): CampAtmosphereState {
  const h = normalizeHours(rawHours);
  const phase = resolveCampPhase(h);
  const meta = PHASE_DISPLAY[phase];

  let prev = ATMOSPHERE_KEYFRAMES[0];
  let next = ATMOSPHERE_KEYFRAMES[ATMOSPHERE_KEYFRAMES.length - 1];

  for (let i = 0; i < ATMOSPHERE_KEYFRAMES.length - 1; i++) {
    const a = ATMOSPHERE_KEYFRAMES[i];
    const b = ATMOSPHERE_KEYFRAMES[i + 1];
    if (h >= a.hour && h <= b.hour) {
      prev = a;
      next = b;
      break;
    }
  }

  const span = Math.max(0.001, next.hour - prev.hour);
  const t = smoothstep(0, 1, (h - prev.hour) / span);

  return {
    phase,
    phaseLabel: meta.label,
    phaseNote: meta.note,
    hours: h,
    gradeColor: lerp3(prev.gradeColor, next.gradeColor, t),
    skyTint: lerp3(prev.skyTint, next.skyTint, t),
    exposure: lerp(prev.exposure, next.exposure, t),
    saturation: lerp(prev.saturation, next.saturation, t),
    godRayIntensity: lerp(prev.godRayIntensity, next.godRayIntensity, t),
    mistIntensity: lerp(prev.mistIntensity, next.mistIntensity, t),
    duskCrimson: lerp(prev.duskCrimson, next.duskCrimson, t),
    moonlight: lerp(prev.moonlight, next.moonlight, t),
    starVisibility: lerp(prev.starVisibility, next.starVisibility, t),
    campfireIntensity: lerp(prev.campfireIntensity, next.campfireIntensity, t),
    emberIntensity: lerp(prev.emberIntensity, next.emberIntensity, t),
    fireflyBlend: lerp(prev.fireflyBlend, next.fireflyBlend, t),
    lanterns: computeSequentialLanterns(h),
  };
}

/**
 * Projects a normalized image coordinate (0..1, top-left origin) into viewport percentages (0..100)
 * matching CSS object-fit: cover and our GLSL cover-UV transform exactly at any screen aspect ratio.
 */
export function projectImageToViewportPercent(
  imgX: number,
  imgY: number,
  viewportW: number,
  viewportH: number,
  imageAspect = CAMP_IMAGE_ASPECT,
): { xPct: number; yPct: number } {
  const safeW = Math.max(1, viewportW);
  const safeH = Math.max(1, viewportH);
  const viewAspect = safeW / safeH;

  let vx = imgX;
  let vy = imgY;

  if (viewAspect > imageAspect) {
    // Viewport is wider than image: crop top & bottom
    const scaleY = imageAspect / viewAspect;
    vy = (imgY - 0.5) / scaleY + 0.5;
  } else {
    // Viewport is taller than image: crop left & right
    const scaleX = viewAspect / imageAspect;
    vx = (imgX - 0.5) / scaleX + 0.5;
  }

  return {
    xPct: Math.max(3, Math.min(97, vx * 100)),
    yPct: Math.max(6, Math.min(94, vy * 100)),
  };
}
