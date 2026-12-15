import { useEffect, useRef, useState } from 'react';
import { foleySynth } from '../audio/foleySynth';
import {
  cycleRingIndex,
  describeAnnularWedge,
  getSectorCentroid,
  resolveWheelSector,
  WHEEL_RINGS,
  WheelSlotItem,
} from '../utils/wheelMath';
import { WoodcutIcon } from './WoodcutIcons';

interface WeaponWheelProps {
  isOpen: boolean;
  ringIndex: number;
  activeSlotIndex: number | null;
  onRingChange: (nextRingIndex: number) => void;
  onActiveSlotChange: (slotIndex: number | null) => void;
  onExecuteSlot: (slot: WheelSlotItem) => void;
  onClose: () => void;
}

const SVG_SIZE = 460;
const CX = SVG_SIZE / 2;
const CY = SVG_SIZE / 2;
const INNER_R = 76;
const OUTER_R = 194;
const DEAD_ZONE_PX = 56;

export function WeaponWheel({
  isOpen,
  ringIndex,
  activeSlotIndex,
  onRingChange,
  onActiveSlotChange,
  onExecuteSlot,
  onClose,
}: WeaponWheelProps) {
  const wheelBoxRef = useRef<HTMLDivElement | null>(null);
  const lastSectorRef = useRef<number | null>(null);
  const lastWheelStepAtRef = useRef<number>(0);
  const [stampFeedback, setStampFeedback] = useState<{ label: string; key: number } | null>(null);

  const activeRing = WHEEL_RINGS[ringIndex] ?? WHEEL_RINGS[0];
  const hoveredSlot = activeSlotIndex !== null ? activeRing.slots[activeSlotIndex] ?? null : null;

  // Sync ref when closed/reopened
  useEffect(() => {
    if (!isOpen) {
      lastSectorRef.current = null;
    }
  }, [isOpen]);

  // Global scroll wheel & Q/E ring cycling while Weapon Wheel is open
  useEffect(() => {
    if (!isOpen) return;

    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) < 4) return;
      const now = performance.now();
      if (now - lastWheelStepAtRef.current < 160) return;
      lastWheelStepAtRef.current = now;
      e.preventDefault();
      const delta = e.deltaY > 0 ? 1 : -1;
      onRingChange(cycleRingIndex(ringIndex, delta));
      foleySynth.play('wheelTick');
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'q') {
        e.preventDefault();
        onRingChange(cycleRingIndex(ringIndex, -1));
        foleySynth.play('wheelTick');
      } else if (k === 'e') {
        e.preventDefault();
        onRingChange(cycleRingIndex(ringIndex, 1));
        foleySynth.play('wheelTick');
      } else if (k === 'escape') {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, ringIndex, onRingChange, onClose]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isOpen || !wheelBoxRef.current) return;
    const rect = wheelBoxRef.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const scale = rect.width / SVG_SIZE;
    const dx = (e.clientX - centerX) / Math.max(0.4, scale);
    const dy = (e.clientY - centerY) / Math.max(0.4, scale);

    const sector = resolveWheelSector(dx, dy, DEAD_ZONE_PX, 8);
    if (sector !== lastSectorRef.current) {
      lastSectorRef.current = sector;
      onActiveSlotChange(sector);
      if (sector !== null) {
        foleySynth.play('wheelTick');
      }
    }
  };

  const triggerSlotExecution = (slot: WheelSlotItem) => {
    setStampFeedback({ label: slot.label, key: Date.now() });
    foleySynth.play('wheelSelect');
    onExecuteSlot(slot);
    window.setTimeout(() => {
      setStampFeedback((prev) => (prev && Date.now() - prev.key >= 420 ? null : prev));
    }, 450);
  };

  return (
    <>
      {/* Ink-stamp confirmation ripple visible briefly even right after wheel closes */}
      {stampFeedback ? (
        <div
          key={stampFeedback.key}
          aria-hidden="true"
          className="fixed inset-0 z-50 pointer-events-none flex items-center justify-center"
        >
          <div className="ink-stamp-ring flex flex-col items-center justify-center w-44 h-44 rounded-full border-2 border-[#C89F5D] bg-[#11100E]/85 shadow-[0_0_40px_rgba(184,29,36,0.45)]">
            <span className="font-mono text-[10px] tracking-[0.22em] text-[#C89F5D] uppercase">
              Dispatched
            </span>
            <span className="mt-1 font-display text-lg text-[#E6D9BE] tracking-wide">
              {stampFeedback.label}
            </span>
          </div>
        </div>
      ) : null}

      {/* Main Weapon Wheel Radial Overlay */}
      <div
        role="dialog"
        aria-label="Frontier Weapon Wheel"
        aria-hidden={!isOpen}
        data-testid="weapon-wheel"
        data-open={isOpen ? 'true' : 'false'}
        data-ring={activeRing.id}
        onPointerMove={handlePointerMove}
        onClick={(e) => {
          if (e.target === e.currentTarget && isOpen) {
            onClose();
          }
        }}
        className={`fixed inset-0 z-40 flex flex-col items-center justify-center transition-opacity duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        style={{
          background:
            'radial-gradient(circle at center, rgba(17, 16, 14, 0.42) 0%, rgba(17, 16, 14, 0.72) 55%, rgba(11, 10, 9, 0.88) 100%)',
        }}
      >
        {/* Top Ring Switcher Strip (Arsenal · Camp · Provisions) */}
        <div
          className={`mb-3 flex items-center gap-1.5 px-3 py-1.5 bg-[#11100E]/92 border border-[#C89F5D]/35 rounded-[2px] shadow-[0_10px_28px_rgba(0,0,0,0.75)] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isOpen ? 'translate-y-0 scale-100' : '-translate-y-3 scale-95'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              onRingChange(cycleRingIndex(ringIndex, -1));
              foleySynth.play('wheelTick');
            }}
            aria-label="Previous Wheel Ring"
            className="px-2 py-1 font-mono text-[11px] text-[#C89F5D] hover:text-[#E6D9BE] cursor-pointer"
          >
            [Q]
          </button>

          {WHEEL_RINGS.map((ring, idx) => {
            const selected = idx === ringIndex;
            return (
              <button
                key={ring.id}
                type="button"
                onClick={() => {
                  onRingChange(idx);
                  foleySynth.play('wheelTick');
                }}
                aria-pressed={selected}
                className={`px-3.5 py-1 font-heading text-xs tracking-[0.14em] uppercase transition-colors whitespace-nowrap cursor-pointer ${
                  selected
                    ? 'bg-[#B81D24] text-[#E6D9BE] border border-[#C89F5D]/70'
                    : 'text-[#C89F5D]/75 hover:text-[#E6D9BE] border border-transparent'
                }`}
              >
                {ring.name}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => {
              onRingChange(cycleRingIndex(ringIndex, 1));
              foleySynth.play('wheelTick');
            }}
            aria-label="Next Wheel Ring"
            className="px-2 py-1 font-mono text-[11px] text-[#C89F5D] hover:text-[#E6D9BE] cursor-pointer"
          >
            [E]
          </button>
        </div>

        {/* Interactive Radial SVG Wheel Container */}
        <div
          ref={wheelBoxRef}
          data-interactive-region="weapon-wheel"
          className={`relative w-[min(460px,90vw)] h-[min(460px,90vw)] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isOpen ? 'scale-100' : 'scale-92'
          }`}
        >
          <svg
            viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
            className="w-full h-full overflow-visible drop-shadow-[0_18px_42px_rgba(0,0,0,0.85)]"
          >
            <defs>
              <radialGradient id="wheelWedgeActive" cx="50%" cy="50%" r="55%">
                <stop offset="0%" stopColor="#B81D24" stopOpacity="0.92" />
                <stop offset="72%" stopColor="#7C1419" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#3B0B0D" stopOpacity="0.98" />
              </radialGradient>
              <radialGradient id="wheelWedgeIdle" cx="50%" cy="50%" r="60%">
                <stop offset="0%" stopColor="#1D1A17" stopOpacity="0.92" />
                <stop offset="100%" stopColor="#11100E" stopOpacity="0.95" />
              </radialGradient>
            </defs>

            {/* Outer distressed brass hairline compass ring */}
            <circle
              cx={CX}
              cy={CY}
              r={OUTER_R + 14}
              fill="none"
              stroke="#C89F5D"
              strokeOpacity="0.32"
              strokeWidth="1"
              strokeDasharray="6 5"
            />
            <circle
              cx={CX}
              cy={CY}
              r={OUTER_R + 6}
              fill="none"
              stroke="#C89F5D"
              strokeOpacity="0.22"
              strokeWidth="0.75"
            />

            {/* 8 Radial Wedges */}
            {activeRing.slots.map((slot, idx) => {
              const isActive = activeSlotIndex === idx;
              const wedgePath = describeAnnularWedge(
                CX,
                CY,
                INNER_R,
                isActive ? OUTER_R + 8 : OUTER_R,
                idx,
                8,
                2.6,
              );
              const centroid = getSectorCentroid(
                CX,
                CY,
                isActive ? (INNER_R + OUTER_R) / 2 + 5 : (INNER_R + OUTER_R) / 2,
                idx,
                8,
              );

              return (
                <g
                  key={slot.id}
                  role="button"
                  tabIndex={isOpen ? 0 : -1}
                  aria-label={`${slot.label} — ${slot.subtitle}`}
                  data-testid={`wheel-slot-${idx}`}
                  data-active={isActive ? 'true' : 'false'}
                  onMouseEnter={() => {
                    if (lastSectorRef.current !== idx) {
                      lastSectorRef.current = idx;
                      onActiveSlotChange(idx);
                      foleySynth.play('wheelTick');
                    }
                  }}
                  onClick={() => triggerSlotExecution(slot)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      triggerSlotExecution(slot);
                    }
                  }}
                  className="cursor-pointer focus:outline-none"
                >
                  {/* Subtle crimson ink-bleed aura on hovered wedge */}
                  {isActive ? (
                    <path
                      d={describeAnnularWedge(CX, CY, INNER_R - 2, OUTER_R + 12, idx, 8, 1.4)}
                      fill="none"
                      stroke="#B81D24"
                      strokeOpacity="0.55"
                      strokeWidth="3.5"
                    />
                  ) : null}

                  <path
                    d={wedgePath}
                    fill={isActive ? 'url(#wheelWedgeActive)' : 'url(#wheelWedgeIdle)'}
                    stroke={isActive ? '#C89F5D' : 'rgba(200, 159, 93, 0.34)'}
                    strokeWidth={isActive ? 2 : 1.1}
                    style={{
                      transition: 'stroke 150ms ease, fill 150ms ease',
                    }}
                  />

                  {/* Woodcut icon & engraved label centered inside wedge */}
                  <foreignObject
                    x={centroid.x - 58}
                    y={centroid.y - 28}
                    width="116"
                    height="56"
                    className="pointer-events-none"
                  >
                    <div
                      className={`w-full h-full flex flex-col items-center justify-center text-center transition-transform duration-150 ${
                        isActive ? 'scale-105 text-[#E6D9BE]' : 'scale-100 text-[#C89F5D]/88'
                      }`}
                    >
                      <WoodcutIcon name={slot.icon} size={23} />
                      <span className="mt-1 font-heading text-[9.5px] font-semibold tracking-[0.03em] leading-none uppercase whitespace-nowrap max-w-[112px] truncate">
                        {slot.label}
                      </span>
                    </div>
                  </foreignObject>
                </g>
              );
            })}

            {/* Central Burnished Brass Reticle & Active Readout Hub */}
            <g className="pointer-events-none">
              <circle
                cx={CX}
                cy={CY}
                r={INNER_R - 6}
                fill="#11100E"
                fillOpacity="0.96"
                stroke="#C89F5D"
                strokeWidth="1.6"
              />
              <circle
                cx={CX}
                cy={CY}
                r={INNER_R - 12}
                fill="none"
                stroke="#C89F5D"
                strokeOpacity="0.35"
                strokeWidth="0.8"
                strokeDasharray="2 4"
              />
              {/* 4 cardinal brass reticle ticks */}
              <line x1={CX} y1={CY - INNER_R + 6} x2={CX} y2={CY - INNER_R + 15} stroke="#C89F5D" strokeWidth="1.4" />
              <line x1={CX} y1={CY + INNER_R - 6} x2={CX} y2={CY + INNER_R - 15} stroke="#C89F5D" strokeWidth="1.4" />
              <line x1={CX - INNER_R + 6} y1={CY} x2={CX - INNER_R + 15} y2={CY} stroke="#C89F5D" strokeWidth="1.4" />
              <line x1={CX + INNER_R - 6} y1={CY} x2={CX + INNER_R - 15} y2={CY} stroke="#C89F5D" strokeWidth="1.4" />

              <foreignObject x={CX - 58} y={CY - 44} width="116" height="88">
                <div className="w-full h-full flex flex-col items-center justify-center text-center px-1">
                  <span className="font-mono text-[9px] tracking-[0.18em] text-[#C89F5D]/80 uppercase">
                    {activeRing.name}
                  </span>
                  <span
                    data-testid="wheel-center-label"
                    className="mt-1 font-display text-[15px] leading-tight text-[#E6D9BE] truncate max-w-[108px]"
                  >
                    {hoveredSlot ? hoveredSlot.label : 'Dead Zone'}
                  </span>
                  <span className="mt-0.5 font-serif italic text-[11px] leading-tight text-[#C89F5D]/90 line-clamp-2">
                    {hoveredSlot ? hoveredSlot.subtitle : 'Move cursor to draw'}
                  </span>
                </div>
              </foreignObject>
            </g>
          </svg>
        </div>

        {/* Subtle Bottom Control Legend */}
        <p className="mt-2 font-mono text-[11px] tracking-wide text-[#E6D9BE]/70">
          Release Tab or Click Slot to Execute · Scroll or Q/E to Switch Ring · Esc to Holster
        </p>
      </div>
    </>
  );
}
