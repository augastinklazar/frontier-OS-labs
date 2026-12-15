import { LivelyTrackInfo } from '../lively/livelyBridge';

interface NowPlayingStripProps {
  track: LivelyTrackInfo | null;
  audioEnergy: number;
}

/**
 * Aged-parchment (#E6D9BE) & ink (#11100E) "Now Playing" strip with torn-paper SVG edges.
 * Smoothly reveals in the top-left when media is active and auto-hides cleanly when null.
 */
export function NowPlayingStrip({ track, audioEnergy }: NowPlayingStripProps) {
  const isVisible = Boolean(track);

  return (
    <aside
      aria-label="Now Playing"
      aria-hidden={!isVisible}
      data-testid="now-playing-strip"
      data-visible={isVisible ? 'true' : 'false'}
      className={`fixed top-5 left-5 z-20 max-w-[min(340px,calc(100vw-40px))] pointer-events-none transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        isVisible
          ? 'opacity-100 translate-y-0 translate-x-0'
          : 'opacity-0 -translate-y-2 -translate-x-2'
      }`}
    >
      <div className="relative drop-shadow-[0_10px_24px_rgba(0,0,0,0.65)]">
        {/* Torn-paper parchment SVG silhouette backing */}
        <svg
          aria-hidden="true"
          viewBox="0 0 340 88"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full"
        >
          <defs>
            <linearGradient id="parchmentTone" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#ECE0C7" />
              <stop offset="55%" stopColor="#E6D9BE" />
              <stop offset="100%" stopColor="#D6C4A1" />
            </linearGradient>
          </defs>
          {/* Irregular deckled torn-paper path */}
          <path
            d="M 4,6 L 26,3 L 52,5 L 88,2 L 130,5 L 178,3 L 222,6 L 268,2 L 306,5 L 334,4 L 337,19 L 332,33 L 338,49 L 333,66 L 336,81 L 312,84 L 272,82 L 234,86 L 188,83 L 146,85 L 98,82 L 56,85 L 22,82 L 3,84 L 6,65 L 2,46 L 6,28 Z"
            fill="url(#parchmentTone)"
            stroke="#594836"
            strokeOpacity="0.48"
            strokeWidth="1.2"
          />
          {/* Subtle inner ledger rule */}
          <line
            x1="14"
            y1="12"
            x2="322"
            y2="12"
            stroke="#11100E"
            strokeOpacity="0.16"
            strokeWidth="0.8"
          />
          <line
            x1="14"
            y1="76"
            x2="322"
            y2="76"
            stroke="#11100E"
            strokeOpacity="0.16"
            strokeWidth="0.8"
          />
        </svg>

        {/* Parchment Ink Content */}
        <div className="relative flex items-center gap-3.5 px-5 py-4 text-[#11100E]">
          {/* Engraved brass-ink phonograph / music emblem */}
          <div className="shrink-0 w-8 h-8 flex items-center justify-center border border-[#11100E]/30 rounded-[2px] bg-[#11100E]/[0.05]">
            <svg
              aria-hidden="true"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#11100E"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{
                transform: `scale(${1 + Math.min(0.12, audioEnergy * 0.14)})`,
                transition: 'transform 120ms ease-out',
              }}
            >
              <circle cx="12" cy="12" r="9" />
              <circle cx="12" cy="12" r="2.5" fill="#11100E" />
              <path d="M12 6.5a5.5 5.5 0 0 1 5.5 5.5" strokeOpacity="0.55" />
            </svg>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-[11px] font-serif tracking-[0.12em] text-[#594432]">
              <span>Now Playing</span>
              {track?.album ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{track.album}</span>
                </>
              ) : null}
            </div>
            <p className="mt-0.5 font-display text-[15px] font-bold leading-snug text-[#11100E] truncate">
              {track?.title ?? ''}
            </p>
            <p className="font-serif italic text-[14px] leading-tight text-[#3A2D21] truncate">
              {track?.artist ?? ''}
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
}
