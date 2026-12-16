import { useEffect, useState } from 'react';
import {
  BookOpen,
  Compass,
  FolderOpen,
  GitBranch,
  Globe,
  HardDrive,
  Lock,
  Moon,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Terminal,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { campAmbience, CampAmbienceLevels } from '../audio/campAmbience';
import { foleySynth } from '../audio/foleySynth';
import {
  CampBookmark,
  CampGitRepo,
  CampMediaTrack,
  CampPowerAction,
  CampRecentFile,
  CampTelemetry,
  CampVault,
} from '../bridge/campBridge';
import { CAMP_STATIONS, CampStationId } from '../utils/campClock';
import {
  BountyItem,
  computeInkSparkline,
  formatTimerMMSS,
  getHonorTitle,
} from '../utils/frontierState';

export interface CampTelegramItem {
  id: string;
  sender: string;
  subject: string;
  time: string;
  acknowledged: boolean;
}

interface StationDrawerProps {
  stationId: CampStationId | null;
  onClose: () => void;
  // Data from CampBridge
  gitRepos: CampGitRepo[];
  vaults: CampVault[];
  recentFiles: CampRecentFile[];
  bookmarks: CampBookmark[];
  media: CampMediaTrack;
  telemetry: CampTelemetry;
  // Bounties & Telegrams
  bounties: BountyItem[];
  honor: number;
  telegrams: CampTelegramItem[];
  recentlySealedId: string | null;
  onToggleBounty: (id: string) => void;
  onAddBounty: (title: string) => void;
  onAckTelegram: (id: string) => void;
  // Actions routed through CampBridge / App overlays
  onLaunchApp: (appId: string, label: string, detail?: string) => void;
  onOpenPath: (path: string) => void;
  onOpenUrl: (url: string) => void;
  onControlMedia: (cmd: 'toggle' | 'next' | 'prev') => void;
  onPowerAction: (action: CampPowerAction) => void;
  onOpenLedger: () => void;
  onEngageDeadEye: () => void;
  // Audio & Simulation controls
  ambienceLevels: CampAmbienceLevels;
  ambiencePlaying: boolean;
  onAmbienceChange: (ch: keyof CampAmbienceLevels, val: number) => void;
  onAmbienceToggle: () => void;
  onAmbiencePreset: (preset: CampAmbienceLevels) => void;
  muted: boolean;
  onToggleMute: () => void;
  lowBattery: boolean;
  onToggleLowBattery: () => void;
}

const AMBIENCE_PRESETS: Array<{ label: string; levels: CampAmbienceLevels }> = [
  {
    label: 'Golden Morning',
    levels: { fireCrackle: 0.18, forestWind: 0.55, nightCrickets: 0.0, distantGuitar: 0.32 },
  },
  {
    label: 'Campfire Evening',
    levels: { fireCrackle: 0.72, forestWind: 0.28, nightCrickets: 0.42, distantGuitar: 0.48 },
  },
  {
    label: 'Quiet Midnight',
    levels: { fireCrackle: 0.35, forestWind: 0.22, nightCrickets: 0.65, distantGuitar: 0.0 },
  },
];

function CrimsonWaxSeal({ animate }: { animate: boolean }) {
  return (
    <span
      aria-label="Wax Sealed"
      className={`inline-flex items-center justify-center w-7 h-7 rounded-full bg-[#B81D24] border border-[#6E1014] shadow-[0_2px_6px_rgba(92,12,16,0.55),inset_0_1px_2px_rgba(255,210,195,0.45)] text-[#E6D9BE] shrink-0 ${
        animate ? 'wax-seal-stamp' : ''
      }`}
    >
      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8">
        <circle cx="12" cy="12" r="8.5" strokeDasharray="2 2" strokeOpacity="0.65" />
        <path d="M8.2 12.4L10.8 15L16 9.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

/**
 * Deckle-edged Aged Parchment (#E6D9BE) & Ink Black (#11100E) station drawer
 * tailored to whichever of the 6 physical camp objects the user clicked.
 */
export function StationDrawer({
  stationId,
  onClose,
  gitRepos,
  vaults,
  recentFiles,
  bookmarks,
  media,
  telemetry,
  bounties,
  honor,
  telegrams,
  recentlySealedId,
  onToggleBounty,
  onAddBounty,
  onAckTelegram,
  onLaunchApp,
  onOpenPath,
  onOpenUrl,
  onControlMedia,
  onPowerAction,
  onOpenLedger,
  onEngageDeadEye,
  ambienceLevels,
  ambiencePlaying,
  onAmbienceChange,
  onAmbienceToggle,
  onAmbiencePreset,
  muted,
  onToggleMute,
  lowBattery,
  onToggleLowBattery,
}: StationDrawerProps) {
  const [fileFilter, setFileFilter] = useState('');
  const [bountyDraft, setBountyDraft] = useState('');
  const [urlDraft, setUrlDraft] = useState('');

  useEffect(() => {
    setFileFilter('');
    setBountyDraft('');
    setUrlDraft('');
  }, [stationId]);

  if (!stationId) return null;

  const meta = CAMP_STATIONS.find((s) => s.id === stationId);
  if (!meta) return null;

  const filteredFiles = fileFilter.trim()
    ? recentFiles.filter(
        (f) =>
          f.name.toLowerCase().includes(fileFilter.toLowerCase()) ||
          f.vault.toLowerCase().includes(fileFilter.toLowerCase()),
      )
    : recentFiles;

  const netSpark = computeInkSparkline(telemetry.history.network, 340, 62, 6, {
    autoScale: true,
    minSpan: 24,
  });

  const handleSubmitBounty = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = bountyDraft.trim();
    if (!trimmed) return;
    onAddBounty(trimmed);
    setBountyDraft('');
  };

  const handleSubmitUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = urlDraft.trim();
    if (!trimmed) return;
    onOpenUrl(trimmed);
    setUrlDraft('');
  };

  const progressPct = Math.min(100, Math.round((media.elapsedSec / Math.max(1, media.durationSec)) * 100));

  return (
    <div
      role="dialog"
      aria-label={`${meta.title} — ${meta.objectName}`}
      data-testid="station-drawer"
      data-station={stationId}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-30 flex items-center justify-end p-4 sm:p-6 pointer-events-auto"
    >
      {/* Leather-backed Deckle-Edge Aged Parchment Folio */}
      <aside className="drawer-parchment-enter relative w-[min(460px,94vw)] max-h-[86vh] flex flex-col p-2.5 bg-[#231912] border-2 border-[#4A3524] rounded-[4px] shadow-[0_28px_64px_rgba(0,0,0,0.88),inset_0_0_24px_rgba(0,0,0,0.65)]">
        {/* Burnished Brass Corner Plates */}
        <span aria-hidden="true" className="pointer-events-none absolute top-1 left-1 w-3.5 h-3.5 border-t-2 border-l-2 border-[#C89F5D]/80" />
        <span aria-hidden="true" className="pointer-events-none absolute top-1 right-1 w-3.5 h-3.5 border-t-2 border-r-2 border-[#C89F5D]/80" />
        <span aria-hidden="true" className="pointer-events-none absolute bottom-1 left-1 w-3.5 h-3.5 border-b-2 border-l-2 border-[#C89F5D]/80" />
        <span aria-hidden="true" className="pointer-events-none absolute bottom-1 right-1 w-3.5 h-3.5 border-b-2 border-r-2 border-[#C89F5D]/80" />

        <div className="ledger-parchment-page deckle-mask-card ledger-scroll flex-1 overflow-y-auto px-6 py-5 text-[#11100E]">
          {/* Drawer Header */}
          <div className="flex items-start justify-between gap-3 pb-3 border-b-2 border-[#11100E]/75">
            <div className="min-w-0">
              <p className="font-mono text-[10px] tracking-[0.14em] uppercase text-[#5C442A]">
                {meta.objectName}
              </p>
              <h2 className="mt-0.5 font-display text-xl tracking-wide text-[#11100E] leading-tight">
                {meta.title}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Station Drawer"
              className="shrink-0 p-1.5 bg-[#11100E] text-[#E6D9BE] hover:bg-[#B81D24] rounded-[2px] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* ============ STATION 1: ARTHUR'S TENT & BRASS TRUNK ============ */}
          {stationId === 'tent' ? (
            <div className="mt-4 space-y-5">
              {/* Primary Workspace Launches */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onLaunchApp('antigravity', 'Antigravity IDE', 'Opening frontier-os workspace')}
                  className="p-3 bg-[#11100E] text-[#E6D9BE] hover:bg-[#B81D24] rounded-[2px] text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-heading text-xs font-bold tracking-[0.08em] uppercase">
                      Antigravity
                    </span>
                    <Zap className="w-4 h-4 text-[#C89F5D]" />
                  </div>
                  <p className="mt-1 font-serif italic text-xs text-[#E6D9BE]/80">AI Frontier IDE</p>
                </button>

                <button
                  type="button"
                  onClick={() => onLaunchApp('terminal', 'Frontier Terminal', 'PowerShell 7 · C:\\Dev\\frontier-os')}
                  className="p-3 bg-[#1D1A17] text-[#E6D9BE] hover:bg-[#B81D24] rounded-[2px] text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-heading text-xs font-bold tracking-[0.08em] uppercase">
                      Terminal
                    </span>
                    <Terminal className="w-4 h-4 text-[#C89F5D]" />
                  </div>
                  <p className="mt-1 font-serif italic text-xs text-[#E6D9BE]/80">Shell &amp; Cargo CLI</p>
                </button>
              </div>

              {/* Open Arthur's Full Ledger */}
              <button
                type="button"
                onClick={onOpenLedger}
                className="w-full px-4 py-2.5 border border-[#5C442A]/55 bg-[#F2E9D5]/80 hover:bg-[#11100E] hover:text-[#E6D9BE] rounded-[2px] flex items-center justify-between transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2 font-heading text-xs font-bold tracking-[0.1em] uppercase">
                  <BookOpen className="w-4 h-4 text-[#B81D24]" />
                  Open Arthur&apos;s Ledger
                </span>
                <span className="font-mono text-[11px] opacity-75">Shortcut [J]</span>
              </button>

              {/* Active Git Repositories */}
              <div>
                <div className="flex items-baseline justify-between border-b border-[#5C442A]/30 pb-1.5">
                  <h3 className="font-heading text-xs font-bold tracking-[0.12em] uppercase text-[#2A2018]">
                    Active Git Repositories
                  </h3>
                  <span className="font-mono text-[11px] text-[#5C442A]">{gitRepos.length} synced</span>
                </div>
                <div className="mt-2.5 space-y-2">
                  {gitRepos.map((repo) => (
                    <button
                      key={repo.id}
                      type="button"
                      onClick={() => onLaunchApp(`repo:${repo.id}`, repo.name, `${repo.branch} · ${repo.path}`)}
                      className="w-full p-2.5 text-left border border-[#5C442A]/35 bg-[#F2E9D5]/65 hover:bg-[#11100E]/[0.08] hover:border-[#B81D24]/70 rounded-[2px] transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-heading text-sm font-bold text-[#11100E]">{repo.name}</span>
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#B81D24]">
                          <GitBranch className="w-3 h-3" />
                          {repo.branch}
                        </span>
                      </div>
                      <p className="mt-0.5 font-mono text-[11px] text-[#5C442A]">{repo.stack}</p>
                      <p className="mt-0.5 font-serif italic text-xs text-[#4A3828]">{repo.status}</p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : null}

          {/* ============ STATION 2: CENTER TABLE & KEROSENE LANTERN ============ */}
          {stationId === 'table' ? (
            <div className="mt-4 space-y-5">
              {/* Now Playing Phonograph Card */}
              <div className="p-4 bg-[#11100E] text-[#E6D9BE] border border-[#C89F5D]/50 rounded-[2px]">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-mono text-[10px] tracking-[0.16em] uppercase text-[#C89F5D]">
                    Now Playing
                  </span>
                  <span className="font-mono text-[10px] text-[#A89A82] tabular-nums">
                    {formatTimerMMSS(media.elapsedSec)} / {formatTimerMMSS(media.durationSec)}
                  </span>
                </div>

                <h3 data-testid="media-track-title" className="mt-1 font-display text-lg text-[#E6D9BE]">
                  {media.title}
                </h3>
                <p className="font-serif italic text-xs text-[#C89F5D]">
                  {media.artist} · {media.album}
                </p>

                {/* Brass hairline progress track */}
                <div className="mt-3 h-1 w-full bg-[#E6D9BE]/15 overflow-hidden">
                  <div
                    className="h-full bg-[#C89F5D] transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>

                <div className="mt-3.5 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onControlMedia('prev')}
                      aria-label="Previous Track"
                      className="p-1.5 border border-[#C89F5D]/35 hover:border-[#C89F5D] text-[#E6D9BE] rounded-[2px] cursor-pointer"
                    >
                      <SkipBack className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onControlMedia('toggle')}
                      aria-label={media.playing ? 'Pause Track' : 'Play Track'}
                      className="px-3.5 py-1.5 bg-[#B81D24] hover:bg-[#C89F5D] hover:text-[#11100E] text-[#E6D9BE] font-heading text-xs font-bold tracking-[0.08em] uppercase rounded-[2px] flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      {media.playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      {media.playing ? 'Pause' : 'Play'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onControlMedia('next')}
                      aria-label="Next Track"
                      className="p-1.5 border border-[#C89F5D]/35 hover:border-[#C89F5D] text-[#E6D9BE] rounded-[2px] cursor-pointer"
                    >
                      <SkipForward className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={onToggleMute}
                    aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
                    className="p-1.5 border border-[#C89F5D]/35 text-[#C89F5D] hover:text-[#E6D9BE] rounded-[2px] cursor-pointer"
                  >
                    {muted ? <VolumeX className="w-4 h-4 text-[#B81D24]" /> : <Volume2 className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Procedural Web Audio Campfire Ambience Mixer */}
              <div>
                <div className="flex items-center justify-between border-b border-[#5C442A]/35 pb-2">
                  <div>
                    <h3 className="font-heading text-xs font-bold tracking-[0.12em] uppercase text-[#11100E]">
                      Campfire Ambience Mixer
                    </h3>
                    <p className="font-serif italic text-xs text-[#4A3828]">
                      Live procedural Web Audio soundscape
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onAmbienceToggle}
                    aria-pressed={ambiencePlaying}
                    className={`px-3 py-1 font-heading text-[11px] font-bold tracking-[0.08em] uppercase rounded-[2px] transition-colors cursor-pointer whitespace-nowrap ${
                      ambiencePlaying
                        ? 'bg-[#B81D24] text-[#E6D9BE]'
                        : 'bg-[#11100E] text-[#E6D9BE] hover:bg-[#A86E32]'
                    }`}
                  >
                    {ambiencePlaying ? 'Stop Ambience' : 'Start Ambience'}
                  </button>
                </div>

                <div className="mt-3 space-y-3">
                  {(
                    [
                      { key: 'fireCrackle', label: 'Fire Crackle', desc: 'Hearth embers & wood pops' },
                      { key: 'forestWind', label: 'Forest Wind', desc: 'Pines & Spanish moss breeze' },
                      { key: 'nightCrickets', label: 'Night Crickets', desc: 'Meadow dusk stridulation' },
                      { key: 'distantGuitar', label: 'Distant Guitar', desc: 'D Dorian acoustic arpeggios' },
                    ] as Array<{ key: keyof CampAmbienceLevels; label: string; desc: string }>
                  ).map((ch) => {
                    const pct = Math.round(ambienceLevels[ch.key] * 100);
                    return (
                      <div key={ch.key} className="space-y-1">
                        <div className="flex items-baseline justify-between">
                          <label
                            htmlFor={`ambience-${ch.key}`}
                            className="font-heading text-xs font-bold text-[#11100E]"
                          >
                            {ch.label}
                          </label>
                          <span className="font-mono text-xs tabular-nums text-[#5C442A]">{pct}%</span>
                        </div>
                        <input
                          id={`ambience-${ch.key}`}
                          type="range"
                          min={0}
                          max={1}
                          step={0.02}
                          value={ambienceLevels[ch.key]}
                          onChange={(e) => onAmbienceChange(ch.key, parseFloat(e.target.value))}
                          className="frontier-slider w-full"
                        />
                        <p className="font-serif italic text-[11px] text-[#5C442A]">{ch.desc}</p>
                      </div>
                    );
                  })}
                </div>

                {/* Quick Soundscape Mood Presets */}
                <div className="mt-4 pt-3 border-t border-[#5C442A]/25 flex flex-wrap gap-1.5">
                  {AMBIENCE_PRESETS.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => onAmbiencePreset(p.levels)}
                      className="px-2.5 py-1 border border-[#5C442A]/45 bg-[#F2E9D5]/75 hover:bg-[#11100E] hover:text-[#E6D9BE] font-heading text-[10px] font-bold tracking-[0.06em] uppercase rounded-[2px] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : null}

          {/* ============ STATION 3: HIGH-CANOPY PAVILION & SUPPLY TARP ============ */}
          {stationId === 'pavilion' ? (
            <div className="mt-4 space-y-5">
              {/* Pinned Vaults */}
              <div>
                <div className="flex items-baseline justify-between border-b border-[#5C442A]/30 pb-1.5">
                  <h3 className="font-heading text-xs font-bold tracking-[0.12em] uppercase text-[#2A2018]">
                    Pinned Vaults
                  </h3>
                  <span className="font-mono text-[11px] text-[#5C442A]">{vaults.length} mounted</span>
                </div>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  {vaults.map((vault) => (
                    <button
                      key={vault.id}
                      type="button"
                      onClick={() => onOpenPath(vault.path)}
                      className="p-2.5 text-left border border-[#5C442A]/40 bg-[#F2E9D5]/70 hover:bg-[#11100E] hover:text-[#E6D9BE] rounded-[2px] transition-colors group cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <FolderOpen className="w-4 h-4 text-[#A86E32] group-hover:text-[#C89F5D]" />
                        <span className="font-mono text-[10px] text-[#6E563E] group-hover:text-[#C89F5D] tabular-nums">
                          {vault.itemCount} items
                        </span>
                      </div>
                      <p className="mt-1.5 font-heading text-xs font-bold truncate">{vault.name}</p>
                      <p className="font-serif italic text-[11px] opacity-75">{vault.category}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Recent Files Search + Quick Open */}
              <div>
                <div className="flex items-baseline justify-between border-b border-[#5C442A]/30 pb-1.5">
                  <h3 className="font-heading text-xs font-bold tracking-[0.12em] uppercase text-[#2A2018]">
                    Recent Satchel Files
                  </h3>
                  <span className="font-mono text-[11px] text-[#5C442A]">{filteredFiles.length} shown</span>
                </div>

                <input
                  type="text"
                  aria-label="Filter recent files"
                  value={fileFilter}
                  onChange={(e) => setFileFilter(e.target.value)}
                  placeholder="Filter files or vaults..."
                  className="mt-2.5 w-full px-3 py-1.5 bg-[#F2E9D5]/80 border border-[#5C442A]/45 rounded-[2px] font-serif text-sm text-[#11100E] placeholder:text-[#6E563E]/70 focus:outline-none focus:border-[#B81D24]"
                />

                <div className="mt-2.5 divide-y divide-[#5C442A]/20 border-t border-b border-[#5C442A]/25">
                  {filteredFiles.length === 0 ? (
                    <p className="py-4 font-serif italic text-sm text-[#5C442A]">
                      No files found matching &ldquo;{fileFilter}&rdquo;.
                    </p>
                  ) : (
                    filteredFiles.map((file) => (
                      <button
                        key={file.id}
                        type="button"
                        onClick={() => onOpenPath(file.path)}
                        className="w-full py-2.5 px-1.5 flex items-center justify-between gap-3 text-left hover:bg-[#11100E]/[0.07] transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="font-mono text-xs font-semibold text-[#11100E] truncate">{file.name}</p>
                          <p className="font-serif italic text-xs text-[#4A3828] truncate">
                            {file.vault} · {file.modified}
                          </p>
                        </div>
                        <span className="font-mono text-[10px] text-[#5C442A] shrink-0 tabular-nums">
                          {file.size}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            </div>
          ) : null}

          {/* ============ STATION 4: OAK TREE BOUNTY POST ============ */}
          {stationId === 'bounty' ? (
            <div className="mt-4 space-y-5">
              {/* Honor Standing Banner */}
              <div className="px-3.5 py-2.5 bg-[#11100E] text-[#E6D9BE] border border-[#C89F5D]/50 rounded-[2px] flex items-center justify-between">
                <div>
                  <span className="font-mono text-[10px] tracking-[0.14em] uppercase text-[#C89F5D]">
                    Camp Standing
                  </span>
                  <p className="font-heading text-sm font-bold">{getHonorTitle(honor)}</p>
                </div>
                <span data-testid="bounty-drawer-honor" className="font-mono text-lg font-bold text-[#C89F5D] tabular-nums">
                  {honor} / 100
                </span>
              </div>

              {/* Add Bounty Form */}
              <form onSubmit={handleSubmitBounty} className="flex gap-2">
                <input
                  type="text"
                  aria-label="Inscribe new bounty"
                  value={bountyDraft}
                  onChange={(e) => setBountyDraft(e.target.value)}
                  placeholder="Pin a new bounty to the oak post..."
                  className="flex-1 px-2.5 py-1.5 bg-[#F2E9D5]/80 border border-[#5C442A]/45 rounded-[2px] font-serif text-sm text-[#11100E] placeholder:text-[#6E563E]/70 focus:outline-none focus:border-[#B81D24]"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 bg-[#11100E] text-[#E6D9BE] hover:bg-[#B81D24] font-heading text-[11px] font-bold tracking-[0.08em] uppercase rounded-[2px] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Pin
                </button>
              </form>

              {/* Bounties List with Crimson Wax-Seal Stamp */}
              <ul className="space-y-2" data-testid="camp-bounty-list">
                {bounties.map((b) => (
                  <li key={b.id}>
                    <button
                      type="button"
                      onClick={() => onToggleBounty(b.id)}
                      aria-pressed={b.completed}
                      data-testid={`station-bounty-${b.id}`}
                      className="w-full p-2.5 flex items-center justify-between gap-3 text-left border border-[#5C442A]/30 bg-[#F2E9D5]/65 hover:bg-[#11100E]/[0.07] rounded-[2px] transition-colors cursor-pointer"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="relative inline-block max-w-full">
                          <span
                            className={`font-serif text-sm leading-snug ${
                              b.completed ? 'text-[#5C442A] opacity-75' : 'text-[#11100E] font-medium'
                            }`}
                          >
                            {b.title}
                          </span>
                          <span
                            aria-hidden="true"
                            className={`pointer-events-none absolute left-0 right-0 top-[52%] h-[2px] -translate-y-1/2 bg-[#B81D24] rounded-full origin-left transition-transform duration-300 ${
                              b.completed ? 'scale-x-100 opacity-90' : 'scale-x-0 opacity-0'
                            }`}
                          />
                        </div>
                        <p className="mt-0.5 font-mono text-[10px] text-[#6E563E]">
                          {b.category} · {b.completed ? 'Wax Sealed' : b.reward}
                        </p>
                      </div>

                      {b.completed ? (
                        <CrimsonWaxSeal animate={recentlySealedId === b.id} />
                      ) : (
                        <span className="w-6 h-6 rounded-full border border-dashed border-[#5C442A]/55 shrink-0" />
                      )}
                    </button>
                  </li>
                ))}
              </ul>

              {/* Camp Telegrams */}
              <div className="pt-2 border-t border-[#5C442A]/30">
                <h3 className="font-heading text-xs font-bold tracking-[0.12em] uppercase text-[#2A2018]">
                  Recent Camp Telegrams
                </h3>
                <div className="mt-2 space-y-2">
                  {telegrams.map((tg) => (
                    <div
                      key={tg.id}
                      className="p-2.5 border border-[#5C442A]/30 bg-[#11100E]/[0.04] rounded-[2px] flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-heading text-xs font-bold text-[#11100E] truncate">{tg.subject}</p>
                        <p className="font-serif italic text-xs text-[#4A3828]">
                          {tg.sender} · {tg.time}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onAckTelegram(tg.id)}
                        disabled={tg.acknowledged}
                        className={`px-2.5 py-1 font-mono text-[10px] uppercase rounded-[2px] shrink-0 transition-colors ${
                          tg.acknowledged
                            ? 'text-[#5C442A] bg-transparent cursor-default'
                            : 'bg-[#11100E] text-[#E6D9BE] hover:bg-[#B81D24] cursor-pointer'
                        }`}
                      >
                        {tg.acknowledged ? 'Read' : 'Ack'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}

          {/* ============ STATION 5: SUNLIT CLEARING HORIZON ============ */}
          {stationId === 'horizon' ? (
            <div className="mt-4 space-y-5">
              {/* Quick Browser Dispatch */}
              <form onSubmit={handleSubmitUrl} className="space-y-2">
                <label
                  htmlFor="horizon-url-input"
                  className="block font-heading text-xs font-bold tracking-[0.1em] uppercase text-[#2A2018]"
                >
                  Open URL or Trail Search
                </label>
                <div className="flex gap-2">
                  <input
                    id="horizon-url-input"
                    type="text"
                    value={urlDraft}
                    onChange={(e) => setUrlDraft(e.target.value)}
                    placeholder="github.com/augastinklazar/frontier-os"
                    className="flex-1 px-2.5 py-1.5 bg-[#F2E9D5]/80 border border-[#5C442A]/45 rounded-[2px] font-mono text-xs text-[#11100E] placeholder:text-[#6E563E]/70 focus:outline-none focus:border-[#B81D24]"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 bg-[#11100E] text-[#E6D9BE] hover:bg-[#B81D24] font-heading text-[11px] font-bold tracking-[0.08em] uppercase rounded-[2px] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Dispatch
                  </button>
                </div>
              </form>

              {/* Live Network Telegraph Sparkline */}
              <div className="p-3.5 border border-[#5C442A]/35 bg-[#F2E9D5]/70 rounded-[2px]">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-heading text-xs font-bold tracking-[0.1em] uppercase text-[#2A2018]">
                    Live Network Telegraph
                  </span>
                  <span className="font-mono text-xs font-bold text-[#11100E] tabular-nums">
                    {telemetry.networkMbps} Mbps · {telemetry.pingMs}ms
                  </span>
                </div>
                <svg viewBox="0 0 340 62" className="mt-2 w-full h-16 overflow-visible" aria-hidden="true">
                  <line x1="0" y1="16" x2="340" y2="16" stroke="#5C442A" strokeOpacity="0.18" strokeDasharray="3 4" />
                  <line x1="0" y1="31" x2="340" y2="31" stroke="#5C442A" strokeOpacity="0.24" />
                  <line x1="0" y1="46" x2="340" y2="46" stroke="#5C442A" strokeOpacity="0.18" strokeDasharray="3 4" />
                  <path d={netSpark.areaPath} fill="#1D1A17" fillOpacity="0.1" />
                  <path d={netSpark.strokePath} fill="none" stroke="#1D1A17" strokeOpacity="0.22" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
                  <path d={netSpark.strokePath} fill="none" stroke="#1D1A17" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
                  {netSpark.lastPoint ? (
                    <circle cx={netSpark.lastPoint.x} cy={netSpark.lastPoint.y} r="2.8" fill="#B81D24" stroke="#E6D9BE" strokeWidth="1" />
                  ) : null}
                </svg>
                <p className="mt-1 font-serif italic text-xs text-[#4A3828]">
                  Active link over FrontierOS host adapter · Zero packet loss
                </p>
              </div>

              {/* Curated Trail Bookmarks */}
              <div>
                <div className="flex items-baseline justify-between border-b border-[#5C442A]/30 pb-1.5">
                  <h3 className="font-heading text-xs font-bold tracking-[0.12em] uppercase text-[#2A2018]">
                    Trail Bookmarks
                  </h3>
                  <Compass className="w-3.5 h-3.5 text-[#5C442A]" />
                </div>
                <div className="mt-2 divide-y divide-[#5C442A]/20 border-b border-[#5C442A]/25">
                  {bookmarks.map((bm) => (
                    <button
                      key={bm.id}
                      type="button"
                      onClick={() => onOpenUrl(bm.url)}
                      className="w-full py-2.5 px-1.5 flex items-center justify-between gap-3 text-left hover:bg-[#11100E]/[0.07] transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Globe className="w-4 h-4 text-[#5C442A] shrink-0" />
                        <div className="min-w-0">
                          <p className="font-heading text-xs font-bold text-[#11100E] truncate">{bm.title}</p>
                          <p className="font-mono text-[10px] text-[#5C442A] truncate">{bm.domain}</p>
                        </div>
                      </div>
                      <span className="font-serif italic text-xs text-[#5C442A] shrink-0">{bm.category}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : null}

          {/* ============ STATION 6: POCKET WATCH & LANTERN RIM ============ */}
          {stationId === 'watch' ? (
            <div className="mt-4 space-y-5">
              {/* Primary Dead Eye Focus Launch */}
              <div className="p-4 bg-[#11100E] text-[#E6D9BE] border border-[#C89F5D]/55 rounded-[2px]">
                <span className="font-mono text-[10px] tracking-[0.16em] uppercase text-[#C89F5D]">
                  Deep Work Focus Mode
                </span>
                <h3 className="mt-1 font-display text-lg text-[#E6D9BE]">Dead Eye Pocket Watch</h3>
                <p className="mt-1 font-serif italic text-xs text-[#C4B79E]">
                  Engages the amber-sepia peripheral wash and top-center 25m/50m brass sweep timer while keeping the camp center clear.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    foleySynth.play('deadEyeIn');
                    onEngageDeadEye();
                  }}
                  className="mt-3.5 w-full py-2.5 bg-[#B81D24] hover:bg-[#C89F5D] hover:text-[#11100E] text-[#E6D9BE] font-heading text-xs font-bold tracking-[0.12em] uppercase rounded-[2px] transition-colors cursor-pointer"
                >
                  Engage Dead Eye Focus [D]
                </button>
              </div>

              {/* Intel Iris Xe Hardware Envelope & Eco Cap */}
              <div className="p-3.5 border border-[#5C442A]/35 bg-[#F2E9D5]/70 rounded-[2px] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 font-heading text-xs font-bold tracking-[0.1em] uppercase text-[#2A2018]">
                    <HardDrive className="w-3.5 h-3.5 text-[#5C442A]" />
                    Iris Xe Power Budget
                  </span>
                  <span className="font-mono text-xs text-[#11100E] tabular-nums">
                    {telemetry.vramMb} MB · {telemetry.gpuFrameMs}ms
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onPowerAction('eco-30')}
                    aria-pressed={telemetry.ecoFpsCap === 30}
                    className={`py-2 font-heading text-xs font-bold tracking-[0.06em] uppercase border rounded-[2px] transition-colors cursor-pointer ${
                      telemetry.ecoFpsCap === 30
                        ? 'bg-[#11100E] text-[#C89F5D] border-[#11100E]'
                        : 'border-[#5C442A]/45 text-[#11100E] hover:bg-[#11100E]/10'
                    }`}
                  >
                    Eco Cap (30 FPS)
                  </button>
                  <button
                    type="button"
                    onClick={() => onPowerAction('eco-60')}
                    aria-pressed={telemetry.ecoFpsCap === 60}
                    className={`py-2 font-heading text-xs font-bold tracking-[0.06em] uppercase border rounded-[2px] transition-colors cursor-pointer ${
                      telemetry.ecoFpsCap === 60
                        ? 'bg-[#11100E] text-[#C89F5D] border-[#11100E]'
                        : 'border-[#5C442A]/45 text-[#11100E] hover:bg-[#11100E]/10'
                    }`}
                  >
                    Fluid (60 FPS)
                  </button>
                </div>
              </div>

              {/* Camp Power Controls */}
              <div className="space-y-2">
                <h3 className="font-heading text-xs font-bold tracking-[0.12em] uppercase text-[#2A2018] border-b border-[#5C442A]/30 pb-1.5">
                  Camp Power &amp; Security
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onPowerAction('lock')}
                    className="p-2.5 border border-[#5C442A]/45 bg-[#F2E9D5]/75 hover:bg-[#11100E] hover:text-[#E6D9BE] rounded-[2px] flex items-center justify-center gap-2 font-heading text-xs font-bold uppercase transition-colors cursor-pointer"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    Lock Camp
                  </button>
                  <button
                    type="button"
                    onClick={() => onPowerAction('sleep')}
                    className="p-2.5 border border-[#5C442A]/45 bg-[#F2E9D5]/75 hover:bg-[#11100E] hover:text-[#E6D9BE] rounded-[2px] flex items-center justify-center gap-2 font-heading text-xs font-bold uppercase transition-colors cursor-pointer"
                  >
                    <Moon className="w-3.5 h-3.5" />
                    Sleep Host
                  </button>
                </div>

                <button
                  type="button"
                  onClick={onToggleLowBattery}
                  aria-pressed={lowBattery}
                  className={`w-full py-2 px-3 border rounded-[2px] font-serif text-xs transition-colors cursor-pointer ${
                    lowBattery
                      ? 'bg-[#B81D24] text-[#E6D9BE] border-[#B81D24] font-semibold'
                      : 'border-[#5C442A]/45 text-[#2A2018] hover:bg-[#11100E]/10'
                  }`}
                >
                  {lowBattery
                    ? 'Low Battery Alert Active (12%) — Restore Reserve'
                    : 'Simulate Low Battery (<15% Heart Core Crimson Alert)'}
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </aside>
    </div>
  );
}

// Re-export helper so callers can sync ambience state cleanly
export { campAmbience };
