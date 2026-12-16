export interface BountyItem {
  id: string;
  title: string;
  reward: string;
  category: 'Code' | 'Camp' | 'Focus' | 'System';
  completed: boolean;
}

export interface CoreReadings {
  heartPercent: number; // Battery %
  boltPercent: number; // CPU Headroom (100 - cpuUsage)
  eyePercent: number; // RAM Headroom (100 - ramUsage)
  heartCritical: boolean; // Battery < 20%
}

export const INITIAL_BOUNTIES: BountyItem[] = [
  {
    id: 'bounty-1',
    title: 'Wire Tauri v2 click-through interactive rects',
    reward: '+12 Honor',
    category: 'Code',
    completed: false,
  },
  {
    id: 'bounty-2',
    title: 'Profile Intel Iris Xe GPU frame pacing under 16ms',
    reward: '+15 Honor',
    category: 'System',
    completed: false,
  },
  {
    id: 'bounty-3',
    title: 'Complete one 25-minute Dead Eye deep-work session',
    reward: '+18 Honor',
    category: 'Focus',
    completed: false,
  },
  {
    id: 'bounty-4',
    title: 'Trim background startup daemons before camp departure',
    reward: '+10 Honor',
    category: 'Camp',
    completed: false,
  },
  {
    id: 'bounty-5',
    title: 'Audit deckle-edge SVG masks at 125% DPI scaling',
    reward: '+12 Honor',
    category: 'Code',
    completed: true,
  },
];

export function computeCoreReadings(telemetry: {
  batteryPercent: number;
  cpuUsage: number;
  ramUsage: number;
}): CoreReadings {
  const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
  const heartPercent = clamp(telemetry.batteryPercent);
  const boltPercent = clamp(100 - telemetry.cpuUsage);
  const eyePercent = clamp(100 - telemetry.ramUsage);

  return {
    heartPercent,
    boltPercent,
    eyePercent,
    heartCritical: heartPercent < 20,
  };
}

export function advanceHonor(currentHonor: number, delta: number): number {
  if (!Number.isFinite(currentHonor)) return 50;
  return Math.max(0, Math.min(100, Math.round(currentHonor + delta)));
}

export function getHonorTitle(honor: number): string {
  if (honor >= 85) return 'High Plains Legend';
  if (honor >= 65) return 'Honorable Trailhand';
  if (honor >= 45) return 'Steady Outrider';
  if (honor >= 25) return 'Restless Drifter';
  return 'Notorious Outlaw';
}

export function formatTimerMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export interface CoresCornerZoneConfig {
  triggerWidth?: number;
  triggerHeight?: number;
  keepOpenWidth?: number;
  keepOpenHeight?: number;
}

/**
 * Determines whether a viewport pointer coordinate (x, y) should reveal or keep
 * open the bottom-left Cores & Honor HUD without a blocking DOM hit-area.
 * Uses hysteresis so entering requires moving into the lower-left corner while
 * moving onto the revealed HUD keeps it visible until the pointer leaves.
 */
export function isCursorInCoresCorner(
  x: number,
  y: number,
  viewportWidth: number,
  viewportHeight: number,
  currentlyOpen: boolean,
  config: CoresCornerZoneConfig = {},
): boolean {
  if (
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    !Number.isFinite(viewportWidth) ||
    !Number.isFinite(viewportHeight) ||
    viewportWidth <= 0 ||
    viewportHeight <= 0
  ) {
    return false;
  }
  if (x < 0 || y < 0 || x > viewportWidth || y > viewportHeight) {
    return false;
  }

  const triggerW = Math.min(config.triggerWidth ?? 130, viewportWidth * 0.35);
  const triggerH = Math.min(config.triggerHeight ?? 110, viewportHeight * 0.3);
  const keepW = Math.min(config.keepOpenWidth ?? 275, viewportWidth * 0.65);
  const keepH = Math.min(config.keepOpenHeight ?? 300, viewportHeight * 0.65);

  const zoneW = currentlyOpen ? keepW : triggerW;
  const zoneH = currentlyOpen ? keepH : triggerH;

  return x <= zoneW && y >= viewportHeight - zoneH;
}

export interface HomeScreenContext {
  activeStation: string | null;
  ledgerOpen: boolean;
  wheelOpen: boolean;
  deadEyeActive: boolean;
  windowFocused: boolean;
  documentVisible: boolean;
}

/**
 * Returns true only when the user is on the unobstructed Camp Home Screen
 * inside the active, focused window so the corner cursor trigger never fires
 * over open drawers, journals, overlays, or other desktop windows.
 */
export function isCampHomeScreenActive(ctx: HomeScreenContext): boolean {
  return (
    ctx.windowFocused &&
    ctx.documentVisible &&
    ctx.activeStation === null &&
    !ctx.ledgerOpen &&
    !ctx.wheelOpen &&
    !ctx.deadEyeActive
  );
}

export interface InkSparklineResult {
  strokePath: string;
  areaPath: string;
  lastPoint: { x: number; y: number } | null;
}

export interface InkSparklineOptions {
  autoScale?: boolean;
  minSpan?: number;
}

/**
 * Generates hand-inked fountain-pen SVG stroke + soft sepia wash area + live nib point
 * across a fixed viewBox (width x height) from an array of 0..100 values.
 */
export function computeInkSparkline(
  values: number[],
  width: number,
  height: number,
  padding = 4,
  options: InkSparklineOptions = {},
): InkSparklineResult {
  if (values.length === 0) {
    return { strokePath: '', areaPath: '', lastPoint: null };
  }

  const usableW = Math.max(1, width - padding * 2);
  const usableH = Math.max(1, height - padding * 2);

  let domainMin = 0;
  let domainMax = 100;

  if (options.autoScale) {
    const minSpan = options.minSpan ?? 24;
    const clampedVals = values.map((v) => Math.max(0, Math.min(100, v)));
    const rawMin = Math.min(...clampedVals);
    const rawMax = Math.max(...clampedVals);
    const mid = (rawMin + rawMax) / 2;
    const halfSpan = Math.max((rawMax - rawMin) / 2 + 5, minSpan / 2);
    domainMin = Math.max(0, mid - halfSpan);
    domainMax = Math.min(100, mid + halfSpan);
    if (domainMax - domainMin < minSpan) {
      if (domainMin === 0) {
        domainMax = Math.min(100, minSpan);
      } else if (domainMax === 100) {
        domainMin = Math.max(0, 100 - minSpan);
      }
    }
  }

  const span = Math.max(1, domainMax - domainMin);
  const points = values.map((raw, idx) => {
    const clamped = Math.max(domainMin, Math.min(domainMax, raw));
    const norm = (clamped - domainMin) / span;
    const x =
      values.length === 1
        ? padding
        : padding + (idx / (values.length - 1)) * usableW;
    // Subtle organic fountain-pen micro-variation deterministic by index
    const jitter = Math.sin(idx * 2.3) * 0.45;
    const y = padding + (1 - norm) * usableH + jitter;
    return { x, y };
  });

  const strokePath = points
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');

  const first = points[0];
  const last = points[points.length - 1];
  const baselineY = (height - padding).toFixed(1);
  const areaPath = `${strokePath} L ${last.x.toFixed(1)} ${baselineY} L ${first.x.toFixed(1)} ${baselineY} Z`;

  return { strokePath, areaPath, lastPoint: last };
}

/**
 * Generates an SVG polyline path styled like a hand-inked fountain-pen stroke
 * across a fixed viewBox (width x height) from an array of 0..100 values.
 */
export function buildInkSparklinePath(
  values: number[],
  width: number,
  height: number,
  padding = 4,
): string {
  return computeInkSparkline(values, width, height, padding).strokePath;
}
