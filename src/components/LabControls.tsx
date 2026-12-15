import { useState } from 'react';
import { ChevronDown, ChevronUp, Volume2, VolumeX } from 'lucide-react';

interface LabControlsProps {
  wheelOpen: boolean;
  deadEyeActive: boolean;
  ledgerOpen: boolean;
  lowBattery: boolean;
  muted: boolean;
  volume: number;
  onToggleWheel: () => void;
  onToggleDeadEye: () => void;
  onToggleLedger: () => void;
  onToggleLowBattery: () => void;
  onSendMockToast: () => void;
  onToggleMute: () => void;
  onVolumeChange: (vol: number) => void;
}

/**
 * Tiny collapsible "Lab Controls" bar in the top-left for browser preview testing.
 * Automatically omitted when ?mode=overlay is present for Tauri v2 WebView2 embedding.
 */
export function LabControls({
  wheelOpen,
  deadEyeActive,
  ledgerOpen,
  lowBattery,
  muted,
  volume,
  onToggleWheel,
  onToggleDeadEye,
  onToggleLedger,
  onToggleLowBattery,
  onSendMockToast,
  onToggleMute,
  onVolumeChange,
}: LabControlsProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div
      data-interactive-region="lab-controls"
      data-testid="lab-controls"
      className="fixed top-4 left-4 z-50 pointer-events-auto"
    >
      <div className="bg-[#11100E]/94 border border-[#C89F5D]/45 rounded-[2px] shadow-[0_12px_28px_rgba(0,0,0,0.75)] text-[#E6D9BE]">
        {/* Compact Header Toggle */}
        <div className="flex items-center gap-2 px-3 py-1.5">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            aria-controls="lab-controls-panel"
            className="flex items-center gap-2 font-heading text-[11px] font-semibold tracking-[0.14em] uppercase text-[#C89F5D] hover:text-[#E6D9BE] transition-colors whitespace-nowrap cursor-pointer"
          >
            <span>Lab Controls</span>
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          <span aria-hidden="true" className="text-[#C89F5D]/30">
            ·
          </span>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute Foley Audio' : 'Mute Foley Audio'}
            title={muted ? 'Unmute Foley Audio' : 'Mute Foley Audio'}
            className="text-[#C89F5D] hover:text-[#E6D9BE] transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5 text-[#B81D24]" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* Collapsible Preview Actions */}
        {expanded ? (
          <div
            id="lab-controls-panel"
            className="px-3 pb-3 pt-2 border-t border-[#C89F5D]/20 flex flex-col gap-2 w-[324px]"
          >
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={onToggleWheel}
                aria-pressed={wheelOpen}
                className={`px-1.5 py-1.5 font-heading text-[10px] tracking-[0.04em] uppercase border rounded-[2px] transition-colors whitespace-nowrap text-center cursor-pointer ${
                  wheelOpen
                    ? 'bg-[#B81D24] border-[#C89F5D] text-[#E6D9BE]'
                    : 'border-[#C89F5D]/30 text-[#E6D9BE] hover:border-[#C89F5D]'
                }`}
              >
                Wheel [Tab]
              </button>
              <button
                type="button"
                onClick={onToggleDeadEye}
                aria-pressed={deadEyeActive}
                className={`px-1.5 py-1.5 font-heading text-[10px] tracking-[0.04em] uppercase border rounded-[2px] transition-colors whitespace-nowrap text-center cursor-pointer ${
                  deadEyeActive
                    ? 'bg-[#A86E32] border-[#E6D9BE] text-[#11100E] font-bold'
                    : 'border-[#C89F5D]/30 text-[#E6D9BE] hover:border-[#C89F5D]'
                }`}
              >
                Dead Eye [D]
              </button>
              <button
                type="button"
                onClick={onToggleLedger}
                aria-pressed={ledgerOpen}
                className={`px-1.5 py-1.5 font-heading text-[10px] tracking-[0.04em] uppercase border rounded-[2px] transition-colors whitespace-nowrap text-center cursor-pointer ${
                  ledgerOpen
                    ? 'bg-[#E6D9BE] border-[#C89F5D] text-[#11100E] font-bold'
                    : 'border-[#C89F5D]/30 text-[#E6D9BE] hover:border-[#C89F5D]'
                }`}
              >
                Ledger [J]
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={onToggleLowBattery}
                aria-pressed={lowBattery}
                className={`px-2 py-1.5 font-serif text-xs border rounded-[2px] transition-colors whitespace-nowrap cursor-pointer ${
                  lowBattery
                    ? 'bg-[#B81D24]/25 border-[#B81D24] text-[#F5C6C8]'
                    : 'border-[#C89F5D]/25 text-[#C4B79E] hover:text-[#E6D9BE]'
                }`}
              >
                {lowBattery ? 'Battery: 12%' : 'Low Bat (<15%)'}
              </button>
              <button
                type="button"
                onClick={onSendMockToast}
                className="px-2 py-1.5 font-serif text-xs border border-[#C89F5D]/30 text-[#E6D9BE] hover:bg-[#C89F5D]/15 rounded-[2px] transition-colors whitespace-nowrap cursor-pointer"
              >
                Mock Telegram
              </button>
            </div>

            {/* Master Foley Audio Volume */}
            <div className="pt-1 flex items-center gap-2.5">
              <label htmlFor="foley-volume-slider" className="font-mono text-[10px] text-[#A89A82] whitespace-nowrap">
                Foley
              </label>
              <input
                id="foley-volume-slider"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
                className="frontier-slider flex-1"
              />
              <span className="font-mono text-[10px] tabular-nums text-[#C89F5D] w-7 text-right">
                {muted ? '0%' : `${Math.round(volume * 100)}%`}
              </span>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
