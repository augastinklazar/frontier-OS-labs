import { useState } from 'react';
import { ChevronDown, ChevronUp, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import {
  CAMP_STATIONS,
  CampAtmosphereState,
  CampStationId,
  CampTimePhase,
  formatClock24,
  PHASE_PRESET_HOURS,
} from '../utils/campClock';

interface CampDebugPillProps {
  atmosphere: CampAtmosphereState;
  isLiveClock: boolean;
  simulatedCpu: number | null;
  currentCpu: number;
  simulatedAudio: number;
  activeStation: CampStationId | null;
  muted: boolean;
  onScrubHours: (hours: number) => void;
  onResetLiveClock: () => void;
  onCpuChange: (cpu: number | null) => void;
  onAudioPulseChange: (val: number) => void;
  onSelectStation: (id: CampStationId) => void;
  onToggleWheel: () => void;
  onToggleLedger: () => void;
  onToggleMute: () => void;
}

const PHASE_BUTTONS: Array<{ id: CampTimePhase; label: string }> = [
  { id: 'dawn', label: 'Dawn' },
  { id: 'day', label: 'Day' },
  { id: 'dusk', label: 'Dusk' },
  { id: 'evening', label: 'Evening' },
  { id: 'midnight', label: 'Midnight' },
];

const STATION_SHORT_LABELS: Record<CampStationId, string> = {
  tent: '1 · Tent',
  table: '2 · Table',
  pavilion: '3 · Pavilion',
  bounty: '4 · Bounty',
  horizon: '5 · Horizon',
  watch: '6 · Watch',
};

/**
 * Tiny collapsible top-left Debug Pill for AI Studio preview.
 * Auto-hidden when ?mode=desktop (or ?mode=overlay) is in the URL.
 */
export function CampDebugPill({
  atmosphere,
  isLiveClock,
  simulatedCpu,
  currentCpu,
  simulatedAudio,
  activeStation,
  muted,
  onScrubHours,
  onResetLiveClock,
  onCpuChange,
  onAudioPulseChange,
  onSelectStation,
  onToggleWheel,
  onToggleLedger,
  onToggleMute,
}: CampDebugPillProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div
      data-testid="camp-debug-pill"
      className="fixed top-4 left-4 z-40 pointer-events-auto"
    >
      <div className="bg-[#11100E]/92 border border-[#C89F5D]/45 rounded-[2px] shadow-[0_12px_28px_rgba(0,0,0,0.72)] text-[#E6D9BE]">
        {/* Compact Header Pill */}
        <div className="flex items-center gap-2.5 px-3 py-1.5">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            aria-controls="camp-debug-panel"
            className="flex items-center gap-2 font-heading text-[11px] font-semibold tracking-[0.1em] uppercase text-[#C89F5D] hover:text-[#E6D9BE] transition-colors whitespace-nowrap cursor-pointer"
          >
            <span className="font-mono text-[#E6D9BE] tabular-nums">{formatClock24(atmosphere.hours)}</span>
            <span aria-hidden="true" className="text-[#C89F5D]/40">
              ·
            </span>
            <span>{atmosphere.phaseLabel}</span>
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          <span aria-hidden="true" className="text-[#C89F5D]/30">
            ·
          </span>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute Camp Audio' : 'Mute Camp Audio'}
            className="text-[#C89F5D] hover:text-[#E6D9BE] transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5 text-[#B81D24]" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* Expanded Debug Controls */}
        {expanded ? (
          <div
            id="camp-debug-panel"
            className="px-3.5 pb-3.5 pt-2.5 border-t border-[#C89F5D]/20 w-[360px] space-y-3"
          >
            {/* 1. Time of Day Scrubber + 5 Phase Presets */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="camp-time-slider" className="font-heading text-[10px] tracking-[0.12em] uppercase text-[#C89F5D]">
                  Time of Day {isLiveClock ? '(Live Clock)' : '(Override)'}
                </label>
                <div className="flex items-center gap-2">
                  <span data-testid="debug-clock-readout" className="font-mono text-xs tabular-nums text-[#E6D9BE]">
                    {formatClock24(atmosphere.hours)}
                  </span>
                  {!isLiveClock ? (
                    <button
                      type="button"
                      onClick={onResetLiveClock}
                      aria-label="Reset to Live Local Clock"
                      title="Return to Live Local Clock"
                      className="text-[#C89F5D] hover:text-[#E6D9BE] cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                  ) : null}
                </div>
              </div>
              <input
                id="camp-time-slider"
                type="range"
                min={0}
                max={23.98}
                step={0.05}
                value={atmosphere.hours}
                onChange={(e) => onScrubHours(parseFloat(e.target.value))}
                className="frontier-slider w-full"
              />
              <div className="grid grid-cols-5 gap-1">
                {PHASE_BUTTONS.map((p) => {
                  const active = atmosphere.phase === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onScrubHours(PHASE_PRESET_HOURS[p.id])}
                      aria-pressed={active}
                      className={`py-1 font-heading text-[9.5px] tracking-[0.04em] uppercase border rounded-[2px] transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-[#B81D24] border-[#C89F5D] text-[#E6D9BE]'
                          : 'border-[#C89F5D]/28 text-[#C4B79E] hover:border-[#C89F5D] hover:text-[#E6D9BE]'
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Simulated CPU Load & Audio Pulse */}
            <div className="grid grid-cols-2 gap-3 pt-1 border-t border-[#C89F5D]/15">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label htmlFor="camp-cpu-slider" className="font-mono text-[10px] text-[#A89A82]">
                    Sim CPU
                  </label>
                  <span className="font-mono text-[10px] tabular-nums text-[#C89F5D]">
                    {simulatedCpu ?? currentCpu}%
                  </span>
                </div>
                <input
                  id="camp-cpu-slider"
                  type="range"
                  min={5}
                  max={98}
                  step={1}
                  value={simulatedCpu ?? currentCpu}
                  onChange={(e) => onCpuChange(parseInt(e.target.value, 10))}
                  className="frontier-slider w-full"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label htmlFor="camp-audio-slider" className="font-mono text-[10px] text-[#A89A82]">
                    Audio Pulse
                  </label>
                  <span className="font-mono text-[10px] tabular-nums text-[#C89F5D]">
                    {Math.round(simulatedAudio * 100)}%
                  </span>
                </div>
                <input
                  id="camp-audio-slider"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={simulatedAudio}
                  onChange={(e) => onAudioPulseChange(parseFloat(e.target.value))}
                  className="frontier-slider w-full"
                />
              </div>
            </div>

            {/* 3. Direct Station Quick-Test Grid */}
            <div className="pt-1.5 border-t border-[#C89F5D]/15 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-heading text-[10px] tracking-[0.12em] uppercase text-[#C89F5D]">
                  Camp Stations
                </span>
                <div className="flex items-center gap-2 font-mono text-[10px]">
                  <button
                    type="button"
                    onClick={onToggleWheel}
                    className="text-[#C4B79E] hover:text-[#E6D9BE] underline decoration-[#C89F5D]/40 cursor-pointer"
                  >
                    Wheel [Tab]
                  </button>
                  <button
                    type="button"
                    onClick={onToggleLedger}
                    className="text-[#C4B79E] hover:text-[#E6D9BE] underline decoration-[#C89F5D]/40 cursor-pointer"
                  >
                    Ledger [J]
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {CAMP_STATIONS.map((s) => {
                  const isSelected = activeStation === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => onSelectStation(s.id)}
                      aria-pressed={isSelected}
                      className={`px-1.5 py-1.5 font-mono text-[10px] border rounded-[2px] transition-colors whitespace-nowrap cursor-pointer ${
                        isSelected
                          ? 'bg-[#E6D9BE] text-[#11100E] border-[#C89F5D] font-semibold'
                          : 'border-[#C89F5D]/30 text-[#E6D9BE] hover:border-[#C89F5D]'
                      }`}
                    >
                      {STATION_SHORT_LABELS[s.id]}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
