import { useCallback, useEffect, useRef, useState } from 'react';
import { foleySynth } from './audio/foleySynth';
import {
  InteractiveRect,
  isOverlayMode,
  MockShellBridge,
  ShellTelemetry,
} from './bridge/shellBridge';
import { ArthursLedger, LedgerTab } from './components/ArthursLedger';
import { CoresHud } from './components/CoresHud';
import { DeadEyeOverlay } from './components/DeadEyeOverlay';
import { LabControls } from './components/LabControls';
import { TelegramToastStack, ToastNotice } from './components/TelegramToast';
import { WeaponWheel } from './components/WeaponWheel';
import {
  advanceHonor,
  BountyItem,
  INITIAL_BOUNTIES,
} from './utils/frontierState';
import { WHEEL_RINGS, WheelSlotItem } from './utils/wheelMath';

const STORAGE_BOUNTIES_KEY = 'frontiershell.bounties.v1';
const STORAGE_HONOR_KEY = 'frontiershell.honor.v1';

function loadSavedBounties(): BountyItem[] {
  if (typeof window === 'undefined') return INITIAL_BOUNTIES;
  try {
    const raw = window.localStorage.getItem(STORAGE_BOUNTIES_KEY);
    if (!raw) return INITIAL_BOUNTIES;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_BOUNTIES;
  } catch {
    return INITIAL_BOUNTIES;
  }
}

function loadSavedHonor(): number {
  if (typeof window === 'undefined') return 68;
  try {
    const raw = window.localStorage.getItem(STORAGE_HONOR_KEY);
    if (!raw) return 68;
    const num = Number(raw);
    return Number.isFinite(num) ? Math.max(0, Math.min(100, num)) : 68;
  } catch {
    return 68;
  }
}

export default function App() {
  const overlayMode = isOverlayMode();
  const bridgeRef = useRef<MockShellBridge | null>(null);
  if (!bridgeRef.current) {
    bridgeRef.current = new MockShellBridge(true);
  }

  const [telemetry, setTelemetry] = useState<ShellTelemetry>({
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
  });

  const [wheelOpen, setWheelOpen] = useState(false);
  const [wheelRingIdx, setWheelRingIdx] = useState(0);
  const [activeSlotIdx, setActiveSlotIdx] = useState<number | null>(null);

  const [deadEyeActive, setDeadEyeActive] = useState(false);
  const [ledgerOpen, setLedgerOpen] = useState(false);
  const [ledgerTab, setLedgerTab] = useState<LedgerTab>('bounties');

  const [bounties, setBounties] = useState<BountyItem[]>(loadSavedBounties);
  const [honor, setHonor] = useState<number>(loadSavedHonor);
  const [toasts, setToasts] = useState<ToastNotice[]>([]);

  const [lowBatterySim, setLowBatterySim] = useState(false);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(0.65);

  // Refs for Tab hold-to-open & release-to-execute without stale closures
  const wheelHeldRef = useRef(false);
  const activeSlotRef = useRef<number | null>(null);
  const wheelRingRef = useRef<number>(0);

  useEffect(() => {
    activeSlotRef.current = activeSlotIdx;
  }, [activeSlotIdx]);

  useEffect(() => {
    wheelRingRef.current = wheelRingIdx;
  }, [wheelRingIdx]);

  // Persist bounties & honor locally
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_BOUNTIES_KEY, JSON.stringify(bounties));
      window.localStorage.setItem(STORAGE_HONOR_KEY, String(honor));
    } catch {
      // Ignore storage quota issues in restricted webviews
    }
  }, [bounties, honor]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((notice: ToastNotice) => {
    setToasts((prev) => [notice, ...prev].slice(0, 3));
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== notice.id));
    }, 4800);
  }, []);

  // Subscribe to MockShellBridge host events
  useEffect(() => {
    const bridge = bridgeRef.current!;
    bridge.getTelemetry().then((initial) => setTelemetry(initial));

    const unsub = bridge.onHostEvent((event) => {
      if (event.type === 'telemetry') {
        setTelemetry(event.telemetry);
      } else if (event.type === 'toast') {
        pushToast({
          id: event.id,
          kicker: event.kicker,
          title: event.title,
          detail: event.detail,
          tone: event.tone ?? 'brass',
        });
      }
    });

    return () => {
      unsub();
      bridge.dispose();
    };
  }, [pushToast]);

  const toggleDeadEye = useCallback(() => {
    setDeadEyeActive((prev) => {
      const next = !prev;
      foleySynth.play(next ? 'deadEyeIn' : 'deadEyeOut');
      bridgeRef.current?.setFocusAssist(next);
      if (next) {
        bridgeRef.current?.triggerMockTelegram({
          kicker: 'DEAD EYE ENGAGED',
          title: 'Focus Assist Active',
          detail: 'Notifications muted · Brass pocket watch armed.',
          tone: 'crimson',
        });
      }
      return next;
    });
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      foleySynth.setMuted(next);
      return next;
    });
  }, []);

  const handleVolumeChange = useCallback((nextVol: number) => {
    setVolume(nextVol);
    if (nextVol <= 0.001) {
      setMuted(true);
      foleySynth.setMuted(true);
    } else {
      setMuted(false);
      foleySynth.setMuted(false);
      foleySynth.setVolume(nextVol);
    }
  }, []);

  const executeShellAction = useCallback(
    (actionId: string, payload?: Record<string, unknown>) => {
      if (actionId === 'system:dead-eye') {
        toggleDeadEye();
        return;
      }
      if (actionId === 'system:mute') {
        toggleMute();
        bridgeRef.current?.triggerMockTelegram({
          kicker: 'PROVISIONS',
          title: muted ? 'Foley Audio Restored' : 'Master Audio Silenced',
          detail: 'FrontierOS Web Audio bus updated.',
          tone: 'brass',
        });
        return;
      }
      bridgeRef.current?.executeAction(actionId, payload);
    },
    [toggleDeadEye, toggleMute, muted],
  );

  const handleExecuteWheelSlot = useCallback(
    (slot: WheelSlotItem) => {
      setWheelOpen(false);
      setActiveSlotIdx(null);
      wheelHeldRef.current = false;
      executeShellAction(slot.actionId, { label: slot.label, subtitle: slot.subtitle });
    },
    [executeShellAction],
  );

  const toggleWheelPreview = useCallback(() => {
    setWheelOpen((prev) => {
      const next = !prev;
      if (next) {
        setLedgerOpen(false);
        setActiveSlotIdx(null);
        foleySynth.play('wheelOpen');
      }
      return next;
    });
  }, []);

  const toggleLedger = useCallback(() => {
    setLedgerOpen((prev) => {
      const next = !prev;
      if (next) {
        setWheelOpen(false);
        wheelHeldRef.current = false;
      }
      foleySynth.play('pageTurn');
      return next;
    });
  }, []);

  const handleToggleBounty = useCallback((id: string) => {
    setBounties((prev) => {
      const target = prev.find((b) => b.id === id);
      if (!target) return prev;
      const becomingDone = !target.completed;

      if (becomingDone) {
        foleySynth.play('bountyComplete');
        setHonor((h) => advanceHonor(h, 8));
        bridgeRef.current?.triggerMockTelegram({
          kicker: 'BOUNTY UPDATED',
          title: 'Bounty Claimed · +8 Honor',
          detail: target.title,
          tone: 'parchment',
        });
      } else {
        foleySynth.play('wheelTick');
        setHonor((h) => advanceHonor(h, -4));
      }

      return prev.map((b) => (b.id === id ? { ...b, completed: becomingDone } : b));
    });
  }, []);

  const handleAddBounty = useCallback((title: string) => {
    const newItem: BountyItem = {
      id: `bounty-${Date.now()}`,
      title,
      reward: '+8 Honor',
      category: 'Camp',
      completed: false,
    };
    setBounties((prev) => [newItem, ...prev]);
    bridgeRef.current?.triggerMockTelegram({
      kicker: 'BOUNTY UPDATED',
      title: 'New Bounty Inscribed',
      detail: title,
      tone: 'brass',
    });
  }, []);

  const handleDeadEyeComplete = useCallback((minutes: number) => {
    const delta = minutes >= 50 ? 18 : 12;
    setHonor((h) => advanceHonor(h, delta));
    bridgeRef.current?.triggerMockTelegram({
      kicker: 'BOUNTY UPDATED',
      title: `Dead Eye Complete · +${delta} Honor`,
      detail: `${minutes}-minute focus watch logged in Arthur's Ledger.`,
      tone: 'brass',
    });
  }, []);

  // Global keyboard shortcuts: Hold Tab (Weapon Wheel), D (Dead Eye), J (Arthur's Ledger)
  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null): boolean => {
      const el = target as HTMLElement | null;
      if (!el) return false;
      const tag = el.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || el.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === 'Tab') {
        if (isTypingTarget(e.target)) return;
        e.preventDefault();
        if (!e.repeat && !wheelHeldRef.current) {
          wheelHeldRef.current = true;
          setLedgerOpen(false);
          setActiveSlotIdx(null);
          setWheelOpen(true);
          foleySynth.play('wheelOpen');
        }
        return;
      }

      if (isTypingTarget(e.target)) return;

      const lower = e.key.toLowerCase();
      if (lower === 'd' && !e.repeat) {
        e.preventDefault();
        toggleDeadEye();
      } else if (lower === 'j' && !e.repeat) {
        e.preventDefault();
        toggleLedger();
      } else if (e.key === 'Escape') {
        if (wheelOpen) {
          setWheelOpen(false);
          wheelHeldRef.current = false;
        } else if (ledgerOpen) {
          setLedgerOpen(false);
          foleySynth.play('pageTurn');
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Tab' && wheelHeldRef.current) {
        e.preventDefault();
        wheelHeldRef.current = false;
        const slotIdx = activeSlotRef.current;
        const ring = WHEEL_RINGS[wheelRingRef.current];
        if (slotIdx !== null && ring?.slots[slotIdx]) {
          foleySynth.play('wheelSelect');
          handleExecuteWheelSlot(ring.slots[slotIdx]);
        } else {
          setWheelOpen(false);
        }
      }
    };

    const clearHeld = () => {
      if (wheelHeldRef.current) {
        wheelHeldRef.current = false;
        setWheelOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearHeld);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearHeld);
    };
  }, [toggleDeadEye, toggleLedger, handleExecuteWheelSlot, wheelOpen, ledgerOpen]);

  // Report live interactive rects to Tauri v2 host for desktop click-through
  useEffect(() => {
    const report = () => {
      const nodes = document.querySelectorAll<HTMLElement>('[data-interactive-region]');
      const rects: InteractiveRect[] = [];
      nodes.forEach((node) => {
        const id = node.getAttribute('data-interactive-region');
        if (!id) return;
        const r = node.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) {
          rects.push({
            id,
            x: Math.round(r.left),
            y: Math.round(r.top),
            width: Math.round(r.width),
            height: Math.round(r.height),
          });
        }
      });
      bridgeRef.current?.reportInteractiveRects(rects);
    };

    const rafId = window.requestAnimationFrame(report);
    window.addEventListener('resize', report);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', report);
    };
  }, [wheelOpen, deadEyeActive, ledgerOpen, toasts.length]);

  const handleToggleLowBattery = () => {
    setLowBatterySim((prev) => {
      const next = !prev;
      bridgeRef.current?.setForceLowBattery(next);
      foleySynth.play(next ? 'deadEyeIn' : 'deadEyeOut');
      return next;
    });
  };

  return (
    <main
      data-testid="frontiershell-root"
      data-mode={overlayMode ? 'overlay' : 'preview'}
      className="relative w-screen h-screen overflow-hidden"
      style={{
        backgroundColor: overlayMode ? 'transparent' : '#11100E',
      }}
    >
      {/* Subtle Dark Frontier Atmospheric Backdrop (Browser Preview Mode Only; 100% Transparent in ?mode=overlay) */}
      {!overlayMode ? (
        <div aria-hidden="true" className="fixed inset-0 pointer-events-none overflow-hidden">
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 90% 70% at 50% 82%, rgba(168, 110, 50, 0.22) 0%, rgba(184, 29, 36, 0.12) 32%, rgba(29, 26, 23, 0.94) 72%, #11100E 100%)',
            }}
          />
          {/* Minimalist SVG Mesa Horizon Silhouette framing the transparent preview canvas */}
          <svg
            viewBox="0 0 1440 420"
            preserveAspectRatio="none"
            className="absolute bottom-0 inset-x-0 w-full h-[38vh] opacity-75"
          >
            <path
              d="M0 420 L0 265 L95 258 L145 190 L285 188 L335 248 L510 262 L570 218 L630 222 L680 278 L930 272 L995 178 L1190 176 L1255 246 L1440 238 L1440 420 Z"
              fill="#191613"
            />
            <path
              d="M0 420 L0 325 L190 302 L380 338 L610 352 L840 330 L1080 304 L1320 332 L1440 318 L1440 420 Z"
              fill="#11100E"
            />
          </svg>

          {/* Subtle Center Frontier Emblem & Key Hint (vanishes gracefully when Wheel/Ledger opens) */}
          <div
            className={`absolute inset-0 flex flex-col items-center justify-center text-center px-6 transition-opacity duration-300 ${
              wheelOpen || ledgerOpen ? 'opacity-0' : 'opacity-100'
            }`}
          >
            <span className="font-heading text-[11px] tracking-[0.28em] uppercase text-[#C89F5D]/65">
              FrontierOS · Transparent Overlay Canvas
            </span>
            <h1 className="mt-2 font-display text-3xl sm:text-4xl tracking-wider text-[#E6D9BE]/85">
              FrontierShell UI Lab
            </h1>
            <p className="mt-3 font-serif italic text-base text-[#C4B79E]/75 max-w-md">
              Hold Tab to draw the Weapon Wheel, press D for Dead Eye Focus, or press J to open
              Arthur&apos;s Ledger.
            </p>
          </div>
        </div>
      ) : null}

      {/* 2% GPU-Composited Animated Film Grain */}
      <div aria-hidden="true" className="frontier-film-grain fixed inset-0 z-10 pointer-events-none" />

      {/* 1. Dead Eye Mode Peripheral Vignette & Brass Pocket Watch */}
      <DeadEyeOverlay
        active={deadEyeActive}
        onExit={toggleDeadEye}
        onSessionComplete={handleDeadEyeComplete}
      />

      {/* 2. Diegetic Cores HUD + Honor Bar (Docked Bottom-Left) */}
      <CoresHud
        telemetry={telemetry}
        honor={honor}
        onOpenTelemetry={() => {
          setLedgerTab('telemetry');
          setWheelOpen(false);
          setLedgerOpen(true);
          foleySynth.play('pageTurn');
        }}
      />

      {/* 3. Telegram / Bounty Dispatches (Top-Right) */}
      <TelegramToastStack toasts={toasts} onDismiss={dismissToast} />

      {/* 4. The Weapon Wheel (Hold Tab or Toggle via Lab Controls) */}
      <WeaponWheel
        isOpen={wheelOpen}
        ringIndex={wheelRingIdx}
        activeSlotIndex={activeSlotIdx}
        onRingChange={setWheelRingIdx}
        onActiveSlotChange={setActiveSlotIdx}
        onExecuteSlot={handleExecuteWheelSlot}
        onClose={() => {
          setWheelOpen(false);
          wheelHeldRef.current = false;
        }}
      />

      {/* 5. Arthur's Ledger (Toggle with J) */}
      <ArthursLedger
        isOpen={ledgerOpen}
        activeTab={ledgerTab}
        onTabChange={setLedgerTab}
        onClose={() => {
          setLedgerOpen(false);
          foleySynth.play('pageTurn');
        }}
        bounties={bounties}
        onToggleBounty={handleToggleBounty}
        onAddBounty={handleAddBounty}
        telemetry={telemetry}
        honor={honor}
        onExecuteAction={executeShellAction}
      />

      {/* 6. Preview-Only Collapsible Lab Controls (Top-Left, omitted in ?mode=overlay) */}
      {!overlayMode ? (
        <LabControls
          wheelOpen={wheelOpen}
          deadEyeActive={deadEyeActive}
          ledgerOpen={ledgerOpen}
          lowBattery={lowBatterySim}
          muted={muted}
          volume={volume}
          onToggleWheel={toggleWheelPreview}
          onToggleDeadEye={toggleDeadEye}
          onToggleLedger={toggleLedger}
          onToggleLowBattery={handleToggleLowBattery}
          onSendMockToast={() => {
            foleySynth.play('wheelTick');
            bridgeRef.current?.triggerMockTelegram();
          }}
          onToggleMute={toggleMute}
          onVolumeChange={handleVolumeChange}
        />
      ) : null}

      {/* Quiet Bottom-Right Keymap Hint (Preview Only) */}
      {!overlayMode ? (
        <div
          aria-hidden="true"
          className="fixed bottom-5 right-5 z-20 hidden sm:flex items-center gap-3 font-mono text-[11px] text-[#C89F5D]/65 pointer-events-none"
        >
          <span>Hold Tab · Wheel</span>
          <span>/</span>
          <span>D · Dead Eye</span>
          <span>/</span>
          <span>J · Ledger</span>
        </div>
      ) : null}
    </main>
  );
}
