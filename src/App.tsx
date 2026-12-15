import { useCallback, useEffect, useRef, useState } from 'react';
import { getLocalClockHour, getPeriodForHour } from './engine/atmosphere';
import { FrontierScene, TelemetrySnapshot } from './engine/FrontierScene';
import {
  bindLivelyGlobalHooks,
  DEFAULT_WALLPAPER_SETTINGS,
  detectLivelyEnvironment,
  LivelyTrackInfo,
  WallpaperSettings,
} from './lively/livelyBridge';
import { NowPlayingStrip } from './components/NowPlayingStrip';
import { MOCK_FRONTIER_TRACKS, StudioDebugDrawer } from './components/StudioDebugDrawer';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<FrontierScene | null>(null);

  const [isLivelyMode, setIsLivelyMode] = useState<boolean>(() => detectLivelyEnvironment());
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [webglError, setWebglError] = useState<boolean>(false);

  // Default to New Austin Dusk in Studio preview if user overrides, otherwise live local clock!
  const [settings, setSettings] = useState<WallpaperSettings>(() => ({
    ...DEFAULT_WALLPAPER_SETTINGS,
  }));
  const [cpuLoad, setCpuLoad] = useState<number>(18);
  const [audioPulse, setAudioPulse] = useState<number>(0);
  const [autoAudioPulse, setAutoAudioPulse] = useState<boolean>(false);
  const [currentTrack, setCurrentTrack] = useState<LivelyTrackInfo | null>(null);
  const [mockTrackIdx, setMockTrackIdx] = useState<number>(0);

  const [telemetry, setTelemetry] = useState<TelemetrySnapshot>(() => {
    const h = getLocalClockHour();
    return {
      fps: 60,
      vramMB: 21.4,
      jsHeapMB: null,
      period: getPeriodForHour(h),
      activeHour: h,
      stormIntensity: 0,
      isSoftwareGl: false,
      isPaused: false,
    };
  });

  // Mount WebGL FrontierScene once and keep it stable across HUD updates
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    try {
      const frontier = new FrontierScene(mount, {
        onTelemetry: (snap) => setTelemetry(snap),
        onContextLost: (lost) => setWebglError(lost),
      });
      sceneRef.current = frontier;
    } catch {
      setWebglError(true);
    }

    return () => {
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, []);

  // Push reactive inputs to WebGL scene without re-mounting
  useEffect(() => {
    sceneRef.current?.updateInput({
      settings,
      cpuLoad,
      audioBassEnergy: audioPulse,
      autoAudioPulse,
    });
  }, [settings, cpuLoad, audioPulse, autoAudioPulse]);

  // Register global Lively Wallpaper API hooks cleanly
  useEffect(() => {
    return bindLivelyGlobalHooks({
      onSystemInfo: (metrics) => {
        setCpuLoad(metrics.effectiveLoad);
      },
      onAudioBassEnergy: (energy) => {
        setAudioPulse(energy);
      },
      onCurrentTrack: (track) => {
        setCurrentTrack(track);
      },
      onPlaybackChanged: (isPaused) => {
        sceneRef.current?.setPaused(isPaused);
      },
      onPropertyChange: (patch) => {
        setSettings((prev) => ({ ...prev, ...patch }));
      },
      onLivelyDetected: () => {
        setIsLivelyMode(true);
        setDrawerOpen(false);
      },
    });
  }, []);

  // Keyboard shortcut: 'H' toggles Studio Debug Drawer (disabled inside Lively)
  useEffect(() => {
    if (isLivelyMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        if (e.key.toLowerCase() === 'h') {
          // Only ignore if text input; range sliders allow H toggle
          if ((target as HTMLInputElement).type !== 'range') return;
        } else {
          return;
        }
      }
      if (e.key.toLowerCase() === 'h' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        setDrawerOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isLivelyMode]);

  const handleUpdateSettings = useCallback((patch: Partial<WallpaperSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleCycleMockTrack = useCallback(() => {
    const nextTrack = MOCK_FRONTIER_TRACKS[mockTrackIdx % MOCK_FRONTIER_TRACKS.length];
    setCurrentTrack(nextTrack);
    setMockTrackIdx((i) => i + 1);
  }, [mockTrackIdx]);

  const handleClearTrack = useCallback(() => {
    setCurrentTrack(null);
  }, []);

  return (
    <main
      className="relative w-screen h-screen overflow-hidden bg-[#11100E]"
      data-testid="frontier-wallpaper-root"
      data-period={telemetry.period}
      data-fps-cap={settings.fpsCap}
      data-film-grain={settings.filmGrain ? 'on' : 'off'}
      data-eco-mode={settings.campfireEcoMode ? 'on' : 'off'}
      data-paused={telemetry.isPaused ? 'true' : 'false'}
      data-lively-mode={isLivelyMode ? 'true' : 'false'}
    >
      {/* Dedicated isolated WebGL canvas container */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 w-full h-full"
        aria-label="FrontierOS Real-Time WebGL Landscape"
      />

      {/* Graceful fallback if WebGL context is unavailable */}
      {webglError ? (
        <div
          role="status"
          className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-gradient-to-b from-[#21131C] via-[#6E1B24] to-[#11100E] px-6 text-center text-[#E6D9BE]"
        >
          <h1 className="font-display text-2xl font-bold tracking-wide">
            FrontierOS Living Wallpaper
          </h1>
          <p className="mt-2 max-w-md font-serif text-base text-[#E6D9BE]/80">
            WebGL rendering is currently unavailable or suspended. Restore hardware acceleration or
            reload to resume the live frontier landscape.
          </p>
        </div>
      ) : null}

      {/* Top-Left Aged-Parchment "Now Playing" Strip */}
      <NowPlayingStrip track={currentTrack} audioEnergy={audioPulse} />

      {/* Collapsible Studio Debug Drawer (auto-disabled when running inside Lively Wallpaper) */}
      {!isLivelyMode ? (
        <StudioDebugDrawer
          isOpen={drawerOpen}
          onToggleOpen={() => setDrawerOpen((prev) => !prev)}
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          cpuLoad={cpuLoad}
          onCpuLoadChange={setCpuLoad}
          audioPulse={audioPulse}
          onAudioPulseChange={setAudioPulse}
          autoAudioPulse={autoAudioPulse}
          onToggleAutoAudioPulse={() => setAutoAudioPulse((prev) => !prev)}
          currentTrack={currentTrack}
          onCycleMockTrack={handleCycleMockTrack}
          onClearTrack={handleClearTrack}
          telemetry={telemetry}
        />
      ) : null}
    </main>
  );
}
