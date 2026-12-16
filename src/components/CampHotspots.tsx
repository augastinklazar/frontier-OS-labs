import { useEffect, useState } from 'react';
import { foleySynth } from '../audio/foleySynth';
import {
  CAMP_STATIONS,
  CampStationId,
  projectImageToViewportPercent,
} from '../utils/campClock';

interface CampHotspotsProps {
  hoveredStation: CampStationId | null;
  activeStation: CampStationId | null;
  disabled: boolean;
  onHoverStation: (id: CampStationId | null) => void;
  onOpenStation: (id: CampStationId) => void;
}

/**
 * 6 Direct Clickable Physical Hotspots positioned directly on their painted landmarks
 * in the Clemens Point / Horseshoe Overlook 2.5D camp vista.
 * Uses exact cover-crop projection so pins stay locked at any viewport aspect ratio.
 */
export function CampHotspots({
  hoveredStation,
  activeStation,
  disabled,
  onHoverStation,
  onOpenStation,
}: CampHotspotsProps) {
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1440,
    h: typeof window !== 'undefined' ? window.innerHeight : 900,
  }));

  useEffect(() => {
    const onResize = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  if (disabled) return null;

  return (
    <div
      className="fixed inset-0 z-10 pointer-events-none"
      aria-label="Interactive Camp Stations"
      data-testid="camp-hotspots"
    >
      {CAMP_STATIONS.map((station, index) => {
        const { xPct, yPct } = projectImageToViewportPercent(
          station.imgX,
          station.imgY,
          viewport.w,
          viewport.h,
        );
        const isHovered = hoveredStation === station.id;
        const isActive = activeStation === station.id;
        const dimmed = activeStation !== null && !isActive;

        const promptPositionClass =
          station.promptAlign === 'bottom'
            ? 'top-full left-1/2 -translate-x-1/2 mt-2.5'
            : station.promptAlign === 'left'
              ? 'right-full top-1/2 -translate-y-1/2 mr-3'
              : 'bottom-full left-1/2 -translate-x-1/2 mb-2.5';

        return (
          <div
            key={station.id}
            style={{
              left: `${xPct}%`,
              top: `${yPct}%`,
            }}
            className={`absolute -translate-x-1/2 -translate-y-1/2 transition-opacity duration-300 ${
              dimmed ? 'opacity-20 pointer-events-none' : 'opacity-100 pointer-events-auto'
            }`}
          >
            <button
              type="button"
              data-testid={`camp-station-${station.id}`}
              data-hovered={isHovered ? 'true' : 'false'}
              aria-label={`${station.objectName}: ${station.title}`}
              onMouseEnter={() => {
                onHoverStation(station.id);
                foleySynth.play('stationHover');
              }}
              onMouseLeave={() => {
                if (hoveredStation === station.id) onHoverStation(null);
              }}
              onFocus={() => {
                onHoverStation(station.id);
                foleySynth.play('stationHover');
              }}
              onBlur={() => {
                if (hoveredStation === station.id) onHoverStation(null);
              }}
              onClick={() => onOpenStation(station.id)}
              className="group relative flex items-center justify-center w-16 h-16 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C89F5D]/80 cursor-pointer"
            >
              {/* Subtle Multi-Layer RDR2 Parchment / Burnished Brass / Sepia Blurry Bloom */}
              <span
                aria-hidden="true"
                data-testid={`camp-bloom-${station.id}`}
                style={{ animationDelay: `${index * 0.72}s` }}
                className={`relative flex items-center justify-center w-14 h-14 pointer-events-none transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  isHovered || isActive ? 'scale-125' : 'scale-100 camp-bloom-breathe'
                }`}
              >
                {/* Wide soft sepia-amber atmospheric halation */}
                <span
                  className={`absolute inset-0 rounded-full blur-[10px] transition-opacity duration-300 ${
                    isHovered || isActive ? 'opacity-100' : 'opacity-80'
                  }`}
                  style={{
                    background:
                      'radial-gradient(circle, rgba(230, 217, 190, 0.42) 0%, rgba(200, 159, 93, 0.34) 36%, rgba(168, 110, 50, 0.16) 64%, rgba(168, 110, 50, 0) 82%)',
                  }}
                />
                {/* Soft mid burnished-brass bloom */}
                <span
                  className={`absolute w-8 h-8 rounded-full blur-[5px] transition-all duration-300 ${
                    isHovered || isActive ? 'scale-115 opacity-100' : 'scale-100 opacity-85'
                  }`}
                  style={{
                    background:
                      'radial-gradient(circle, rgba(246, 232, 200, 0.68) 0%, rgba(200, 159, 93, 0.44) 48%, rgba(168, 110, 50, 0) 82%)',
                  }}
                />
                {/* Delicate sunlit-parchment focal glint (softly blurred, no hard edges) */}
                <span
                  className={`absolute w-3.5 h-3.5 rounded-full blur-[2px] transition-all duration-300 ${
                    isHovered || isActive ? 'scale-125 opacity-95' : 'scale-100 opacity-75'
                  }`}
                  style={{
                    background:
                      'radial-gradient(circle, rgba(255, 246, 224, 0.92) 0%, rgba(230, 217, 190, 0.55) 55%, rgba(200, 159, 93, 0) 100%)',
                  }}
                />
              </span>

              {/* RDR2-Style Ink & Burnished Brass Hover Prompt */}
              <span
                role="tooltip"
                aria-hidden={!isHovered}
                data-testid={`station-prompt-${station.id}`}
                className={`pointer-events-none absolute ${promptPositionClass} z-20 w-max max-w-[260px] px-3.5 py-2 bg-[#11100E]/95 border border-[#C89F5D]/65 rounded-[2px] shadow-[0_14px_32px_rgba(0,0,0,0.85)] text-left transition-all duration-180 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  isHovered && !activeStation
                    ? 'opacity-100 translate-y-0 scale-100'
                    : 'opacity-0 translate-y-1.5 scale-95'
                }`}
              >
                <span className="block font-mono text-[9.5px] tracking-[0.14em] uppercase text-[#C89F5D]">
                  [Click · {station.shortcut}] {station.objectName}
                </span>
                <span className="mt-0.5 block font-display text-[14px] leading-tight text-[#E6D9BE]">
                  {station.title}
                </span>
                <span className="mt-0.5 block font-serif italic text-[11.5px] leading-snug text-[#C4B79E]">
                  {station.subtitle}
                </span>
              </span>
            </button>
          </div>
        );
      })}
    </div>
  );
}
