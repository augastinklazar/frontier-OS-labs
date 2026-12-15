import { Settings, X, Volume2, Music, Gauge, Sparkles, Flame, Clock } from 'lucide-react';
import { formatHourClock } from '../engine/atmosphere';
import { TelemetrySnapshot } from '../engine/FrontierScene';
import { LivelyTrackInfo, WallpaperSettings } from '../lively/livelyBridge';

export const MOCK_FRONTIER_TRACKS: LivelyTrackInfo[] = [
  {
    title: 'Unshaken',
    artist: "D'Angelo",
    album: 'Red Dead Redemption II',
  },
  {
    title: "That's The Way It Is",
    artist: 'Daniel Lanois',
    album: 'Original Soundtrack',
  },
  {
    title: 'Cruel, Cruel World',
    artist: 'Willie Nelson',
    album: 'Campfire Sessions',
  },
];

interface StudioDebugDrawerProps {
  isOpen: boolean;
  onToggleOpen: () => void;
  settings: WallpaperSettings;
  onUpdateSettings: (patch: Partial<WallpaperSettings>) => void;
  cpuLoad: number;
  onCpuLoadChange: (val: number) => void;
  audioPulse: number;
  onAudioPulseChange: (val: number) => void;
  autoAudioPulse: boolean;
  onToggleAutoAudioPulse: () => void;
  currentTrack: LivelyTrackInfo | null;
  onCycleMockTrack: () => void;
  onClearTrack: () => void;
  telemetry: TelemetrySnapshot;
}

const TIME_PRESETS = [
  { label: 'Dawn', hour: 6.5 },
  { label: 'Noon', hour: 13.0 },
  { label: 'Dusk', hour: 18.5 },
  { label: 'Night', hour: 23.0 },
];

export function StudioDebugDrawer({
  isOpen,
  onToggleOpen,
  settings,
  onUpdateSettings,
  cpuLoad,
  onCpuLoadChange,
  audioPulse,
  onAudioPulseChange,
  autoAudioPulse,
  onToggleAutoAudioPulse,
  currentTrack,
  onCycleMockTrack,
  onClearTrack,
  telemetry,
}: StudioDebugDrawerProps) {
  const displayHour = settings.timeOverrideEnabled
    ? settings.timeOverrideHour
    : telemetry.activeHour;
  const isStormActive = cpuLoad > 65;

  return (
    <>
      {/* Collapsed Brass Gear Trigger (Hidden in Lively mode by parent) */}
      <button
        type="button"
        onClick={onToggleOpen}
        aria-expanded={isOpen}
        aria-controls="studio-debug-drawer"
        aria-label={isOpen ? 'Close Studio Debug Drawer' : 'Open Studio Debug Drawer'}
        title="Studio Controls (H)"
        className={`fixed bottom-5 right-5 z-30 w-10 h-10 flex items-center justify-center rounded-[3px] border border-[#C89F5D]/50 bg-[#141210]/90 text-[#C89F5D] shadow-[0_6px_20px_rgba(0,0,0,0.65)] hover:bg-[#221D17] hover:text-[#E6D9BE] hover:border-[#C89F5D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C89F5D] transition-all duration-200 cursor-pointer ${
          isOpen ? 'opacity-0 pointer-events-none scale-90' : 'opacity-85 hover:opacity-100 scale-100'
        }`}
      >
        <Settings className="w-4 h-4" />
      </button>

      {/* Collapsible Bottom Control Dock (Solid dark leather surface, zero backdrop-filter over WebGL) */}
      <section
        id="studio-debug-drawer"
        aria-label="Studio Debug Drawer"
        aria-hidden={!isOpen}
        className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-30 w-[min(920px,calc(100vw-24px))] rounded-[4px] border border-[#C89F5D]/40 bg-[#13110F]/[0.95] text-[#E6D9BE] shadow-[0_20px_48px_rgba(0,0,0,0.8)] transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          isOpen
            ? 'opacity-100 translate-y-0 pointer-events-auto'
            : 'opacity-0 translate-y-8 pointer-events-none'
        }`}
      >
        {/* Drawer Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-[#C89F5D]/20">
          <div className="flex items-center gap-3 min-w-0">
            <h2 className="font-display text-sm font-semibold tracking-[0.06em] text-[#E6D9BE] whitespace-nowrap">
              FrontierOS Studio Controls
            </h2>
            <span aria-hidden="true" className="text-[#C89F5D]/40 hidden sm:inline">
              ·
            </span>
            <span className="font-serif italic text-xs text-[#C89F5D] hidden sm:inline whitespace-nowrap">
              {telemetry.period}
            </span>
          </div>

          {/* Hardware Telemetry Readout (Static tabular mono text, zero pills or pulsing dots) */}
          <div className="flex items-center gap-4 text-xs font-mono tabular-nums text-[#C4B79E]">
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <Gauge className="w-3.5 h-3.5 text-[#C89F5D]" aria-hidden="true" />
              <span data-testid="fps-readout">{telemetry.fps} FPS</span>
            </div>
            <span aria-hidden="true" className="text-[#C89F5D]/30">
              /
            </span>
            <span className="whitespace-nowrap" data-testid="vram-readout">
              {telemetry.vramMB.toFixed(1)} MB VRAM
            </span>
            {telemetry.jsHeapMB !== null ? (
              <>
                <span aria-hidden="true" className="text-[#C89F5D]/30 hidden md:inline">
                  /
                </span>
                <span className="whitespace-nowrap hidden md:inline">
                  {telemetry.jsHeapMB.toFixed(1)} MB Heap
                </span>
              </>
            ) : null}
            <button
              type="button"
              onClick={onToggleOpen}
              aria-label="Hide Studio Debug Drawer"
              title="Collapse (H)"
              className="ml-1 w-8 h-8 flex items-center justify-center rounded-[2px] border border-[#C89F5D]/25 text-[#C89F5D] hover:bg-[#C89F5D]/15 hover:text-[#E6D9BE] focus-visible:outline-2 focus-visible:outline-[#C89F5D] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Main 3-Column Sliders & Lively Simulation Controls */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4">
          {/* 1. Time of Day Control */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="time-of-day-slider"
                className="flex items-center gap-1.5 text-xs font-serif text-[#D8CBB2]"
              >
                <Clock className="w-3.5 h-3.5 text-[#C89F5D]" aria-hidden="true" />
                <span>Time of Day</span>
              </label>
              <div className="flex items-center gap-2">
                <span
                  data-testid="time-readout"
                  className="font-mono text-xs tabular-nums text-[#E6D9BE]"
                >
                  {formatHourClock(displayHour)}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ timeOverrideEnabled: !settings.timeOverrideEnabled })
                  }
                  className={`px-2 py-0.5 text-[11px] font-mono rounded-[2px] border transition-colors whitespace-nowrap cursor-pointer ${
                    !settings.timeOverrideEnabled
                      ? 'bg-[#C89F5D] text-[#11100E] border-[#C89F5D] font-medium'
                      : 'border-[#C89F5D]/35 text-[#C4B79E] hover:text-[#E6D9BE]'
                  }`}
                >
                  {settings.timeOverrideEnabled ? 'Manual' : 'Live Clock'}
                </button>
              </div>
            </div>

            <input
              id="time-of-day-slider"
              type="range"
              min={0}
              max={24}
              step={0.25}
              value={displayHour}
              onChange={(e) =>
                onUpdateSettings({
                  timeOverrideEnabled: true,
                  timeOverrideHour: parseFloat(e.target.value),
                })
              }
              className="frontier-slider w-full"
            />

            <div className="grid grid-cols-4 gap-1.5">
              {TIME_PRESETS.map((preset) => {
                const isActive =
                  settings.timeOverrideEnabled &&
                  Math.abs(settings.timeOverrideHour - preset.hour) < 0.35;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() =>
                      onUpdateSettings({
                        timeOverrideEnabled: true,
                        timeOverrideHour: preset.hour,
                      })
                    }
                    className={`py-1.5 px-2 text-xs font-serif rounded-[2px] border transition-colors whitespace-nowrap cursor-pointer ${
                      isActive
                        ? 'bg-[#C89F5D]/20 border-[#C89F5D] text-[#F2E5CC]'
                        : 'border-[#C89F5D]/20 text-[#B8AB94] hover:border-[#C89F5D]/50 hover:text-[#E6D9BE]'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Simulated CPU Load & Storm Dynamics */}
          <div className="space-y-2.5 md:border-l md:border-[#C89F5D]/15 md:pl-4">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="cpu-load-slider"
                className="text-xs font-serif text-[#D8CBB2]"
              >
                Simulated CPU Load
              </label>
              <span
                data-testid="cpu-readout"
                className={`font-mono text-xs tabular-nums ${
                  isStormActive ? 'text-[#E3725B]' : 'text-[#E6D9BE]'
                }`}
              >
                {Math.round(cpuLoad)}% {isStormActive ? '· Storm' : '· Calm'}
              </span>
            </div>

            <input
              id="cpu-load-slider"
              type="range"
              min={0}
              max={100}
              step={1}
              value={cpuLoad}
              onChange={(e) => onCpuLoadChange(parseFloat(e.target.value))}
              className="frontier-slider w-full"
            />

            <p className="text-[12px] font-serif leading-snug text-[#9D907A]">
              Load above 65% drives storm clouds, faster wind, ember turbulence, and distant heat
              lightning.
            </p>
          </div>

          {/* 3. Audio Pulse & Mock Now Playing */}
          <div className="space-y-2.5 md:border-l md:border-[#C89F5D]/15 md:pl-4">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="audio-pulse-slider"
                className="flex items-center gap-1.5 text-xs font-serif text-[#D8CBB2]"
              >
                <Volume2 className="w-3.5 h-3.5 text-[#C89F5D]" aria-hidden="true" />
                <span>Audio Bass Pulse</span>
              </label>
              <span className="font-mono text-xs tabular-nums text-[#E6D9BE]">
                {Math.round(audioPulse * 100)}%
              </span>
            </div>

            <input
              id="audio-pulse-slider"
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={audioPulse}
              onChange={(e) => onAudioPulseChange(parseFloat(e.target.value))}
              className="frontier-slider w-full"
            />

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleAutoAudioPulse}
                className={`px-2.5 py-1.5 text-xs font-serif rounded-[2px] border transition-colors whitespace-nowrap cursor-pointer ${
                  autoAudioPulse
                    ? 'bg-[#C89F5D]/20 border-[#C89F5D] text-[#F2E5CC]'
                    : 'border-[#C89F5D]/25 text-[#B8AB94] hover:border-[#C89F5D]/50 hover:text-[#E6D9BE]'
                }`}
              >
                {autoAudioPulse ? 'Stop Beat' : 'Beat Pulse'}
              </button>

              <button
                type="button"
                onClick={onCycleMockTrack}
                className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-serif rounded-[2px] border border-[#C89F5D]/35 bg-[#C89F5D]/10 text-[#E6D9BE] hover:bg-[#C89F5D]/20 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Music className="w-3.5 h-3.5 text-[#C89F5D]" aria-hidden="true" />
                <span>{currentTrack ? 'Next Track' : 'Mock Track'}</span>
              </button>

              {currentTrack ? (
                <button
                  type="button"
                  onClick={onClearTrack}
                  className="px-2.5 py-1.5 text-xs font-serif rounded-[2px] border border-[#B81D24]/50 text-[#E6A3A6] hover:bg-[#B81D24]/20 transition-colors whitespace-nowrap cursor-pointer"
                >
                  Clear
                </button>
              ) : null}
            </div>
          </div>
        </div>

        {/* Bottom Hardware & Lively Properties Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 border-t border-[#C89F5D]/15 bg-[#0D0C0A]/70 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {/* FPS Cap Segmented Control */}
            <div className="inline-flex items-center border border-[#C89F5D]/25 rounded-[2px] overflow-hidden">
              <button
                type="button"
                onClick={() => onUpdateSettings({ fpsCap: 30 })}
                className={`px-2.5 py-1 font-mono text-[11px] transition-colors whitespace-nowrap cursor-pointer ${
                  settings.fpsCap === 30
                    ? 'bg-[#C89F5D] text-[#11100E] font-medium'
                    : 'text-[#B8AB94] hover:text-[#E6D9BE]'
                }`}
              >
                30 FPS
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ fpsCap: 60 })}
                className={`px-2.5 py-1 font-mono text-[11px] transition-colors whitespace-nowrap cursor-pointer ${
                  settings.fpsCap === 60
                    ? 'bg-[#C89F5D] text-[#11100E] font-medium'
                    : 'text-[#B8AB94] hover:text-[#E6D9BE]'
                }`}
              >
                60 FPS
              </button>
            </div>

            <button
              type="button"
              onClick={() => onUpdateSettings({ filmGrain: !settings.filmGrain })}
              aria-pressed={settings.filmGrain}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 font-serif rounded-[2px] border transition-colors whitespace-nowrap cursor-pointer ${
                settings.filmGrain
                  ? 'bg-[#C89F5D]/15 border-[#C89F5D]/60 text-[#F2E5CC]'
                  : 'border-[#C89F5D]/20 text-[#9D907A] hover:text-[#E6D9BE]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Film Grain {settings.filmGrain ? 'On' : 'Off'}</span>
            </button>

            <button
              type="button"
              onClick={() => onUpdateSettings({ campfireEcoMode: !settings.campfireEcoMode })}
              aria-pressed={settings.campfireEcoMode}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 font-serif rounded-[2px] border transition-colors whitespace-nowrap cursor-pointer ${
                settings.campfireEcoMode
                  ? 'bg-[#C89F5D]/15 border-[#C89F5D]/60 text-[#F2E5CC]'
                  : 'border-[#C89F5D]/20 text-[#9D907A] hover:text-[#E6D9BE]'
              }`}
            >
              <Flame className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Eco Mode {settings.campfireEcoMode ? 'On' : 'Off'}</span>
            </button>
          </div>

          <span className="font-mono text-[11px] text-[#8E816D] whitespace-nowrap">
            Press H to toggle drawer
          </span>
        </div>
      </section>
    </>
  );
}
