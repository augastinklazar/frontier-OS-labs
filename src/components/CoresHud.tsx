import { useEffect, useState } from 'react';
import { ShellTelemetry } from '../bridge/shellBridge';
import { computeCoreReadings, getHonorTitle } from '../utils/frontierState';
import { WoodcutIcon } from './WoodcutIcons';

interface CoresHudProps {
  telemetry: ShellTelemetry;
  honor: number;
  visible: boolean;
  pinned?: boolean;
  onOpenTelemetry: () => void;
}

function CircularCore({
  icon,
  percent,
  label,
  critical = false,
}: {
  icon: 'core-heart' | 'core-bolt' | 'core-eye';
  percent: number;
  label: string;
  critical?: boolean;
}) {
  const radius = 20;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percent));
  const strokeOffset = circumference * (1 - clamped / 100);

  const ringColor = critical ? '#B81D24' : clamped < 35 ? '#A86E32' : '#E6D9BE';
  const iconColor = critical ? '#B81D24' : '#E6D9BE';

  return (
    <div
      className={`relative w-12 h-12 flex items-center justify-center ${
        critical ? 'core-critical-pulse' : ''
      }`}
      data-testid={`core-${icon}`}
      data-critical={critical ? 'true' : 'false'}
      aria-label={`${label}: ${clamped}%`}
    >
      <svg viewBox="0 0 48 48" className="w-12 h-12 drop-shadow-[0_4px_10px_rgba(0,0,0,0.8)]">
        {/* Ink-black circular medallion socket */}
        <circle cx="24" cy="24" r="22" fill="#11100E" fillOpacity="0.92" />
        {/* Empty outer ring track */}
        <circle
          cx="24"
          cy="24"
          r={radius}
          fill="none"
          stroke="#C89F5D"
          strokeOpacity="0.22"
          strokeWidth="3.2"
        />
        {/* Live outer drain ring */}
        <circle
          cx="24"
          cy="24"
          r={radius}
          fill="none"
          stroke={ringColor}
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeOffset}
          transform="rotate(-90 24 24)"
          style={{ transition: 'stroke-dashoffset 450ms cubic-bezier(0.22, 1, 0.36, 1), stroke 250ms ease' }}
        />
        {/* Inner brass hairline ring */}
        <circle
          cx="24"
          cy="24"
          r="15.5"
          fill={critical ? 'rgba(184, 29, 36, 0.22)' : '#1D1A17'}
          stroke={critical ? '#B81D24' : '#C89F5D'}
          strokeOpacity={critical ? 0.9 : 0.45}
          strokeWidth="1"
        />
      </svg>

      {/* Center Core Woodcut Emblem */}
      <span
        className="absolute inset-0 flex items-center justify-center pointer-events-none"
        style={{ color: iconColor }}
      >
        <WoodcutIcon name={icon} size={17} />
      </span>
    </div>
  );
}

/**
 * Diegetic Cores HUD (Docked bottom-left):
 * - 3 authentic RDR2 circular cores with outer drain rings:
 *   Heart (Battery %, crimson pulse < 20%), Bolt (CPU headroom), Eye (RAM headroom).
 * - Compact Burnished Brass Honor Bar micro-track underneath.
 * - Hover / focus reveals a sleek dark-ink readout tooltip.
 */
export function CoresHud({
  telemetry,
  honor,
  visible,
  pinned = false,
  onOpenTelemetry,
}: CoresHudProps) {
  const [hovered, setHovered] = useState(false);
  const cores = computeCoreReadings(telemetry);
  const clampedHonor = Math.max(0, Math.min(100, honor));

  useEffect(() => {
    if (!visible) {
      setHovered(false);
    }
  }, [visible]);

  const showTooltip = visible && hovered;

  return (
    <div
      data-interactive-region={visible ? 'cores-hud' : undefined}
      data-testid="cores-hud"
      data-visible={visible ? 'true' : 'false'}
      data-pinned={pinned ? 'true' : 'false'}
      aria-hidden={!visible}
      className={`fixed bottom-5 left-5 z-20 pointer-events-none transition-[opacity,transform,visibility] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        visible
          ? 'opacity-100 translate-y-0 visible'
          : 'opacity-0 translate-y-2 invisible select-none'
      }`}
    >
      {/* Sleek Dark-Ink Hover Readout Tooltip (purely visual, never blocks background clicks) */}
      <div
        role="tooltip"
        aria-hidden={!showTooltip}
        data-testid="cores-tooltip"
        data-visible={showTooltip ? 'true' : 'false'}
        className={`mb-2.5 w-60 p-3 bg-[#11100E]/95 border border-[#C89F5D]/50 rounded-[2px] shadow-[0_14px_32px_rgba(0,0,0,0.85)] text-[#E6D9BE] pointer-events-none transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          showTooltip ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'
        }`}
      >
        <div className="flex items-center justify-between border-b border-[#C89F5D]/25 pb-1.5">
          <span className="font-heading text-[11px] tracking-[0.14em] uppercase text-[#C89F5D]">
            System Cores
          </span>
          <span className="font-mono text-[10px] text-[#A89A82]">
            {telemetry.gpuFrameMs}ms Iris Xe
          </span>
        </div>

        <dl className="mt-2 space-y-1.5 font-mono text-xs tabular-nums">
          <div className="flex items-center justify-between">
            <dt className="font-serif text-[#C4B79E]">Heart (Battery)</dt>
            <dd className={cores.heartCritical ? 'text-[#B81D24] font-semibold' : 'text-[#E6D9BE]'}>
              {cores.heartPercent}% {cores.heartCritical ? '· LOW' : ''}
            </dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="font-serif text-[#C4B79E]">Bolt (CPU Headroom)</dt>
            <dd className="text-[#E6D9BE]">{cores.boltPercent}%</dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="font-serif text-[#C4B79E]">Eye (RAM Headroom)</dt>
            <dd className="text-[#E6D9BE]">
              {cores.eyePercent}% ({telemetry.ramUsedGb}GB)
            </dd>
          </div>
          <div className="pt-1.5 mt-1.5 border-t border-[#C89F5D]/20 flex items-center justify-between">
            <dt className="font-serif italic text-[#C89F5D]">{getHonorTitle(clampedHonor)}</dt>
            <dd className="text-[#C89F5D]">{clampedHonor}/100</dd>
          </div>
        </dl>
      </div>

      {/* Clickable 3-Core Cluster + Compact Honor Bar */}
      <button
        type="button"
        tabIndex={visible ? 0 : -1}
        disabled={!visible}
        onClick={onOpenTelemetry}
        onMouseEnter={() => visible && setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={() => visible && setHovered(true)}
        onBlur={() => setHovered(false)}
        aria-label={`System Cores: Battery ${cores.heartPercent}%, CPU Headroom ${cores.boltPercent}%, RAM Headroom ${cores.eyePercent}%, Honor ${clampedHonor}. Click to open Telemetry Ledger.`}
        className={`group flex flex-col items-start gap-2.5 p-2 rounded-[3px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C89F5D] ${
          visible ? 'pointer-events-auto cursor-pointer' : 'pointer-events-none'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <CircularCore
            icon="core-heart"
            percent={cores.heartPercent}
            label="Heart Battery Core"
            critical={cores.heartCritical}
          />
          <CircularCore
            icon="core-bolt"
            percent={cores.boltPercent}
            label="Bolt CPU Headroom Core"
          />
          <CircularCore
            icon="core-eye"
            percent={cores.eyePercent}
            label="Eye RAM Headroom Core"
          />
        </div>

        {/* Compact Burnished Brass Honor Bar Micro-Track */}
        <div
          className="w-[166px] flex flex-col gap-1"
          data-testid="honor-bar"
          data-honor={clampedHonor}
        >
          <div className="relative h-2 w-full bg-[#11100E]/92 border border-[#C89F5D]/40 rounded-[1px] overflow-visible shadow-[0_3px_10px_rgba(0,0,0,0.75)]">
            {/* Crimson low-honor left notch & brass fill */}
            <div
              className="h-full bg-[#C89F5D] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{ width: `${clampedHonor}%` }}
            />
            {/* Center neutral tick */}
            <span
              aria-hidden="true"
              className="absolute top-0 bottom-0 left-1/2 w-[1px] bg-[#11100E]/80"
            />
            {/* Sliding Stetson Cowboy Hat Honor Marker */}
            <span
              aria-hidden="true"
              className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 text-[#E6D9BE] drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{ left: `${clampedHonor}%` }}
            >
              <WoodcutIcon name="honor-hat" size={18} />
            </span>
          </div>
          <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-[#E6D9BE]/70">
            <span className="font-heading tracking-[0.14em] uppercase text-[#C89F5D]/85">
              Honor
            </span>
            <span>{clampedHonor}</span>
          </div>
        </div>
      </button>
    </div>
  );
}
