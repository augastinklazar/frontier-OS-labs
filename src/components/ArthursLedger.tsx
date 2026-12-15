import { useEffect, useMemo, useState } from 'react';
import { foleySynth } from '../audio/foleySynth';
import { ShellTelemetry } from '../bridge/shellBridge';
import {
  BountyItem,
  computeInkSparkline,
  getHonorTitle,
} from '../utils/frontierState';
import { filterFuzzyItems } from '../utils/fuzzySearch';
import { WHEEL_RINGS, WheelSlotItem } from '../utils/wheelMath';
import { WoodcutIcon } from './WoodcutIcons';

export type LedgerTab = 'bounties' | 'telemetry' | 'camp';

interface ArthursLedgerProps {
  isOpen: boolean;
  activeTab: LedgerTab;
  onTabChange: (tab: LedgerTab) => void;
  onClose: () => void;
  bounties: BountyItem[];
  onToggleBounty: (id: string) => void;
  onAddBounty: (title: string) => void;
  telemetry: ShellTelemetry;
  honor: number;
  onExecuteAction: (actionId: string, payload?: Record<string, unknown>) => void;
}

const CAMP_PROJECTS = [
  {
    id: 'workspace:frontier-os',
    name: 'frontier-os',
    branch: 'main',
    stack: 'Tauri v2 · Rust · React 19',
    note: 'Primary transparent WebView2 Windows 11 shell monorepo.',
  },
  {
    id: 'workspace:living-wallpaper',
    name: 'living-wallpaper',
    branch: 'studio-lab',
    stack: 'Three.js · GLSL · Lively API',
    note: '2.5D frontier sky dome, parallax mesas, and campfire embers.',
  },
  {
    id: 'workspace:frontier-shell',
    name: 'frontier-shell',
    branch: 'feat/wheel',
    stack: 'Vite · SVG · Web Audio API',
    note: 'Weapon Wheel, Dead Eye Focus, Arthur’s Ledger & Cores HUD.',
  },
  {
    id: 'workspace:foley-dsp',
    name: 'foley-dsp',
    branch: 'audio',
    stack: 'Web Audio · Procedural Foley',
    note: 'Pitch-varied revolver notches, paper rustles, and iron bell.',
  },
];

function InkSparklineCard({
  label,
  valueText,
  subText,
  series,
  inkColor = '#1D1A17',
  alert = false,
  autoScale = true,
}: {
  label: string;
  valueText: string;
  subText: string;
  series: number[];
  inkColor?: string;
  alert?: boolean;
  autoScale?: boolean;
}) {
  const { strokePath, areaPath, lastPoint } = computeInkSparkline(series, 360, 64, 6, {
    autoScale,
    minSpan: 22,
  });
  const activeStroke = alert ? '#B81D24' : inkColor;

  return (
    <div className="py-3 border-b border-[#5C442A]/25">
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-heading text-xs font-bold tracking-[0.1em] uppercase text-[#2A2018]">
          {label}
        </span>
        <span
          className={`font-mono text-sm font-semibold tabular-nums ${
            alert ? 'text-[#B81D24]' : 'text-[#11100E]'
          }`}
        >
          {valueText}
        </span>
      </div>
      <div className="mt-2 relative">
        <svg viewBox="0 0 360 64" className="w-full h-16 overflow-visible" aria-hidden="true">
          {/* Hand-ruled faint ledger guide lines */}
          <line x1="0" y1="16" x2="360" y2="16" stroke="#5C442A" strokeOpacity="0.18" strokeDasharray="3 4" />
          <line x1="0" y1="32" x2="360" y2="32" stroke="#5C442A" strokeOpacity="0.24" />
          <line x1="0" y1="48" x2="360" y2="48" stroke="#5C442A" strokeOpacity="0.18" strokeDasharray="3 4" />
          {/* Faint sepia wash beneath the ink stroke */}
          <path d={areaPath} fill={activeStroke} fillOpacity="0.09" />
          {/* Secondary faint ink bleed stroke */}
          <path
            d={strokePath}
            fill="none"
            stroke={activeStroke}
            strokeOpacity="0.24"
            strokeWidth="3.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Crisp fountain-pen primary stroke */}
          <path
            d={strokePath}
            fill="none"
            stroke={activeStroke}
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Live fountain-pen nib ink dot */}
          {lastPoint ? (
            <circle
              cx={lastPoint.x}
              cy={lastPoint.y}
              r="2.8"
              fill={activeStroke}
              stroke="#E6D9BE"
              strokeWidth="1"
            />
          ) : null}
        </svg>
      </div>
      <p className="mt-1 font-serif italic text-xs text-[#4A3828]">{subText}</p>
    </div>
  );
}

/**
 * Arthur's Ledger (Toggle with J):
 * Double-page aged-parchment (#E6D9BE) leather-bound journal with CSS 3D open/close,
 * page-flip transitions, fuzzy Bounties/Commands, fountain-pen Telemetry sparklines,
 * and Camp & Chronograph dual Local/UTC clocks.
 */
export function ArthursLedger({
  isOpen,
  activeTab,
  onTabChange,
  onClose,
  bounties,
  onToggleBounty,
  onAddBounty,
  telemetry,
  honor,
  onExecuteAction,
}: ArthursLedgerProps) {
  const [query, setQuery] = useState('');
  const [newBountyText, setNewBountyText] = useState('');
  const [flipKey, setFlipKey] = useState(0);
  const [now, setNow] = useState(() => new Date());

  // Live clock tick when ledger is open
  useEffect(() => {
    if (!isOpen) return;
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, [isOpen]);

  // Flatten all Wheel commands for the fuzzy search palette
  const allCommands = useMemo<Array<WheelSlotItem & { ringName: string }>>(() => {
    return WHEEL_RINGS.flatMap((r) => r.slots.map((s) => ({ ...s, ringName: r.name })));
  }, []);

  const filteredCommands = useMemo(
    () => filterFuzzyItems(allCommands, query, (c) => `${c.label} ${c.subtitle} ${c.ringName}`).slice(0, 6),
    [allCommands, query],
  );

  const filteredBounties = useMemo(
    () => filterFuzzyItems(bounties, query, (b) => `${b.title} ${b.category}`),
    [bounties, query],
  );

  const switchTab = (next: LedgerTab) => {
    if (next === activeTab) return;
    foleySynth.play('pageTurn');
    setFlipKey((k) => k + 1);
    onTabChange(next);
  };

  const handleSubmitNewBounty = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newBountyText.trim();
    if (!trimmed) return;
    onAddBounty(trimmed);
    setNewBountyText('');
    foleySynth.play('wheelSelect');
  };

  const localTimeStr = now.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const localDateStr = now.toLocaleDateString([], {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
  const utcTimeStr = `${String(now.getUTCHours()).padStart(2, '0')}:${String(
    now.getUTCMinutes(),
  ).padStart(2, '0')}:${String(now.getUTCSeconds()).padStart(2, '0')}`;
  const utcDateStr = now.toUTCString().slice(0, 16);

  const completedCount = bounties.filter((b) => b.completed).length;

  return (
    <div
      role="dialog"
      aria-label="Arthur's Ledger"
      aria-hidden={!isOpen}
      data-testid="arthurs-ledger"
      data-open={isOpen ? 'true' : 'false'}
      data-tab={activeTab}
      onClick={(e) => {
        if (e.target === e.currentTarget && isOpen) onClose();
      }}
      className={`ledger-stage fixed inset-0 z-40 flex items-center justify-center p-4 transition-opacity duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
      }`}
      style={{
        background: 'radial-gradient(circle at center, rgba(17, 16, 14, 0.45), rgba(11, 10, 9, 0.82))',
      }}
    >
      {/* Weighted Leather-Bound Journal Wrapper with CSS 3D Perspective */}
      <div
        data-interactive-region={isOpen ? 'arthurs-ledger' : undefined}
        className="relative w-[min(920px,95vw)] max-h-[min(620px,86vh)] flex flex-col transition-transform duration-400 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{
          transform: isOpen
            ? 'rotateX(0deg) translateY(0px) scale(1)'
            : 'rotateX(11deg) translateY(20px) scale(0.94)',
          transformOrigin: 'center bottom',
        }}
      >
        {/* Top Stitched Leather Bookmark Tabs + Close Control */}
        <div className="flex items-end justify-between gap-2 px-4">
          <div role="tablist" aria-label="Ledger Sections" className="flex items-end gap-1.5">
            {(
              [
                { id: 'bounties', label: 'Bounties' },
                { id: 'telemetry', label: 'Telemetry' },
                { id: 'camp', label: 'Camp & Chronograph' },
              ] as Array<{ id: LedgerTab; label: string }>
            ).map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => switchTab(tab.id)}
                  className={`px-4 py-2 font-heading text-xs tracking-[0.11em] uppercase rounded-t-[3px] border border-b-0 transition-all whitespace-nowrap cursor-pointer ${
                    selected
                      ? 'bg-[#E6D9BE] text-[#11100E] border-[#8A6B45] font-bold translate-y-[1px] z-10'
                      : 'bg-[#1D1A17] text-[#C89F5D] border-[#C89F5D]/35 hover:bg-[#2B241E] hover:text-[#E6D9BE]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Arthur's Ledger"
            className="mb-1 px-3 py-1.5 bg-[#11100E]/92 border border-[#C89F5D]/45 text-[#C89F5D] hover:text-[#E6D9BE] hover:border-[#C89F5D] rounded-[2px] font-mono text-[11px] whitespace-nowrap cursor-pointer"
          >
            Close [J]
          </button>
        </div>

        {/* Leather Journal Cover Frame */}
        <div className="relative flex-1 min-h-0 p-2.5 sm:p-3 bg-[#231912] border-2 border-[#4A3524] rounded-[4px] shadow-[0_28px_64px_rgba(0,0,0,0.88),inset_0_0_24px_rgba(0,0,0,0.65)] overflow-hidden">
          {/* Brass Corner Reinforcements */}
          <span aria-hidden="true" className="pointer-events-none absolute top-1 left-1 w-3.5 h-3.5 border-t-2 border-l-2 border-[#C89F5D]/70" />
          <span aria-hidden="true" className="pointer-events-none absolute top-1 right-1 w-3.5 h-3.5 border-t-2 border-r-2 border-[#C89F5D]/70" />
          <span aria-hidden="true" className="pointer-events-none absolute bottom-1 left-1 w-3.5 h-3.5 border-b-2 border-l-2 border-[#C89F5D]/70" />
          <span aria-hidden="true" className="pointer-events-none absolute bottom-1 right-1 w-3.5 h-3.5 border-b-2 border-r-2 border-[#C89F5D]/70" />

          {/* Open Double-Page Aged Parchment Spread */}
          <div
            key={`${activeTab}-${flipKey}`}
            className="ledger-page-flip relative grid grid-cols-1 md:grid-cols-2 md:min-h-[480px] h-full max-h-[540px] bg-[#E6D9BE] text-[#11100E] deckle-mask-card overflow-y-auto md:overflow-hidden"
          >
            {/* Central Book Spine Binding Shadow (Desktop) */}
            <div
              aria-hidden="true"
              className="hidden md:block pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-8 z-10"
              style={{
                background:
                  'linear-gradient(to right, rgba(35,25,18,0) 0%, rgba(35,25,18,0.22) 44%, rgba(17,16,14,0.42) 50%, rgba(35,25,18,0.2) 56%, rgba(35,25,18,0) 100%)',
              }}
            />

            {/* ============ TAB 1: BOUNTIES & FUZZY COMMAND SEARCH ============ */}
            {activeTab === 'bounties' ? (
              <>
                {/* Left Page: Fuzzy Command & App Dispatch */}
                <div className="ledger-parchment-page ledger-scroll p-6 sm:p-7 md:pr-8 overflow-y-auto border-b md:border-b-0 border-[#5C442A]/25">
                  <div className="flex items-baseline justify-between border-b-2 border-[#11100E]/70 pb-2">
                    <h2 className="font-display text-xl tracking-wide text-[#11100E]">
                      Arthur&apos;s Ledger
                    </h2>
                    <span className="font-mono text-[11px] text-[#5C442A] tabular-nums">
                      Honor {honor} · {getHonorTitle(honor)}
                    </span>
                  </div>

                  {/* Fuzzy Search Input */}
                  <div className="mt-4">
                    <label
                      htmlFor="ledger-fuzzy-search"
                      className="block font-heading text-[11px] font-bold tracking-[0.12em] uppercase text-[#4A3828]"
                    >
                      Search Bounties &amp; Commands
                    </label>
                    <input
                      id="ledger-fuzzy-search"
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Type e.g. terminal, dead eye, iris..."
                      className="mt-1.5 w-full px-3 py-2 bg-[#F2E9D5]/80 border border-[#5C442A]/50 rounded-[2px] font-serif text-sm text-[#11100E] placeholder:text-[#6E563E]/70 focus:outline-none focus:border-[#B81D24]"
                    />
                  </div>

                  {/* Instant Matched Commands */}
                  <div className="mt-5">
                    <div className="flex items-center justify-between text-[11px] font-heading font-bold tracking-[0.1em] uppercase text-[#5C442A]">
                      <span>Quick Dispatch</span>
                      <span className="font-mono font-normal">{filteredCommands.length} matched</span>
                    </div>

                    <div className="mt-2 divide-y divide-[#5C442A]/20 border-t border-b border-[#5C442A]/25">
                      {filteredCommands.length === 0 ? (
                        <p className="py-4 font-serif italic text-sm text-[#5C442A]">
                          No matching commands inscribed for &ldquo;{query}&rdquo;.
                        </p>
                      ) : (
                        filteredCommands.map((cmd) => (
                          <button
                            key={cmd.id}
                            type="button"
                            onClick={() => {
                              foleySynth.play('wheelSelect');
                              onExecuteAction(cmd.actionId, {
                                label: cmd.label,
                                subtitle: cmd.subtitle,
                              });
                            }}
                            className="w-full py-2 px-1.5 flex items-center justify-between gap-3 text-left hover:bg-[#11100E]/[0.07] transition-colors cursor-pointer"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <WoodcutIcon name={cmd.icon} size={18} className="shrink-0 text-[#2A2018]" />
                              <div className="min-w-0">
                                <p className="font-heading text-xs font-bold text-[#11100E] truncate">
                                  {cmd.label}
                                </p>
                                <p className="font-serif italic text-xs text-[#4A3828] truncate">
                                  {cmd.subtitle}
                                </p>
                              </div>
                            </div>
                            <span className="font-mono text-[10px] uppercase text-[#6E563E] shrink-0">
                              {cmd.ringName}
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </div>

                {/* Right Page: Interactive Bounties List with Ink-Pen Strikethrough */}
                <div className="ledger-parchment-page ledger-scroll p-6 sm:p-7 md:pl-9 overflow-y-auto">
                  <div className="flex items-baseline justify-between border-b-2 border-[#11100E]/70 pb-2">
                    <h3 className="font-heading text-sm font-bold tracking-[0.14em] uppercase text-[#11100E]">
                      Active Bounties
                    </h3>
                    <span className="font-mono text-xs tabular-nums text-[#5C442A]">
                      {completedCount} / {bounties.length} Claimed
                    </span>
                  </div>

                  {/* Inscribe New Bounty Form */}
                  <form onSubmit={handleSubmitNewBounty} className="mt-3.5 flex gap-2">
                    <input
                      type="text"
                      aria-label="Add new bounty task"
                      value={newBountyText}
                      onChange={(e) => setNewBountyText(e.target.value)}
                      placeholder="Inscribe a new frontier bounty..."
                      className="flex-1 px-2.5 py-1.5 bg-[#F2E9D5]/75 border border-[#5C442A]/45 rounded-[2px] font-serif text-sm text-[#11100E] placeholder:text-[#6E563E]/70 focus:outline-none focus:border-[#B81D24]"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 bg-[#11100E] text-[#E6D9BE] font-heading text-[11px] tracking-[0.1em] uppercase rounded-[2px] hover:bg-[#B81D24] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Inscribe
                    </button>
                  </form>

                  {/* Interactive Task Checklist */}
                  <ul className="mt-4 space-y-2.5" data-testid="bounty-list">
                    {filteredBounties.map((bounty) => (
                      <li key={bounty.id}>
                        <button
                          type="button"
                          onClick={() => onToggleBounty(bounty.id)}
                          aria-pressed={bounty.completed}
                          data-testid={`bounty-item-${bounty.id}`}
                          className="w-full py-2 px-2 flex items-start gap-3 text-left border-b border-[#5C442A]/20 hover:bg-[#11100E]/[0.05] transition-colors cursor-pointer"
                        >
                          {/* Hand-drawn square ink checkbox */}
                          <span
                            aria-hidden="true"
                            className={`mt-0.5 shrink-0 w-4 h-4 border-[1.5px] flex items-center justify-center rounded-[1px] ${
                              bounty.completed
                                ? 'border-[#B81D24] bg-[#B81D24]/15 text-[#B81D24]'
                                : 'border-[#2A2018]'
                            }`}
                          >
                            {bounty.completed ? (
                              <svg viewBox="0 0 14 14" className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="2.2">
                                <path d="M2.5 7.2L5.8 10.5L11.5 3.5" strokeLinecap="round" strokeLinejoin="round" />
                              </svg>
                            ) : null}
                          </span>

                          <div className="min-w-0 flex-1">
                            <div className="relative inline-block max-w-full">
                              <span
                                className={`font-serif text-[15px] leading-snug transition-opacity ${
                                  bounty.completed ? 'text-[#5C442A] opacity-75' : 'text-[#11100E] font-medium'
                                }`}
                              >
                                {bounty.title}
                              </span>
                              {/* Animated fountain-pen strikethrough sweep */}
                              <span
                                aria-hidden="true"
                                data-struck={bounty.completed ? 'true' : 'false'}
                                className={`pointer-events-none absolute left-0 right-0 top-[52%] h-[2px] -translate-y-1/2 bg-[#B81D24] rounded-full origin-left transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                                  bounty.completed ? 'scale-x-100 opacity-90' : 'scale-x-0 opacity-0'
                                }`}
                              />
                            </div>
                            <div className="mt-0.5 flex items-center gap-2 font-mono text-[10px] text-[#6E563E]">
                              <span>{bounty.category}</span>
                              <span aria-hidden="true">·</span>
                              <span className={bounty.completed ? 'text-[#B81D24]' : 'text-[#5C442A]'}>
                                {bounty.completed ? 'Claimed' : bounty.reward}
                              </span>
                            </div>
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </>
            ) : null}

            {/* ============ TAB 2: FOUNTAIN-PEN TELEMETRY SPARKLINES ============ */}
            {activeTab === 'telemetry' ? (
              <>
                {/* Left Page: CPU & RAM Ledger Readings */}
                <div className="ledger-parchment-page ledger-scroll p-6 sm:p-7 md:pr-8 overflow-y-auto border-b md:border-b-0 border-[#5C442A]/25">
                  <div className="flex items-baseline justify-between border-b-2 border-[#11100E]/70 pb-2">
                    <h2 className="font-display text-xl tracking-wide text-[#11100E]">
                      Field Telemetry
                    </h2>
                    <span className="font-mono text-[11px] text-[#5C442A]">
                      Iris Xe · {telemetry.gpuFrameMs}ms
                    </span>
                  </div>

                  <div className="mt-3">
                    <InkSparklineCard
                      label="Processor Load (CPU)"
                      valueText={`${telemetry.cpuUsage}%`}
                      subText={`Bolt Core Headroom: ${100 - telemetry.cpuUsage}% available`}
                      series={telemetry.history.cpu}
                      alert={telemetry.cpuUsage >= 75}
                      autoScale
                    />
                    <InkSparklineCard
                      label="Memory Ledger (RAM)"
                      valueText={`${telemetry.ramUsedGb} / ${telemetry.ramTotalGb.toFixed(1)} GB (${telemetry.ramUsage}%)`}
                      subText={`Eye Core Headroom: ${100 - telemetry.ramUsage}% free on 8 GB envelope`}
                      series={telemetry.history.ram}
                      alert={telemetry.ramUsage >= 80}
                      autoScale
                    />
                  </div>

                  <div className="mt-4 pt-3 border-t border-[#5C442A]/25 font-serif italic text-xs text-[#4A3828] flex items-center justify-between">
                    <span>Compositor: Transform / Opacity Only</span>
                    <span className="font-mono not-italic text-[11px] text-[#5C442A]">0 Heavy Meshes</span>
                  </div>
                </div>

                {/* Right Page: Battery & Network Ledger Readings */}
                <div className="ledger-parchment-page ledger-scroll p-6 sm:p-7 md:pl-9 overflow-y-auto">
                  <div className="flex items-baseline justify-between border-b-2 border-[#11100E]/70 pb-2">
                    <h3 className="font-heading text-sm font-bold tracking-[0.14em] uppercase text-[#11100E]">
                      Power &amp; Telegraph
                    </h3>
                    <span className="font-mono text-[11px] text-[#5C442A]">
                      Live 1.5s Sample
                    </span>
                  </div>

                  <div className="mt-3">
                    <InkSparklineCard
                      label="Battery Reserve (Heart Core)"
                      valueText={`${telemetry.batteryPercent}%`}
                      subText={
                        telemetry.batteryPercent < 20
                          ? 'Critical reserve — crimson alert engaged below 20%'
                          : 'Nominal camp reserve on battery power'
                      }
                      series={telemetry.history.battery}
                      alert={telemetry.batteryPercent < 20}
                      autoScale={false}
                    />
                    <InkSparklineCard
                      label="Telegraph Line (Network)"
                      valueText={`${telemetry.networkMbps} Mbps`}
                      subText="Active throughput across local host & git remotes"
                      series={telemetry.history.network}
                      inkColor="#3B2B1C"
                      autoScale
                    />
                  </div>

                  <div className="mt-4 pt-3 border-t border-[#5C442A]/25 font-serif italic text-xs text-[#4A3828] flex items-center justify-between">
                    <span>Host Bridge: WebView2 Overlay Ready</span>
                    <span className="font-mono not-italic text-[11px] text-[#5C442A]">16ms Budget</span>
                  </div>
                </div>
              </>
            ) : null}

            {/* ============ TAB 3: CAMP & CHRONOGRAPH ============ */}
            {activeTab === 'camp' ? (
              <>
                {/* Left Page: Dual Live Clocks (Local Time + UTC) */}
                <div className="ledger-parchment-page ledger-scroll p-6 sm:p-7 md:pr-8 overflow-y-auto border-b md:border-b-0 border-[#5C442A]/25">
                  <div className="flex items-baseline justify-between border-b-2 border-[#11100E]/70 pb-2">
                    <h2 className="font-display text-xl tracking-wide text-[#11100E]">
                      Chronograph
                    </h2>
                    <span className="font-mono text-[11px] text-[#5C442A]">
                      Dual Meridian
                    </span>
                  </div>

                  <div className="mt-5 space-y-5">
                    {/* Local Camp Time */}
                    <div className="p-4 border border-[#5C442A]/40 bg-[#F2E9D5]/65 rounded-[2px]">
                      <span className="font-heading text-[11px] font-bold tracking-[0.14em] uppercase text-[#5C442A]">
                        Local Camp Time
                      </span>
                      <p
                        data-testid="chronograph-local"
                        className="mt-1 font-mono text-3xl font-semibold tabular-nums tracking-tight text-[#11100E]"
                      >
                        {localTimeStr}
                      </p>
                      <p className="mt-1 font-serif italic text-sm text-[#4A3828]">
                        {localDateStr}
                      </p>
                    </div>

                    {/* Coordinated Universal Time (UTC) */}
                    <div className="p-4 border border-[#5C442A]/40 bg-[#11100E]/[0.04] rounded-[2px]">
                      <span className="font-heading text-[11px] font-bold tracking-[0.14em] uppercase text-[#5C442A]">
                        Universal Meridian (UTC)
                      </span>
                      <p
                        data-testid="chronograph-utc"
                        className="mt-1 font-mono text-3xl font-semibold tabular-nums tracking-tight text-[#11100E]"
                      >
                        {utcTimeStr}
                      </p>
                      <p className="mt-1 font-serif italic text-sm text-[#4A3828]">
                        {utcDateStr} · GMT+00:00
                      </p>
                    </div>
                  </div>
                </div>

                {/* Right Page: Quick-Launch Camp Project Cards */}
                <div className="ledger-parchment-page ledger-scroll p-6 sm:p-7 md:pl-9 overflow-y-auto">
                  <div className="flex items-baseline justify-between border-b-2 border-[#11100E]/70 pb-2">
                    <h3 className="font-heading text-sm font-bold tracking-[0.14em] uppercase text-[#11100E]">
                      Camp Workspaces
                    </h3>
                    <span className="font-mono text-[11px] text-[#5C442A]">
                      {CAMP_PROJECTS.length} Ready
                    </span>
                  </div>

                  <div className="mt-4 space-y-2.5">
                    {CAMP_PROJECTS.map((proj) => (
                      <button
                        key={proj.id}
                        type="button"
                        onClick={() => {
                          foleySynth.play('wheelSelect');
                          onExecuteAction(proj.id, {
                            label: proj.name,
                            subtitle: `${proj.branch} · ${proj.stack}`,
                          });
                        }}
                        className="w-full p-3 text-left border border-[#5C442A]/40 bg-[#F2E9D5]/60 hover:bg-[#11100E]/[0.08] hover:border-[#B81D24]/70 rounded-[2px] transition-colors cursor-pointer"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-heading text-sm font-bold text-[#11100E]">
                            {proj.name}
                          </span>
                          <span className="font-mono text-[11px] text-[#B81D24]">
                            {proj.branch}
                          </span>
                        </div>
                        <p className="mt-0.5 font-mono text-[11px] text-[#5C442A]">{proj.stack}</p>
                        <p className="mt-1 font-serif italic text-xs text-[#3A2B1D]">{proj.note}</p>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
