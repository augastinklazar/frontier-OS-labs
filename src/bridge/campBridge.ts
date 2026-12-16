export interface CampTelemetry {
  cpuUsage: number;
  ramUsage: number;
  ramUsedGb: number;
  ramTotalGb: number;
  batteryPercent: number;
  batteryCharging: boolean;
  networkMbps: number;
  pingMs: number;
  gpuFrameMs: number;
  vramMb: number;
  ecoFpsCap: 30 | 60;
  history: {
    cpu: number[];
    ram: number[];
    battery: number[];
    network: number[];
  };
}

export interface CampVault {
  id: string;
  name: string;
  path: string;
  itemCount: number;
  category: string;
}

export interface CampRecentFile {
  id: string;
  name: string;
  path: string;
  vault: string;
  modified: string;
  size: string;
  kind: 'code' | 'doc' | 'shader' | 'config' | 'media';
}

export interface CampMediaTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  durationSec: number;
  elapsedSec: number;
  playing: boolean;
}

export interface CampGitRepo {
  id: string;
  name: string;
  branch: string;
  status: string;
  path: string;
  stack: string;
}

export interface CampBookmark {
  id: string;
  title: string;
  url: string;
  domain: string;
  category: string;
}

export interface CampHostEvent {
  type: 'telemetry' | 'media' | 'toast';
  payload: Record<string, unknown>;
}

export type CampPowerAction = 'eco-30' | 'eco-60' | 'lock' | 'sleep' | 'mute';

/**
 * Production Host Contract for FrontierOS v2.0.
 * In Tauri v2 + Rust FrontierShell, implement this interface over `invoke()` & `listen()`.
 */
export interface CampBridge {
  getSystemTelemetry(): Promise<CampTelemetry>;
  launchApp(appId: string, args?: Record<string, unknown>): Promise<{ ok: boolean; message: string }>;
  openPath(path: string): Promise<{ ok: boolean; message: string }>;
  openUrl(url: string): Promise<{ ok: boolean; message: string }>;
  getPinnedVaults(): Promise<CampVault[]>;
  getRecentFiles(): Promise<CampRecentFile[]>;
  getGitRepos(): Promise<CampGitRepo[]>;
  getBookmarks(): Promise<CampBookmark[]>;
  getMediaState(): Promise<CampMediaTrack>;
  controlMedia(cmd: 'toggle' | 'next' | 'prev'): Promise<CampMediaTrack>;
  setPowerMode(action: CampPowerAction): Promise<{ ok: boolean; message: string }>;
  onHostEvent(listener: (event: CampHostEvent) => void): () => void;
}

const TRACK_LIBRARY: Omit<CampMediaTrack, 'elapsedSec' | 'playing'>[] = [
  {
    id: 'trk-1',
    title: 'See The Fire In Your Eyes',
    artist: 'Mountain Hymn Ensemble',
    album: 'Clemens Point Sessions',
    durationSec: 214,
  },
  {
    id: 'trk-2',
    title: 'Horseshoe Overlook Dawn',
    artist: 'Woody Jackson · Frontier Score',
    album: 'Heartlands Suite',
    durationSec: 248,
  },
  {
    id: 'trk-3',
    title: 'Tabletop Lantern & Pine',
    artist: 'New Austin Acoustic Trio',
    album: 'Campfire Field Tapes',
    durationSec: 196,
  },
];

const PINNED_VAULTS: CampVault[] = [
  { id: 'v-1', name: 'FrontierOS Monorepo', path: 'C:\\Dev\\frontier-os', itemCount: 48, category: 'Workspace' },
  { id: 'v-2', name: 'Tauri Rust Shell', path: 'C:\\Dev\\frontier-os\\src-tauri', itemCount: 19, category: 'Native IPC' },
  { id: 'v-3', name: 'GLSL Atmosphere Pack', path: 'C:\\Dev\\frontier-os\\shaders', itemCount: 12, category: 'Shaders' },
  { id: 'v-4', name: 'Camp Field Notes', path: 'C:\\Users\\Arthur\\Documents\\Ledger', itemCount: 34, category: 'Journal' },
];

const RECENT_FILES: CampRecentFile[] = [
  { id: 'f-1', name: 'camp_atmosphere.glsl', path: 'C:\\Dev\\frontier-os\\shaders\\camp_atmosphere.glsl', vault: 'GLSL Atmosphere Pack', modified: '4m ago', size: '9.4 KB', kind: 'shader' },
  { id: 'f-2', name: 'shell_bridge.rs', path: 'C:\\Dev\\frontier-os\\src-tauri\\src\\shell_bridge.rs', vault: 'Tauri Rust Shell', modified: '18m ago', size: '14.2 KB', kind: 'code' },
  { id: 'f-3', name: 'tauri.conf.json', path: 'C:\\Dev\\frontier-os\\src-tauri\\tauri.conf.json', vault: 'Tauri Rust Shell', modified: '42m ago', size: '3.1 KB', kind: 'config' },
  { id: 'f-4', name: 'clemens_point_notes.md', path: 'C:\\Users\\Arthur\\Documents\\Ledger\\clemens_point_notes.md', vault: 'Camp Field Notes', modified: '2h ago', size: '6.8 KB', kind: 'doc' },
  { id: 'f-5', name: 'iris_xe_frame_budget.md', path: 'C:\\Dev\\frontier-os\\docs\\iris_xe_frame_budget.md', vault: 'FrontierOS Monorepo', modified: 'Yesterday', size: '11.5 KB', kind: 'doc' },
  { id: 'f-6', name: 'foley_ambience_bus.ts', path: 'C:\\Dev\\frontier-os\\src\\audio\\campAmbience.ts', vault: 'FrontierOS Monorepo', modified: 'Yesterday', size: '8.7 KB', kind: 'code' },
];

const GIT_REPOS: CampGitRepo[] = [
  { id: 'repo-1', name: 'frontier-os', branch: 'main', status: '2 staged · clean build', path: 'C:\\Dev\\frontier-os', stack: 'Tauri v2 · Rust · React 19' },
  { id: 'repo-2', name: 'living-camp-v2', branch: 'feat/camp-2.5d', status: 'Active branch · 60fps', path: 'C:\\Dev\\frontier-os\\apps\\living-camp', stack: 'Three.js · GLSL · Web Audio' },
  { id: 'repo-3', name: 'frontier-shell-hud', branch: 'release/v1.4', status: 'Up to date with origin', path: 'C:\\Dev\\frontier-os\\apps\\frontier-shell', stack: 'SVG · Transparent WebView2' },
  { id: 'repo-4', name: 'lively-wallpaper', branch: 'studio-lab', status: 'Synced · < 60MB VRAM', path: 'C:\\Dev\\frontier-os\\apps\\frontier-wallpaper', stack: 'Lively API · GLSL Sky' },
];

const BOOKMARKS: CampBookmark[] = [
  { id: 'bm-1', title: 'FrontierOS Repository', url: 'https://github.com/augastinklazar/frontier-os', domain: 'github.com', category: 'Code' },
  { id: 'bm-2', title: 'Tauri v2 Window Transparency', url: 'https://v2.tauri.app/reference/config/', domain: 'v2.tauri.app', category: 'Docs' },
  { id: 'bm-3', title: 'Three.js ShaderMaterial Reference', url: 'https://threejs.org/docs/#api/en/materials/ShaderMaterial', domain: 'threejs.org', category: 'Graphics' },
  { id: 'bm-4', title: 'Web Audio API Synthesis Guide', url: 'https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API', domain: 'developer.mozilla.org', category: 'Audio' },
  { id: 'bm-5', title: 'Lively Wallpaper Scripting API', url: 'https://github.com/rocksdanister/lively/wiki/Web-Guide-IV-:-Interaction', domain: 'github.com', category: 'Desktop' },
];

export function isDesktopMode(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  const mode = params.get('mode');
  return mode === 'desktop' || mode === 'overlay';
}

export class MockCampBridge implements CampBridge {
  private listeners = new Set<(event: CampHostEvent) => void>();
  private timer: number | null = null;
  private tickCount = 0;

  private cpuOverride: number | null = null;
  private forceLowBattery = false;
  private ecoFpsCap: 30 | 60 = 60;

  private trackIdx = 0;
  private mediaState: CampMediaTrack = {
    ...TRACK_LIBRARY[0],
    elapsedSec: 64,
    playing: true,
  };

  private telemetry: CampTelemetry = {
    cpuUsage: 24,
    ramUsage: 54,
    ramUsedGb: 4.3,
    ramTotalGb: 8.0,
    batteryPercent: 84,
    batteryCharging: false,
    networkMbps: 32,
    pingMs: 18,
    gpuFrameMs: 8.2,
    vramMb: 44,
    ecoFpsCap: 60,
    history: {
      cpu: [21, 26, 23, 29, 25, 22, 27, 24, 21, 25, 24, 23],
      ram: [52, 53, 53, 54, 55, 54, 53, 54, 55, 54, 54, 54],
      battery: [86, 86, 85, 85, 85, 85, 84, 84, 84, 84, 84, 84],
      network: [18, 29, 24, 41, 36, 22, 31, 38, 27, 34, 30, 32],
    },
  };

  constructor(autoTick = true) {
    if (autoTick && typeof window !== 'undefined') {
      this.timer = window.setInterval(() => this.stepTick(), 1500);
    }
  }

  private emit(event: CampHostEvent): void {
    this.listeners.forEach((fn) => fn(event));
  }

  public setCpuOverride(value: number | null): void {
    this.cpuOverride = value === null ? null : Math.max(0, Math.min(100, Math.round(value)));
    this.stepTick();
  }

  public setForceLowBattery(low: boolean): void {
    this.forceLowBattery = low;
    this.stepTick();
  }

  private stepTick(): void {
    this.tickCount += 1;
    const t = this.tickCount;
    const baseCpu =
      this.cpuOverride !== null
        ? this.cpuOverride
        : Math.round(24 + Math.sin(t * 0.65) * 9 + Math.cos(t * 1.3) * 4);
    const cpu = Math.max(5, Math.min(98, baseCpu));
    const ram = Math.max(38, Math.min(89, Math.round(54 + Math.sin(t * 0.35) * 3)));
    const battery = this.forceLowBattery ? 12 : Math.max(24, Math.min(100, 84 - Math.floor(t / 50)));
    const network = Math.max(4, Math.min(96, Math.round(30 + Math.sin(t * 0.9) * 14 + Math.cos(t * 1.6) * 8)));
    const pingMs = Math.max(9, Math.round(17 + Math.sin(t * 0.7) * 5));
    const gpuFrameMs = Number((this.ecoFpsCap === 30 ? 11.4 : 7.8 + (cpu / 100) * 3.4).toFixed(1));
    const vramMb = Math.round(42 + (this.ecoFpsCap === 60 ? 3 : 0) + Math.sin(t * 0.4) * 2);

    this.telemetry = {
      cpuUsage: cpu,
      ramUsage: ram,
      ramUsedGb: Number(((ram / 100) * 8.0).toFixed(1)),
      ramTotalGb: 8.0,
      batteryPercent: battery,
      batteryCharging: false,
      networkMbps: network,
      pingMs,
      gpuFrameMs,
      vramMb,
      ecoFpsCap: this.ecoFpsCap,
      history: {
        cpu: [...this.telemetry.history.cpu.slice(1), cpu],
        ram: [...this.telemetry.history.ram.slice(1), ram],
        battery: [...this.telemetry.history.battery.slice(1), battery],
        network: [...this.telemetry.history.network.slice(1), network],
      },
    };

    if (this.mediaState.playing) {
      const nextElapsed = this.mediaState.elapsedSec + 1.5;
      if (nextElapsed >= this.mediaState.durationSec) {
        this.trackIdx = (this.trackIdx + 1) % TRACK_LIBRARY.length;
        this.mediaState = {
          ...TRACK_LIBRARY[this.trackIdx],
          elapsedSec: 0,
          playing: true,
        };
      } else {
        this.mediaState = {
          ...this.mediaState,
          elapsedSec: Math.floor(nextElapsed),
        };
      }
      this.emit({ type: 'media', payload: this.mediaState as unknown as Record<string, unknown> });
    }

    this.emit({ type: 'telemetry', payload: this.telemetry as unknown as Record<string, unknown> });
  }

  public async getSystemTelemetry(): Promise<CampTelemetry> {
    return this.telemetry;
  }

  public async launchApp(appId: string, args?: Record<string, unknown>): Promise<{ ok: boolean; message: string }> {
    const label = typeof args?.label === 'string' ? args.label : appId;
    const detail = typeof args?.detail === 'string' ? args.detail : 'Dispatched through FrontierShell IPC';
    this.emit({
      type: 'toast',
      payload: {
        kicker: 'Camp Dispatch',
        title: label,
        subtitle: detail,
        tone: 'brass',
      },
    });
    return { ok: true, message: `Launched ${label}` };
  }

  public async openPath(path: string): Promise<{ ok: boolean; message: string }> {
    const shortName = path.split(/[/\\]/).pop() ?? path;
    this.emit({
      type: 'toast',
      payload: {
        kicker: 'Satchel Opened',
        title: shortName,
        subtitle: path,
        tone: 'brass',
      },
    });
    return { ok: true, message: `Opened ${path}` };
  }

  public async openUrl(url: string): Promise<{ ok: boolean; message: string }> {
    const clean = url.startsWith('http://') || url.startsWith('https://') ? url : `https://${url}`;
    this.emit({
      type: 'toast',
      payload: {
        kicker: 'Horizon Dispatch',
        title: 'Frontier Browser',
        subtitle: clean,
        tone: 'brass',
      },
    });
    return { ok: true, message: `Opened ${clean}` };
  }

  public async getPinnedVaults(): Promise<CampVault[]> {
    return PINNED_VAULTS;
  }

  public async getRecentFiles(): Promise<CampRecentFile[]> {
    return RECENT_FILES;
  }

  public async getGitRepos(): Promise<CampGitRepo[]> {
    return GIT_REPOS;
  }

  public async getBookmarks(): Promise<CampBookmark[]> {
    return BOOKMARKS;
  }

  public async getMediaState(): Promise<CampMediaTrack> {
    return this.mediaState;
  }

  public async controlMedia(cmd: 'toggle' | 'next' | 'prev'): Promise<CampMediaTrack> {
    if (cmd === 'toggle') {
      this.mediaState = { ...this.mediaState, playing: !this.mediaState.playing };
    } else if (cmd === 'next') {
      this.trackIdx = (this.trackIdx + 1) % TRACK_LIBRARY.length;
      this.mediaState = { ...TRACK_LIBRARY[this.trackIdx], elapsedSec: 0, playing: true };
    } else if (cmd === 'prev') {
      this.trackIdx = (this.trackIdx - 1 + TRACK_LIBRARY.length) % TRACK_LIBRARY.length;
      this.mediaState = { ...TRACK_LIBRARY[this.trackIdx], elapsedSec: 0, playing: true };
    }
    this.emit({ type: 'media', payload: this.mediaState as unknown as Record<string, unknown> });
    return this.mediaState;
  }

  public async setPowerMode(action: CampPowerAction): Promise<{ ok: boolean; message: string }> {
    if (action === 'eco-30') {
      this.ecoFpsCap = 30;
      this.stepTick();
    } else if (action === 'eco-60') {
      this.ecoFpsCap = 60;
      this.stepTick();
    }

    const descriptions: Record<CampPowerAction, { title: string; subtitle: string }> = {
      'eco-30': { title: 'Eco Mode Engaged (30 FPS)', subtitle: 'Intel Iris Xe low-power pacing active' },
      'eco-60': { title: 'Performance Mode (60 FPS)', subtitle: 'Full-rate camp parallax & shaders active' },
      lock: { title: 'Camp Perimeter Locked', subtitle: 'Windows 11 lock command queued via Rust host' },
      sleep: { title: 'Resting Until Dawn', subtitle: 'System suspend queued via FrontierShell' },
      mute: { title: 'Audio State Toggled', subtitle: 'Master camp foley & ambience updated' },
    };

    this.emit({
      type: 'toast',
      payload: {
        kicker: 'Camp Power',
        title: descriptions[action].title,
        subtitle: descriptions[action].subtitle,
        tone: 'brass',
      },
    });
    return { ok: true, message: descriptions[action].title };
  }

  public onHostEvent(listener: (event: CampHostEvent) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public dispose(): void {
    if (this.timer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    this.listeners.clear();
  }
}
