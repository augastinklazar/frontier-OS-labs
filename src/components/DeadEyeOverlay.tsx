import { useEffect, useState } from 'react';
import { foleySynth } from '../audio/foleySynth';
import { formatTimerMMSS } from '../utils/frontierState';

interface DeadEyeOverlayProps {
  active: boolean;
  onExit: () => void;
  onSessionComplete: (minutes: number) => void;
}

const PRESETS = [
  { label: '25m', seconds: 25 * 60 },
  { label: '50m', seconds: 50 * 60 },
];

/**
 * Dead Eye Mode:
 * - 600ms amber-sepia peripheral vignette wash (#A86E32 / #B81D24) leaving the center 100% clear.
 * - Minimalist burnished brass Pocket Watch Focus Timer at top-center.
 */
export function DeadEyeOverlay({ active, onExit, onSessionComplete }: DeadEyeOverlayProps) {
  const [presetSeconds, setPresetSeconds] = useState<number>(25 * 60);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(25 * 60);
  const [running, setRunning] = useState<boolean>(false);

  // Tick timer when running
  useEffect(() => {
    if (!running || !active) return;

    const id = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          setRunning(false);
          foleySynth.play('bountyComplete');
          onSessionComplete(Math.round(presetSeconds / 60));
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(id);
  }, [running, active, presetSeconds, onSessionComplete]);

  // Pause timer if Dead Eye is closed
  useEffect(() => {
    if (!active) {
      setRunning(false);
    }
  }, [active]);

  const progress = presetSeconds > 0 ? 1 - remainingSeconds / presetSeconds : 0;
  const elapsedSeconds = presetSeconds - remainingSeconds;
  const sweepAngleDeg = (elapsedSeconds % 60) * 6;
  const arcCircumference = 2 * Math.PI * 22;

  const selectPreset = (seconds: number) => {
    setRunning(false);
    setPresetSeconds(seconds);
    setRemainingSeconds(seconds);
    foleySynth.play('wheelTick');
  };

  const handleReset = () => {
    setRunning(false);
    setRemainingSeconds(presetSeconds);
    foleySynth.play('deadEyeOut');
  };

  const handleCompleteNow = () => {
    setRunning(false);
    setRemainingSeconds(presetSeconds);
    foleySynth.play('bountyComplete');
    onSessionComplete(Math.round(presetSeconds / 60));
  };

  return (
    <div
      data-testid="dead-eye-overlay"
      data-active={active ? 'true' : 'false'}
      className="fixed inset-0 z-30 pointer-events-none"
    >
      {/* 600ms Amber-Sepia Peripheral Vignette Wash (100% clear center for active work) */}
      <div
        aria-hidden="true"
        className={`absolute inset-0 transition-opacity duration-[600ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          active ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          background:
            'radial-gradient(ellipse 72% 68% at 50% 50%, rgba(168, 110, 50, 0) 46%, rgba(168, 110, 50, 0.22) 76%, rgba(184, 29, 36, 0.44) 100%)',
          boxShadow: 'inset 0 0 120px rgba(17, 16, 14, 0.65)',
        }}
      />

      {/* Minimalist Brass Pocket Watch Focus Timer Docked Top-Center */}
      <div
        data-interactive-region={active ? 'dead-eye-watch' : undefined}
        aria-hidden={!active}
        className={`fixed top-4 left-1/2 -translate-x-1/2 transition-all duration-[520ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          active
            ? 'opacity-100 translate-y-0 pointer-events-auto'
            : 'opacity-0 -translate-y-6 pointer-events-none'
        }`}
      >
        <div className="relative flex items-center gap-4 px-4 py-2.5 bg-[#11100E]/94 border border-[#C89F5D]/60 rounded-[3px] shadow-[0_14px_34px_rgba(0,0,0,0.82)] text-[#E6D9BE]">
          {/* Brass Pocket Watch Dial with Smooth Sweep Hand */}
          <div className="relative shrink-0 w-14 h-14 flex items-center justify-center">
            <svg viewBox="0 0 60 64" className="w-14 h-14 overflow-visible" aria-hidden="true">
              {/* Pocket watch crown & bow ring */}
              <rect x="27" y="1" width="6" height="4.5" rx="1" fill="#C89F5D" />
              <circle cx="30" cy="4" r="4.8" fill="none" stroke="#C89F5D" strokeWidth="1.4" />
              {/* Outer burnished brass casing */}
              <circle cx="30" cy="34" r="25" fill="#1D1A17" stroke="#C89F5D" strokeWidth="2.2" />
              <circle cx="30" cy="34" r="22" fill="#11100E" stroke="#C89F5D" strokeOpacity="0.35" strokeWidth="0.8" />

              {/* Crimson focus progress arc */}
              <circle
                cx="30"
                cy="34"
                r="22"
                fill="none"
                stroke="#B81D24"
                strokeWidth="2.4"
                strokeDasharray={arcCircumference}
                strokeDashoffset={arcCircumference * (1 - progress)}
                transform="rotate(-90 30 34)"
                style={{ transition: 'stroke-dashoffset 400ms linear' }}
              />

              {/* 12 Brass Hour Ticks */}
              {Array.from({ length: 12 }).map((_, i) => {
                const ang = (i * 30 * Math.PI) / 180;
                const inner = i % 3 === 0 ? 15.5 : 17.5;
                return (
                  <line
                    key={i}
                    x1={30 + inner * Math.sin(ang)}
                    y1={34 - inner * Math.cos(ang)}
                    x2={30 + 20 * Math.sin(ang)}
                    y2={34 - 20 * Math.cos(ang)}
                    stroke="#C89F5D"
                    strokeOpacity={i % 3 === 0 ? 0.9 : 0.45}
                    strokeWidth={i % 3 === 0 ? 1.5 : 0.9}
                  />
                );
              })}

              {/* Sweep Hand */}
              <g
                style={{
                  transformOrigin: '30px 34px',
                  transform: `rotate(${sweepAngleDeg}deg)`,
                  transition: 'transform 350ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              >
                <line x1="30" y1="37" x2="30" y2="16" stroke="#C89F5D" strokeWidth="1.6" strokeLinecap="round" />
                <circle cx="30" cy="34" r="2.2" fill="#B81D24" stroke="#E6D9BE" strokeWidth="0.8" />
              </g>
            </svg>
          </div>

          {/* Timer Readout & Controls */}
          <div className="flex flex-col gap-1.5 min-w-[235px]">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-heading text-[11px] tracking-[0.16em] uppercase text-[#C89F5D]">
                Dead Eye Focus
              </span>
              <span
                data-testid="deadeye-timer-readout"
                className="font-mono text-xl font-semibold tabular-nums tracking-tight text-[#E6D9BE]"
              >
                {formatTimerMMSS(remainingSeconds)}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {/* 25m / 50m Presets */}
              <div className="inline-flex border border-[#C89F5D]/35 rounded-[2px] overflow-hidden">
                {PRESETS.map((p) => {
                  const selected = presetSeconds === p.seconds;
                  return (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => selectPreset(p.seconds)}
                      className={`px-2 py-1 font-mono text-[11px] transition-colors whitespace-nowrap cursor-pointer ${
                        selected
                          ? 'bg-[#C89F5D] text-[#11100E] font-semibold'
                          : 'text-[#C89F5D] hover:text-[#E6D9BE]'
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => {
                  setRunning((r) => !r);
                  foleySynth.play('wheelTick');
                }}
                className="px-2.5 py-1 font-heading text-[11px] tracking-[0.08em] uppercase bg-[#B81D24] text-[#E6D9BE] border border-[#C89F5D]/40 rounded-[2px] hover:bg-[#cf242c] transition-colors whitespace-nowrap cursor-pointer"
              >
                {running ? 'Pause' : 'Start'}
              </button>

              <button
                type="button"
                onClick={handleReset}
                className="px-2 py-1 font-serif text-xs border border-[#C89F5D]/30 text-[#C89F5D] hover:text-[#E6D9BE] rounded-[2px] transition-colors whitespace-nowrap cursor-pointer"
              >
                Reset
              </button>

              <button
                type="button"
                onClick={handleCompleteNow}
                title="Log completed focus session and advance Honor"
                className="px-2 py-1 font-serif text-xs border border-[#C89F5D]/45 text-[#E6D9BE] hover:bg-[#C89F5D]/20 rounded-[2px] transition-colors whitespace-nowrap cursor-pointer"
              >
                Log
              </button>

              <button
                type="button"
                onClick={onExit}
                aria-label="Exit Dead Eye Mode"
                className="ml-auto px-1.5 py-1 font-mono text-[11px] text-[#C89F5D]/80 hover:text-[#E6D9BE] cursor-pointer"
              >
                [D]
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
