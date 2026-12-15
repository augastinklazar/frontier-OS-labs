export interface LivelyTrackInfo {
  title: string;
  artist: string;
  album?: string;
}

export interface LivelySystemMetrics {
  cpuLoad: number; // 0..100
  gpuLoad: number; // 0..100
  effectiveLoad: number; // max(cpu, gpu) 0..100
  ramUsedPercent?: number;
}

export interface WallpaperSettings {
  fpsCap: 30 | 60;
  filmGrain: boolean;
  timeOverrideEnabled: boolean;
  timeOverrideHour: number;
  campfireEcoMode: boolean;
  parallaxStrength: number; // 0..100
}

export const DEFAULT_WALLPAPER_SETTINGS: WallpaperSettings = {
  fpsCap: 60,
  filmGrain: true,
  timeOverrideEnabled: false,
  timeOverrideHour: 18.5,
  campfireEcoMode: false,
  parallaxStrength: 65,
};

export interface LivelyBridgeCallbacks {
  onSystemInfo: (metrics: LivelySystemMetrics) => void;
  onAudioBassEnergy: (energy: number) => void;
  onCurrentTrack: (track: LivelyTrackInfo | null) => void;
  onPlaybackChanged: (isPaused: boolean) => void;
  onPropertyChange: (patch: Partial<WallpaperSettings>) => void;
  onLivelyDetected?: () => void;
}

function safeJsonParse(input: unknown): unknown {
  if (typeof input !== 'string') return input;
  const trimmed = input.trim();
  if (!trimmed || trimmed === 'null' || trimmed === 'undefined') return null;
  try {
    return JSON.parse(trimmed);
  } catch {
    return null;
  }
}

function clampPercent(val: unknown): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(100, num));
}

/**
 * Parses Lively Wallpaper's livelySystemInformation(data) payload.
 * Lively sends either a JSON string or an object with CurrentCpu / CurrentGpu3D / CurrentRamAvail.
 */
export function parseSystemInformation(data: unknown): LivelySystemMetrics {
  const parsed = safeJsonParse(data);
  if (!parsed || typeof parsed !== 'object') {
    return { cpuLoad: 0, gpuLoad: 0, effectiveLoad: 0 };
  }

  const obj = parsed as Record<string, unknown>;
  const cpuLoad = clampPercent(
    obj.CurrentCpu ?? obj.currentCpu ?? obj.cpu ?? obj.CpuLoad ?? obj.cpuLoad ?? 0,
  );
  const gpuLoad = clampPercent(
    obj.CurrentGpu3D ?? obj.currentGpu3D ?? obj.CurrentGpu ?? obj.gpu ?? obj.gpuLoad ?? 0,
  );

  let ramUsedPercent: number | undefined;
  const totalRam = Number(obj.TotalRam ?? obj.totalRam);
  const availRam = Number(obj.CurrentRamAvail ?? obj.currentRamAvail);
  if (Number.isFinite(totalRam) && totalRam > 0 && Number.isFinite(availRam)) {
    ramUsedPercent = clampPercent(((totalRam - availRam) / totalRam) * 100);
  }

  return {
    cpuLoad,
    gpuLoad,
    effectiveLoad: Math.max(cpuLoad, gpuLoad),
    ramUsedPercent,
  };
}

/**
 * Reads Lively's 128-band audio array and returns normalized low-frequency energy across bands 0..12.
 */
export function parseAudioArray(audioArray: unknown): number {
  if (!audioArray || typeof (audioArray as ArrayLike<number>).length !== 'number') {
    return 0;
  }
  const arr = audioArray as ArrayLike<number>;
  const count = Math.min(13, arr.length); // indices 0..12 inclusive
  if (count === 0) return 0;

  let weightedSum = 0;
  let weightTotal = 0;
  for (let i = 0; i < count; i++) {
    const raw = Number(arr[i]);
    const val = Number.isFinite(raw) ? Math.max(0, raw) : 0;
    // Slightly emphasize sub-bass & kick bands (0..6)
    const weight = i <= 6 ? 1.35 : 0.85;
    weightedSum += val * weight;
    weightTotal += weight;
  }

  const avg = weightTotal > 0 ? weightedSum / weightTotal : 0;
  // Normalize with gentle soft-knee curve to 0..1
  return Math.max(0, Math.min(1, avg * 1.45));
}

/**
 * Parses Lively's livelyCurrentTrack(data) payload.
 * Returns null cleanly when no track is playing or payload is empty/null.
 */
export function parseCurrentTrack(data: unknown): LivelyTrackInfo | null {
  if (data === null || data === undefined) return null;
  const parsed = safeJsonParse(data);
  if (!parsed || typeof parsed !== 'object') return null;

  const obj = parsed as Record<string, unknown>;
  const rawTitle = obj.Title ?? obj.title ?? obj.TrackTitle ?? obj.trackTitle;
  const rawArtist = obj.Artist ?? obj.artist ?? obj.AlbumArtist ?? obj.albumArtist;
  const rawAlbum = obj.AlbumTitle ?? obj.albumTitle ?? obj.Album ?? obj.album;

  const title = typeof rawTitle === 'string' ? rawTitle.trim() : '';
  const artist = typeof rawArtist === 'string' ? rawArtist.trim() : '';
  const album = typeof rawAlbum === 'string' ? rawAlbum.trim() : undefined;

  if (!title && !artist) return null;

  return {
    title: title || 'Untitled Ballad',
    artist: artist || 'Unknown Frontier Artist',
    album: album || undefined,
  };
}

/**
 * Parses Lively's livelyWallpaperPlaybackChanged(data) payload.
 */
export function parsePlaybackChanged(data: unknown): boolean {
  const parsed = safeJsonParse(data);
  if (!parsed || typeof parsed !== 'object') return false;
  const obj = parsed as Record<string, unknown>;
  return Boolean(obj.IsPaused ?? obj.isPaused ?? false);
}

/**
 * Maps LivelyProperties.json property callbacks to typed WallpaperSettings patches.
 */
export function parseLivelyProperty(name: string, val: unknown): Partial<WallpaperSettings> | null {
  switch (name) {
    case 'fpsCap': {
      // Dropdown index 0 = 60 FPS, index 1 = 30 FPS; also accept direct numeric 30/60
      if (val === 1 || val === 30 || val === '30' || String(val).includes('30')) {
        return { fpsCap: 30 };
      }
      return { fpsCap: 60 };
    }
    case 'filmGrain':
      return { filmGrain: Boolean(val) };
    case 'timeOverrideEnabled':
      return { timeOverrideEnabled: Boolean(val) };
    case 'timeOverrideHour': {
      const num = Number(val);
      if (Number.isFinite(num)) {
        return { timeOverrideHour: Math.max(0, Math.min(24, num)) };
      }
      return null;
    }
    case 'campfireEcoMode':
      return { campfireEcoMode: Boolean(val) };
    case 'parallaxStrength': {
      const num = Number(val);
      if (Number.isFinite(num)) {
        return { parallaxStrength: Math.max(0, Math.min(100, num)) };
      }
      return null;
    }
    default:
      return null;
  }
}

/**
 * Detects whether the wallpaper is running inside Lively Wallpaper's WebView host.
 * Can also be previewed in browser via ?lively=1 query parameter.
 */
export function detectLivelyEnvironment(): boolean {
  if (typeof window === 'undefined') return false;
  const search = window.location?.search ?? '';
  if (/[?&]lively=1(?:&|$)/.test(search)) return true;
  if (/[?&]studio=1(?:&|$)/.test(search)) return false;

  const win = window as unknown as Record<string, unknown>;
  const chromeObj = win.chrome as Record<string, unknown> | undefined;
  const hasWebView2 = Boolean(chromeObj && chromeObj.webview);
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const hasLivelyUA = /Lively/i.test(ua);
  const hasCefSharp = Boolean(win.CefSharp);

  return hasWebView2 || hasLivelyUA || hasCefSharp;
}

declare global {
  interface Window {
    livelySystemInformation?: (data: unknown) => void;
    livelyAudioListener?: (audioArray: number[]) => void;
    livelyCurrentTrack?: (data: unknown) => void;
    livelyWallpaperPlaybackChanged?: (data: unknown) => void;
    livelyPropertyListener?: (name: string, val: unknown) => void;
  }
}

/**
 * Registers the standard Lively Wallpaper global hooks on `window` and returns an unbind cleanup.
 */
export function bindLivelyGlobalHooks(callbacks: LivelyBridgeCallbacks): () => void {
  if (typeof window === 'undefined') return () => {};

  const prevSys = window.livelySystemInformation;
  const prevAudio = window.livelyAudioListener;
  const prevTrack = window.livelyCurrentTrack;
  const prevPlayback = window.livelyWallpaperPlaybackChanged;
  const prevProp = window.livelyPropertyListener;

  window.livelySystemInformation = (data: unknown) => {
    callbacks.onSystemInfo(parseSystemInformation(data));
  };

  window.livelyAudioListener = (audioArray: number[]) => {
    callbacks.onAudioBassEnergy(parseAudioArray(audioArray));
  };

  window.livelyCurrentTrack = (data: unknown) => {
    callbacks.onCurrentTrack(parseCurrentTrack(data));
  };

  window.livelyWallpaperPlaybackChanged = (data: unknown) => {
    callbacks.onPlaybackChanged(parsePlaybackChanged(data));
  };

  window.livelyPropertyListener = (name: string, val: unknown) => {
    callbacks.onLivelyDetected?.();
    const patch = parseLivelyProperty(name, val);
    if (patch) callbacks.onPropertyChange(patch);
  };

  return () => {
    window.livelySystemInformation = prevSys;
    window.livelyAudioListener = prevAudio;
    window.livelyCurrentTrack = prevTrack;
    window.livelyWallpaperPlaybackChanged = prevPlayback;
    window.livelyPropertyListener = prevProp;
  };
}
