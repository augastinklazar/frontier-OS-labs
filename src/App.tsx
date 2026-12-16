/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { campAmbience, CampAmbienceLevels } from './audio/campAmbience';
import { foleySynth } from './audio/foleySynth';
import {
  CampBookmark,
  CampGitRepo,
  CampMediaTrack,
  CampPowerAction,
  CampRecentFile,
  CampTelemetry,
  CampVault,
  isDesktopMode,
  MockCampBridge,
} from './bridge/campBridge';
import { ArthursLedger, LedgerTab } from './components/ArthursLedger';
import { CampDebugPill } from './components/CampDebugPill';
import { CampHotspots } from './components/CampHotspots';
import { CampSceneCanvas } from './components/CampSceneCanvas';
import { CoresHud } from './components/CoresHud';
import { DeadEyeOverlay } from './components/DeadEyeOverlay';
import { CampTelegramItem, StationDrawer } from './components/StationDrawer';
import { TelegramToastStack, ToastNotice } from './components/TelegramToast';
import { WeaponWheel } from './components/WeaponWheel';
import {
  CampStationId,
  CAMP_STATIONS,
  evaluateCampAtmosphere,
  formatClock24,
  getLocalDecimalHours,
} from './utils/campClock';
import {
  advanceHonor,
  BountyItem,
  INITIAL_BOUNTIES,
  isCampHomeScreenActive,
  isCursorInCoresCorner,
} from './utils/frontierState';
import { WHEEL_RINGS, WheelSlotItem } from './utils/wheelMath';

const INITIAL_TELEGRAMS: CampTelegramItem[] = [
  {
    id: 'tg-1',
    sender: 'Tauri v2 Host Bridge',
    subject: 'WebView2 transparent camp canvas verified under 60MB VRAM',
    time: '07:12',
    acknowledged: false,
  },
  {
    id: 'tg-2',
    sender: 'Valentine Post · Git Remote',
    subject: 'origin/main pushed 3 commits to frontier-os monorepo',
    time: '06:48',
    acknowledged: false,
  },
  {
    id: 'tg-3',
    sender: 'Camp Quartermaster',
    subject: 'Kerosene lantern sequence armed for 16:40 dusk transition',
    time: '05:55',
    acknowledged: true,
  },
];

const DEFAULT_MEDIA: CampMediaTrack = {
  id: 'trk-1',
  title: 'See The Fire In Your Eyes',
  artist: 'Mountain Hymn Ensemble',
  album: 'Clemens Point Sessions',
  durationSec: 214,
  elapsedSec: 64,
  playing: true,
};

const DEFAULT_TELEMETRY: CampTelemetry = {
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

export default function App() {
  const desktopMode = useMemo(() => isDesktopMode(), []);
  const bridgeRef = useRef<MockCampBridge | null>(null);
  if (!bridgeRef.current) {
    bridgeRef.current = new MockCampBridge(true);
  }

  // Real-Time 5-Phase Local Clock (with optional Debug Pill override)
  const [liveHours, setLiveHours] = useState<number>(() => getLocalDecimalHours());
  const [overrideHours, setOverrideHours] = useState<number | null>(null);
  const effectiveHours = overrideHours ?? liveHours;
  const atmosphere = useMemo(() => evaluateCampAtmosphere(effectiveHours), [effectiveHours]);

  // Spatial Station & Overlay State
  const [hoveredStation, setHoveredStation] = useState<CampStationId | null>(null);
  const [activeStation, setActiveStation] = useState<CampStationId | null>(null);
  const [deadEyeActive, setDeadEyeActive] = useState(false);
  const [ledgerOpen, setLedgerOpen] = useState(false);
  const [ledgerTab, setLedgerTab] = useState<LedgerTab>('bounties');
  const [wheelOpen, setWheelOpen] = useState(false);
  const [wheelRingIndex, setWheelRingIndex] = useState(0);
  const [wheelActiveSlot, setWheelActiveSlot] = useState<number | null>(null);
  const [coresPinned, setCoresPinned] = useState(false);
  const [coresCornerHover, setCoresCornerHover] = useState(false);
  const [windowFocused, setWindowFocused] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.hasFocus() : true,
  );
  const [documentVisible, setDocumentVisible] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.visibilityState === 'visible' : true,
  );
  const coresCornerHoverRef = useRef(false);
  coresCornerHoverRef.current = coresCornerHover;

  const isHomeScreen = isCampHomeScreenActive({
    activeStation,
    ledgerOpen,
    wheelOpen,
    deadEyeActive,
    windowFocused,
    documentVisible,
  });
  const isHomeScreenRef = useRef(isHomeScreen);
  isHomeScreenRef.current = isHomeScreen;

  // CampBridge Data State
  const [telemetry, setTelemetry] = useState<CampTelemetry>(DEFAULT_TELEMETRY);
  const [media, setMedia] = useState<CampMediaTrack>(DEFAULT_MEDIA);
  const [gitRepos, setGitRepos] = useState<CampGitRepo[]>([]);
  const [vaults, setVaults] = useState<CampVault[]>([]);
  const [recentFiles, setRecentFiles] = useState<CampRecentFile[]>([]);
  const [bookmarks, setBookmarks] = useState<CampBookmark[]>([]);

  // Bounties, Telegrams, Honor & Toasts
  const [bounties, setBounties] = useState<BountyItem[]>(INITIAL_BOUNTIES);
  const [honor, setHonor] = useState<number>(68);
  const [telegrams, setTelegrams] = useState<CampTelegramItem[]>(INITIAL_TELEGRAMS);
  const [recentlySealedId, setRecentlySealedId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastNotice[]>([]);

  // Audio & Simulation Controls
  const [muted, setMuted] = useState(false);
  const [ambienceLevels, setAmbienceLevels] = useState<CampAmbienceLevels>(() => campAmbience.getLevels());
  const [ambiencePlaying, setAmbiencePlaying] = useState(false);
  const [simulatedCpu, setSimulatedCpu] = useState<number | null>(null);
  const [simulatedAudio, setSimulatedAudio] = useState<number>(0);
  const [liveAudioEnergy, setLiveAudioEnergy] = useState<number>(0);
  const [lowBattery, setLowBattery] = useState(false);

  const pushToast = useCallback(
    (notice: Omit<ToastNotice, 'id'>) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [{ ...notice, id }, ...prev].slice(0, 3));
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    [],
  );

  // Tick local clock every 15 seconds when in Live Clock mode
  useEffect(() => {
    const id = window.setInterval(() => {
      setLiveHours(getLocalDecimalHours());
    }, 15000);
    return () => window.clearInterval(id);
  }, []);

  // Poll procedural ambience energy gently (10Hz) for kerosene lantern flicker
  useEffect(() => {
    const id = window.setInterval(() => {
      const sampled = campAmbience.sampleEnergy();
      setLiveAudioEnergy(Math.min(1, sampled + simulatedAudio));
    }, 100);
    return () => window.clearInterval(id);
  }, [simulatedAudio]);

  // Hydrate CampBridge data & host event subscription
  useEffect(() => {
    const bridge = bridgeRef.current;
    if (!bridge) return;

    bridge.getSystemTelemetry().then(setTelemetry);
    bridge.getMediaState().then(setMedia);
    bridge.getGitRepos().then(setGitRepos);
    bridge.getPinnedVaults().then(setVaults);
    bridge.getRecentFiles().then(setRecentFiles);
    bridge.getBookmarks().then(setBookmarks);

    const unsub = bridge.onHostEvent((event) => {
      if (event.type === 'telemetry') {
        setTelemetry(event.payload as unknown as CampTelemetry);
      } else if (event.type === 'media') {
        setMedia(event.payload as unknown as CampMediaTrack);
      } else if (event.type === 'toast') {
        const p = event.payload;
        pushToast({
          kicker: typeof p.kicker === 'string' ? p.kicker : 'Camp Dispatch',
          title: typeof p.title === 'string' ? p.title : 'Action Dispatched',
          detail: typeof p.subtitle === 'string' ? p.subtitle : '',
          tone: p.tone === 'crimson' || p.tone === 'parchment' ? p.tone : 'brass',
        });
      }
    });

    return () => {
      unsub();
      bridge.dispose();
      campAmbience.stop();
    };
  }, [pushToast]);

  const handleOpenStation = useCallback((id: CampStationId) => {
    setWheelOpen(false);
    setLedgerOpen(false);
    setHoveredStation(null);
    setActiveStation(id);
    foleySynth.play('pageTurn');
  }, []);

  const handleCloseStation = useCallback(() => {
    setActiveStation(null);
    foleySynth.play('deadEyeOut');
  }, []);

  const handleToggleDeadEye = useCallback((force?: boolean) => {
    setDeadEyeActive((prev) => {
      const next = typeof force === 'boolean' ? force : !prev;
      if (next !== prev) {
        foleySynth.play(next ? 'deadEyeIn' : 'deadEyeOut');
        if (next) {
          setActiveStation(null);
          setWheelOpen(false);
        }
      }
      return next;
    });
  }, []);

  const handleToggleLedger = useCallback((force?: boolean, tab?: LedgerTab) => {
    if (tab) setLedgerTab(tab);
    setLedgerOpen((prev) => {
      const next = typeof force === 'boolean' ? force : !prev;
      if (next !== prev) {
        foleySynth.play('pageTurn');
        if (next) {
          setActiveStation(null);
          setWheelOpen(false);
        }
      }
      return next;
    });
  }, []);

  const handleToggleBounty = useCallback(
    (id: string) => {
      setBounties((prev) =>
        prev.map((b) => {
          if (b.id !== id) return b;
          const nextDone = !b.completed;
          if (nextDone) {
            setHonor((h) => advanceHonor(h, 8));
            setRecentlySealedId(id);
            foleySynth.play('waxSeal');
            window.setTimeout(() => foleySynth.play('bountyComplete'), 90);
            pushToast({
              kicker: 'Bounty Wax-Sealed',
              title: 'Bounty Claimed · +8 Honor',
              detail: b.title,
              tone: 'crimson',
            });
          } else {
            setHonor((h) => advanceHonor(h, -4));
            foleySynth.play('wheelTick');
          }
          return { ...b, completed: nextDone };
        }),
      );
    },
    [pushToast],
  );

  const handleAddBounty = useCallback(
    (title: string) => {
      const next: BountyItem = {
        id: `bounty-${Date.now()}`,
        title,
        reward: '+10 Honor',
        category: 'Camp',
        completed: false,
      };
      setBounties((prev) => [next, ...prev]);
      foleySynth.play('wheelSelect');
      pushToast({
        kicker: 'Oak Post Updated',
        title: 'New Bounty Pinned',
        detail: title,
        tone: 'parchment',
      });
    },
    [pushToast],
  );

  const handleAckTelegram = useCallback((id: string) => {
    setTelegrams((prev) => prev.map((t) => (t.id === id ? { ...t, acknowledged: true } : t)));
    foleySynth.play('wheelTick');
  }, []);

  const handleLaunchApp = useCallback(async (appId: string, label: string, detail?: string) => {
    foleySynth.play('wheelSelect');
    await bridgeRef.current?.launchApp(appId, { label, detail });
  }, []);

  const handleOpenPath = useCallback(async (path: string) => {
    foleySynth.play('wheelSelect');
    await bridgeRef.current?.openPath(path);
  }, []);

  const handleOpenUrl = useCallback(async (url: string) => {
    foleySynth.play('wheelSelect');
    await bridgeRef.current?.openUrl(url);
  }, []);

  const handleControlMedia = useCallback(async (cmd: 'toggle' | 'next' | 'prev') => {
    foleySynth.play('wheelTick');
    const updated = await bridgeRef.current?.controlMedia(cmd);
    if (updated) setMedia(updated);
  }, []);

  const handlePowerAction = useCallback(
    async (action: CampPowerAction) => {
      foleySynth.play('wheelSelect');
      if (action === 'mute') {
        setMuted((m) => {
          const next = !m;
          foleySynth.setMuted(next);
          campAmbience.setMuted(next);
          return next;
        });
      }
      await bridgeRef.current?.setPowerMode(action);
    },
    [],
  );

  const handleToggleMute = useCallback(() => {
    setMuted((m) => {
      const next = !m;
      foleySynth.setMuted(next);
      campAmbience.setMuted(next);
      return next;
    });
  }, []);

  const handleAmbienceChange = useCallback((ch: keyof CampAmbienceLevels, val: number) => {
    campAmbience.setChannel(ch, val);
    setAmbienceLevels(campAmbience.getLevels());
    setAmbiencePlaying(campAmbience.isRunning());
  }, []);

  const handleAmbienceToggle = useCallback(() => {
    if (campAmbience.isRunning()) {
      campAmbience.stop();
      setAmbiencePlaying(false);
    } else {
      campAmbience.start();
      setAmbiencePlaying(true);
    }
    foleySynth.play('wheelTick');
  }, []);

  const handleAmbiencePreset = useCallback((preset: CampAmbienceLevels) => {
    campAmbience.applyPreset(preset);
    setAmbienceLevels(campAmbience.getLevels());
    setAmbiencePlaying(true);
    foleySynth.play('wheelSelect');
  }, []);

  const handleToggleLowBattery = useCallback(() => {
    setLowBattery((prev) => {
      const next = !prev;
      bridgeRef.current?.setForceLowBattery(next);
      foleySynth.play('wheelTick');
      if (next) {
        pushToast({
          kicker: 'Heart Core Critical',
          title: 'Battery Reserve at 12%',
          detail: 'Connect camp charger or engage 30 FPS Eco Cap.',
          tone: 'crimson',
        });
      }
      return next;
    });
  }, [pushToast]);

  const handleExecuteWheelSlot = useCallback(
    (slot: WheelSlotItem) => {
      setWheelOpen(false);
      setWheelActiveSlot(null);
      if (slot.actionId === 'toggle:deadeye') {
        handleToggleDeadEye();
        return;
      }
      if (slot.actionId === 'toggle:eco') {
        handlePowerAction(telemetry.ecoFpsCap === 60 ? 'eco-30' : 'eco-60');
        return;
      }
      if (slot.actionId === 'toggle:mute') {
        handleToggleMute();
        return;
      }
      handleLaunchApp(slot.actionId, slot.label, slot.subtitle);
    },
    [handleLaunchApp, handlePowerAction, handleToggleDeadEye, handleToggleMute, telemetry.ecoFpsCap],
  );

  const handleDeadEyeSessionComplete = useCallback(
    (minutes: number) => {
      const boost = minutes >= 50 ? 18 : 12;
      setHonor((h) => advanceHonor(h, boost));
      pushToast({
        kicker: 'Dead Eye Complete',
        title: `${minutes}m Focus Logged · +${boost} Honor`,
        detail: 'Camp standing increased across FrontierOS.',
        tone: 'brass',
      });
    },
    [pushToast],
  );

  // Clear corner-hover immediately whenever leaving the focused home screen
  useEffect(() => {
    if (!isHomeScreen && coresCornerHoverRef.current) {
      coresCornerHoverRef.current = false;
      setCoresCornerHover(false);
    }
  }, [isHomeScreen]);

  // Passive lower-left corner proximity listener — strictly active ONLY on the focused Camp Home Screen
  useEffect(() => {
    const clearCornerHover = () => {
      if (coresCornerHoverRef.current) {
        coresCornerHoverRef.current = false;
        setCoresCornerHover(false);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (
        !isHomeScreenRef.current ||
        !document.hasFocus() ||
        document.visibilityState !== 'visible'
      ) {
        clearCornerHover();
        return;
      }

      const next = isCursorInCoresCorner(
        e.clientX,
        e.clientY,
        window.innerWidth,
        window.innerHeight,
        coresCornerHoverRef.current,
      );
      if (next !== coresCornerHoverRef.current) {
        coresCornerHoverRef.current = next;
        setCoresCornerHover(next);
      }
    };

    const onFocus = () => setWindowFocused(true);
    const onBlur = () => {
      setWindowFocused(false);
      clearCornerHover();
    };
    const onVisibilityChange = () => {
      const visible = document.visibilityState === 'visible';
      setDocumentVisible(visible);
      if (!visible) clearCornerHover();
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.documentElement.addEventListener('mouseleave', clearCornerHover);
    window.addEventListener('focus', onFocus);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      document.documentElement.removeEventListener('mouseleave', clearCornerHover);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  // Global keyboard shortcuts (Ctrl+S Cores HUD, Tab hold Wheel, D Dead Eye, J Ledger, 1-6 Stations, Esc Close)
  const wheelStateRef = useRef({ wheelOpen, wheelRingIndex, wheelActiveSlot });
  wheelStateRef.current = { wheelOpen, wheelRingIndex, wheelActiveSlot };

  useEffect(() => {
    const isTypingTarget = (el: EventTarget | null) => {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName.toLowerCase();
      return tag === 'input' || tag === 'textarea' || el.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        setCoresPinned((prev) => {
          const next = !prev;
          if (!next) {
            coresCornerHoverRef.current = false;
            setCoresCornerHover(false);
          }
          foleySynth.play('wheelTick');
          return next;
        });
        return;
      }

      if (e.key === 'Escape') {
        if (wheelStateRef.current.wheelOpen) {
          setWheelOpen(false);
          return;
        }
        if (activeStation) {
          handleCloseStation();
          return;
        }
        if (ledgerOpen) {
          handleToggleLedger(false);
          return;
        }
        if (deadEyeActive) {
          handleToggleDeadEye(false);
          return;
        }
        if (coresPinned) {
          setCoresPinned(false);
        }
        return;
      }

      if (isTypingTarget(e.target)) return;

      if (e.key === 'Tab') {
        e.preventDefault();
        if (!e.repeat && !wheelStateRef.current.wheelOpen) {
          setActiveStation(null);
          setLedgerOpen(false);
          setWheelActiveSlot(null);
          setWheelOpen(true);
          foleySynth.play('wheelOpen');
        }
        return;
      }

      const k = e.key.toLowerCase();
      if (k === 'd' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        handleToggleDeadEye();
        return;
      }
      if (k === 'j' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        handleToggleLedger();
        return;
      }

      // Direct 1-6 shortcuts for the 6 camp stations
      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        const matched = CAMP_STATIONS.find((s) => s.shortcut === k);
        if (matched) {
          e.preventDefault();
          handleOpenStation(matched.id);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Tab' && wheelStateRef.current.wheelOpen) {
        e.preventDefault();
        const { wheelRingIndex: rIdx, wheelActiveSlot: sIdx } = wheelStateRef.current;
        if (sIdx !== null) {
          const ring = WHEEL_RINGS[rIdx];
          const slot = ring?.slots[sIdx];
          if (slot) {
            foleySynth.play('wheelSelect');
            handleExecuteWheelSlot(slot);
            return;
          }
        }
        setWheelOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    activeStation,
    coresPinned,
    deadEyeActive,
    handleCloseStation,
    handleExecuteWheelSlot,
    handleOpenStation,
    handleToggleDeadEye,
    handleToggleLedger,
    ledgerOpen,
  ]);

  const coresVisible = (coresPinned && !wheelOpen && !ledgerOpen) || (coresCornerHover && isHomeScreen);

  return (
    <main
      className="relative w-screen h-screen overflow-hidden bg-[#11100E] text-[#E6D9BE]"
      data-testid="living-camp-dashboard"
      data-phase={atmosphere.phase}
      data-home-screen={isHomeScreen ? 'true' : 'false'}
      data-desktop-mode={desktopMode ? 'true' : 'false'}
    >
      {/* 1. Full-Bleed Painterly 2.5D Camp Vista with Custom GLSL 5-Phase Atmosphere, God-Rays, Lanterns & Embers */}
      <CampSceneCanvas
        atmosphere={atmosphere}
        hoveredStation={hoveredStation}
        activeStation={activeStation}
        cpuLoad={telemetry.cpuUsage}
        audioEnergy={liveAudioEnergy}
        ecoFpsCap={telemetry.ecoFpsCap}
      />

      {/* 2. Subtle Bottom-Center Spatial Camp Clock & Phase Legend (keeps center & bottom-right pocket watch 100% open) */}
      <div
        aria-hidden="true"
        className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-10 pointer-events-none text-center transition-opacity duration-300 ${
          activeStation || ledgerOpen || wheelOpen ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <div className="px-4 py-1.5 bg-[#11100E]/80 border border-[#C89F5D]/35 rounded-[2px] shadow-[0_8px_22px_rgba(0,0,0,0.65)] whitespace-nowrap">
          <p className="font-heading text-[11px] font-semibold tracking-[0.14em] uppercase text-[#C89F5D]">
            {atmosphere.phaseLabel} ·{' '}
            <span className="font-mono text-[#E6D9BE] tabular-nums">{formatClock24(atmosphere.hours)}</span>
          </p>
          <p className="mt-0.5 font-mono text-[10px] text-[#C4B79E]/80">
            Click Camp Landmarks · Tab Wheel · D Dead Eye · J Ledger · Ctrl+S Cores
          </p>
        </div>
      </div>

      {/* 3. Direct Clickable Physical Camp Station Hotspots */}
      <CampHotspots
        hoveredStation={hoveredStation}
        activeStation={activeStation}
        disabled={wheelOpen || ledgerOpen}
        onHoverStation={setHoveredStation}
        onOpenStation={handleOpenStation}
      />

      {/* 4. Deckle-Edged Aged Parchment Station Drawer */}
      <StationDrawer
        stationId={activeStation}
        onClose={handleCloseStation}
        gitRepos={gitRepos}
        vaults={vaults}
        recentFiles={recentFiles}
        bookmarks={bookmarks}
        media={media}
        telemetry={telemetry}
        bounties={bounties}
        honor={honor}
        telegrams={telegrams}
        recentlySealedId={recentlySealedId}
        onToggleBounty={handleToggleBounty}
        onAddBounty={handleAddBounty}
        onAckTelegram={handleAckTelegram}
        onLaunchApp={handleLaunchApp}
        onOpenPath={handleOpenPath}
        onOpenUrl={handleOpenUrl}
        onControlMedia={handleControlMedia}
        onPowerAction={handlePowerAction}
        onOpenLedger={() => handleToggleLedger(true, 'bounties')}
        onEngageDeadEye={() => handleToggleDeadEye(true)}
        ambienceLevels={ambienceLevels}
        ambiencePlaying={ambiencePlaying}
        onAmbienceChange={handleAmbienceChange}
        onAmbienceToggle={handleAmbienceToggle}
        onAmbiencePreset={handleAmbiencePreset}
        muted={muted}
        onToggleMute={handleToggleMute}
        lowBattery={lowBattery}
        onToggleLowBattery={handleToggleLowBattery}
      />

      {/* 5. Dead Eye Focus Overlay (600ms Amber-Sepia Vignette + Top-Center Brass Pocket Watch) */}
      <DeadEyeOverlay
        active={deadEyeActive}
        onExit={() => handleToggleDeadEye(false)}
        onSessionComplete={handleDeadEyeSessionComplete}
      />

      {/* 6. On-Demand Bottom-Left RDR2 Cores HUD & Honor Bar (Ctrl+S or lower-left corner hover; non-blocking when hidden) */}
      <CoresHud
        telemetry={telemetry}
        honor={honor}
        visible={coresVisible}
        pinned={coresPinned}
        onOpenTelemetry={() => {
          setCoresPinned(false);
          coresCornerHoverRef.current = false;
          setCoresCornerHover(false);
          handleToggleLedger(true, 'telemetry');
        }}
      />

      {/* 7. Weapon Wheel (Hold Tab or trigger from Debug Pill) */}
      <WeaponWheel
        isOpen={wheelOpen}
        ringIndex={wheelRingIndex}
        activeSlotIndex={wheelActiveSlot}
        onRingChange={setWheelRingIndex}
        onActiveSlotChange={setWheelActiveSlot}
        onExecuteSlot={handleExecuteWheelSlot}
        onClose={() => setWheelOpen(false)}
      />

      {/* 8. Arthur's Ledger Double-Page Journal (Shortcut J or from Arthur's Tent) */}
      <ArthursLedger
        isOpen={ledgerOpen}
        activeTab={ledgerTab}
        onTabChange={setLedgerTab}
        onClose={() => handleToggleLedger(false)}
        bounties={bounties}
        onToggleBounty={handleToggleBounty}
        onAddBounty={handleAddBounty}
        telemetry={telemetry}
        honor={honor}
        onExecuteAction={(actionId, payload) => {
          const label = typeof payload?.label === 'string' ? payload.label : actionId;
          const detail = typeof payload?.subtitle === 'string' ? payload.subtitle : undefined;
          handleLaunchApp(actionId, label, detail);
        }}
      />

      {/* 9. Top-Right Ink & Brass Telegram / Bounty Toasts */}
      <TelegramToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />

      {/* 10. Tiny Collapsible Top-Left Debug Pill (auto-hidden in ?mode=desktop) */}
      {!desktopMode ? (
        <CampDebugPill
          atmosphere={atmosphere}
          isLiveClock={overrideHours === null}
          simulatedCpu={simulatedCpu}
          currentCpu={telemetry.cpuUsage}
          simulatedAudio={simulatedAudio}
          activeStation={activeStation}
          muted={muted}
          onScrubHours={(h) => setOverrideHours(h)}
          onResetLiveClock={() => {
            setOverrideHours(null);
            setLiveHours(getLocalDecimalHours());
          }}
          onCpuChange={(cpu) => {
            setSimulatedCpu(cpu);
            bridgeRef.current?.setCpuOverride(cpu);
          }}
          onAudioPulseChange={setSimulatedAudio}
          onSelectStation={handleOpenStation}
          onToggleWheel={() => {
            setActiveStation(null);
            setLedgerOpen(false);
            setWheelOpen((v) => !v);
            foleySynth.play('wheelOpen');
          }}
          onToggleLedger={() => handleToggleLedger()}
          onToggleMute={handleToggleMute}
        />
      ) : null}
    </main>
  );
}
