export interface ShellTelemetry {
  cpuUsage: number; // 0..100 %
  ramUsage: number; // 0..100 %
  ramUsedGb: number; // out of 8 GB target laptop
  ramTotalGb: number;
  batteryPercent: number; // 0..100 %
  batteryCharging: boolean;
  networkMbps: number; // 0..100 normalized for sparkline
  gpuFrameMs: number; // simulated Intel Iris Xe frame time
  history: {
    cpu: number[];
    ram: number[];
    battery: number[];
    network: number[];
  };
}

export interface InteractiveRect {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ActionResult {
  ok: boolean;
  actionId: string;
  message: string;
}

export type HostEvent =
  | {
      type: 'toast';
      id: string;
      kicker: string;
      title: string;
      detail: string;
      tone?: 'brass' | 'crimson' | 'parchment';
    }
  | {
      type: 'telemetry';
      telemetry: ShellTelemetry;
    }
  | {
      type: 'focusAssistChanged';
      enabled: boolean;
    };

export interface ShellBridge {
  getTelemetry(): Promise<ShellTelemetry>;
  executeAction(actionId: string, payload?: Record<string, unknown>): Promise<ActionResult>;
  setFocusAssist(enabled: boolean): Promise<void>;
  reportInteractiveRects(rects: InteractiveRect[]): void;
  onHostEvent(listener: (event: HostEvent) => void): () => void;
}

const SAMPLE_TELEGRAMS: Array<{
  kicker: string;
  title: string;
  detail: string;
  tone: 'brass' | 'crimson' | 'parchment';
}> = [
  {
    kicker: 'NEW TELEGRAM',
    title: 'Valentine Dispatch · Pull Request Approved',
    detail: 'frontier-os/tauri-overlay passed Intel Iris Xe frame-time checks.',
    tone: 'brass',
  },
  {
    kicker: 'BOUNTY UPDATED',
    title: 'Nightly Build Ready at Saint Denis',
    detail: 'All 42 shell contract specs green · Ready to ride.',
    tone: 'parchment',
  },
  {
    kicker: 'NEW TELEGRAM',
    title: 'Camp Sync Completed',
    detail: 'Synced 3 workspaces across studio-lab and main.',
    tone: 'brass',
  },
  {
    kicker: 'SYSTEM NOTICE',
    title: 'Thermal Guard Nominal',
    detail: 'Intel Iris Xe memory footprint steady at 38 MB.',
    tone: 'crimson',
  },
];

const ACTION_LABELS: Record<string, { kicker: string; title: string; detail: string }> = {
  'launch:antigravity': {
    kicker: 'ARSENAL DRAWN',
    title: 'Antigravity IDE',
    detail: 'Workspace session focused on FrontierOS.',
  },
  'launch:browser': {
    kicker: 'ARSENAL DRAWN',
    title: 'Frontier Browser',
    detail: 'Opened clean dispatch window.',
  },
  'launch:terminal': {
    kicker: 'ARSENAL DRAWN',
    title: 'Frontier Terminal',
    detail: 'Attached to PowerShell 7 / Tauri CLI shell.',
  },
  'launch:files': {
    kicker: 'ARSENAL DRAWN',
    title: 'Saddlebag Files',
    detail: 'Opened workspace directory explorer.',
  },
  'launch:spotify': {
    kicker: 'ARSENAL DRAWN',
    title: 'Campfire Phonograph',
    detail: 'Resumed acoustic frontier playlist.',
  },
  'launch:notes': {
    kicker: 'ARSENAL DRAWN',
    title: 'Field Journal',
    detail: 'Opened daily markdown ledger.',
  },
  'launch:obs': {
    kicker: 'ARSENAL DRAWN',
    title: 'OBS Cinema Rig',
    detail: 'Capture scene armed at 60 FPS NV12.',
  },
  'launch:settings': {
    kicker: 'ARSENAL DRAWN',
    title: 'FrontierOS Settings',
    detail: 'Opened system preferences panel.',
  },
  'system:eco-mode': {
    kicker: 'PROVISIONS',
    title: 'Iris Xe Eco Mode Toggled',
    detail: 'Background polling relaxed to preserve battery.',
  },
  'system:lock': {
    kicker: 'PROVISIONS',
    title: 'Workstation Lock Requested',
    detail: 'Preview mode intercepted OS lock screen.',
  },
  'system:sleep': {
    kicker: 'PROVISIONS',
    title: 'Camp Rest (Sleep)',
    detail: 'Preview mode simulated suspend-to-RAM.',
  },
  'system:screenshot': {
    kicker: 'PROVISIONS',
    title: 'Frontier Plate Captured',
    detail: 'Saved lossless PNG to Captures/FrontierOS.',
  },
  'system:display': {
    kicker: 'PROVISIONS',
    title: 'Display Profile Cycled',
    detail: 'Switched to Warm Lantern Night-Shift gamma.',
  },
  'system:kill-switch': {
    kicker: 'PROVISIONS',
    title: 'Kill Switch Executed',
    detail: 'Reclaimed 1.2 GB RAM from idle background tabs.',
  },
};

export function isOverlayMode(): boolean {
  if (typeof window === 'undefined') return false;
  return /[?&]mode=overlay(?:&|$)/.test(window.location.search);
}

/**
 * Production-ready mock host bridge simulating live 8 GB / Intel Iris Xe Windows 11
 * telemetry, toast dispatch, focus assist, and Tauri v2 interactive hit-test regions.
 */
export class MockShellBridge implements ShellBridge {
  private listeners = new Set<(event: HostEvent) => void>();
  private timer: number | null = null;
  private forceLowBattery = false;
  private focusAssist = false;
  private telegramCursor = 0;
  private lastReportedRects: InteractiveRect[] = [];

  private telemetry: ShellTelemetry = {
    cpuUsage: 24,
    ramUsage: 54,
    ramUsedGb: 4.3,
    ramTotalGb: 8.0,
    batteryPercent: 82,
    batteryCharging: false,
    networkMbps: 34,
    gpuFrameMs: 8.4,
    history: {
      cpu: [18, 22, 26, 21, 29, 24, 20, 25, 31, 27, 23, 24, 28, 25, 22, 26, 24, 21, 23, 24],
      ram: [52, 53, 53, 54, 55, 54, 54, 55, 56, 55, 54, 54, 53, 54, 55, 54, 54, 54, 54, 54],
      battery: [86, 86, 85, 85, 85, 84, 84, 84, 84, 83, 83, 83, 83, 83, 82, 82, 82, 82, 82, 82],
      network: [14, 22, 18, 41, 36, 29, 24, 48, 52, 33, 27, 21, 35, 39, 28, 24, 31, 37, 30, 34],
    },
  };

  constructor(autoTick = true) {
    if (autoTick && typeof window !== 'undefined') {
      this.timer = window.setInterval(() => this.sampleNextTick(), 1500);
    }
  }

  private emit(event: HostEvent): void {
    this.listeners.forEach((fn) => fn(event));
  }

  private pushHistory(arr: number[], nextVal: number, maxLen = 20): number[] {
    const copy = arr.length >= maxLen ? arr.slice(arr.length - maxLen + 1) : arr.slice();
    copy.push(Math.round(nextVal));
    return copy;
  }

  public sampleNextTick(): ShellTelemetry {
    const cpuDelta = (Math.random() - 0.48) * 10;
    const targetCpu = this.focusAssist ? 16 : 26;
    const cpu = Math.max(6, Math.min(88, this.telemetry.cpuUsage * 0.72 + targetCpu * 0.28 + cpuDelta));

    const ramDelta = (Math.random() - 0.5) * 3.2;
    const ram = Math.max(36, Math.min(84, this.telemetry.ramUsage + ramDelta));

    const netDelta = (Math.random() - 0.46) * 24;
    const net = Math.max(4, Math.min(96, this.telemetry.networkMbps * 0.65 + 24 * 0.35 + netDelta));

    const battery = this.forceLowBattery
      ? 12
      : Math.max(22, Math.min(100, this.telemetry.batteryPercent - (Math.random() > 0.85 ? 1 : 0)));

    this.telemetry = {
      cpuUsage: Math.round(cpu),
      ramUsage: Math.round(ram),
      ramUsedGb: Number(((ram / 100) * this.telemetry.ramTotalGb).toFixed(1)),
      ramTotalGb: 8.0,
      batteryPercent: Math.round(battery),
      batteryCharging: false,
      networkMbps: Math.round(net),
      gpuFrameMs: Number((6.8 + (cpu / 100) * 5.2).toFixed(1)),
      history: {
        cpu: this.pushHistory(this.telemetry.history.cpu, cpu),
        ram: this.pushHistory(this.telemetry.history.ram, ram),
        battery: this.pushHistory(this.telemetry.history.battery, battery),
        network: this.pushHistory(this.telemetry.history.network, net),
      },
    };

    this.emit({ type: 'telemetry', telemetry: this.telemetry });
    return this.telemetry;
  }

  public setForceLowBattery(low: boolean): void {
    this.forceLowBattery = low;
    const battery = low ? 12 : 82;
    this.telemetry = {
      ...this.telemetry,
      batteryPercent: battery,
      history: {
        ...this.telemetry.history,
        battery: this.pushHistory(this.telemetry.history.battery, battery),
      },
    };
    this.emit({ type: 'telemetry', telemetry: this.telemetry });

    if (low) {
      this.emit({
        type: 'toast',
        id: `low-bat-${Date.now()}`,
        kicker: 'CRITICAL CORE',
        title: 'Heart Core Low · 12% Battery',
        detail: 'Connect camp power or enable Iris Xe Eco Mode.',
        tone: 'crimson',
      });
    }
  }

  public triggerMockTelegram(custom?: {
    kicker: string;
    title: string;
    detail: string;
    tone?: 'brass' | 'crimson' | 'parchment';
  }): void {
    const template = custom ?? SAMPLE_TELEGRAMS[this.telegramCursor % SAMPLE_TELEGRAMS.length];
    if (!custom) this.telegramCursor += 1;

    this.emit({
      type: 'toast',
      id: `tg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kicker: template.kicker,
      title: template.title,
      detail: template.detail,
      tone: template.tone ?? 'brass',
    });
  }

  public getLastReportedRects(): InteractiveRect[] {
    return this.lastReportedRects;
  }

  public async getTelemetry(): Promise<ShellTelemetry> {
    return this.telemetry;
  }

  public async executeAction(
    actionId: string,
    payload?: Record<string, unknown>,
  ): Promise<ActionResult> {
    const preset = ACTION_LABELS[actionId];
    if (preset) {
      this.triggerMockTelegram({
        kicker: preset.kicker,
        title: preset.title,
        detail: preset.detail,
        tone: actionId === 'system:kill-switch' ? 'crimson' : 'brass',
      });
      return { ok: true, actionId, message: preset.title };
    }

    if (actionId.startsWith('workspace:')) {
      const repo = actionId.replace('workspace:', '');
      this.triggerMockTelegram({
        kicker: 'CAMP WORKSPACE',
        title: `Opened ${repo}`,
        detail: String(payload?.subtitle ?? 'Attached editor and git terminal.'),
        tone: 'parchment',
      });
      return { ok: true, actionId, message: `Opened ${repo}` };
    }

    if (actionId === 'system:kill-switch') {
      this.telemetry = {
        ...this.telemetry,
        ramUsage: Math.max(32, this.telemetry.ramUsage - 14),
      };
      this.emit({ type: 'telemetry', telemetry: this.telemetry });
    }

    const fallbackTitle = String(payload?.label ?? actionId);
    this.triggerMockTelegram({
      kicker: 'FRONTIER ACTION',
      title: fallbackTitle,
      detail: 'Dispatched cleanly via ShellBridge.',
      tone: 'brass',
    });
    return { ok: true, actionId, message: fallbackTitle };
  }

  public async setFocusAssist(enabled: boolean): Promise<void> {
    this.focusAssist = enabled;
    this.emit({ type: 'focusAssistChanged', enabled });
  }

  public reportInteractiveRects(rects: InteractiveRect[]): void {
    this.lastReportedRects = rects;
    // In production Tauri v2 WebView2, invoke('set_interactive_rects', { rects })
    const tauriWindow =
      typeof window !== 'undefined'
        ? (window as unknown as {
            __TAURI_INTERNALS__?: { invoke?: (cmd: string, args: unknown) => Promise<unknown> };
          })
        : null;
    if (tauriWindow?.__TAURI_INTERNALS__?.invoke) {
      tauriWindow.__TAURI_INTERNALS__.invoke('set_interactive_rects', { rects }).catch(() => {});
    }
  }

  public onHostEvent(listener: (event: HostEvent) => void): () => void {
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
