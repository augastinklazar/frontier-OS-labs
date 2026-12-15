export type WheelRingId = 'arsenal' | 'camp' | 'provisions';

export interface WheelSlotItem {
  id: string;
  label: string;
  subtitle: string;
  icon: string;
  actionId: string;
  shortcut?: string;
}

export interface WheelRing {
  id: WheelRingId;
  name: string;
  subtitle: string;
  slots: WheelSlotItem[];
}

export const WHEEL_RINGS: WheelRing[] = [
  {
    id: 'arsenal',
    name: 'Arsenal',
    subtitle: 'Primary Applications & Craft Tools',
    slots: [
      { id: 'antigravity', label: 'Antigravity', subtitle: 'AI Code & Frontier IDE', icon: 'antigravity', actionId: 'launch:antigravity', shortcut: '1' },
      { id: 'browser', label: 'Browser', subtitle: 'Web Atlas & Dispatch', icon: 'browser', actionId: 'launch:browser', shortcut: '2' },
      { id: 'terminal', label: 'Terminal', subtitle: 'Frontier Shell & CLI', icon: 'terminal', actionId: 'launch:terminal', shortcut: '3' },
      { id: 'files', label: 'Files', subtitle: 'Vault & Saddlebag Explorer', icon: 'files', actionId: 'launch:files', shortcut: '4' },
      { id: 'spotify', label: 'Spotify', subtitle: 'Campfire Phonograph', icon: 'spotify', actionId: 'launch:spotify', shortcut: '5' },
      { id: 'notes', label: 'Notes', subtitle: 'Field Journal & Markdown', icon: 'notes', actionId: 'launch:notes', shortcut: '6' },
      { id: 'obs', label: 'OBS', subtitle: 'Cinema Capture Rig', icon: 'obs', actionId: 'launch:obs', shortcut: '7' },
      { id: 'settings', label: 'Settings', subtitle: 'FrontierOS System Control', icon: 'settings', actionId: 'launch:settings', shortcut: '8' },
    ],
  },
  {
    id: 'camp',
    name: 'Camp',
    subtitle: 'Git Repositories & Active Workspaces',
    slots: [
      { id: 'repo-frontier-os', label: 'frontier-os', subtitle: 'main · Tauri v2 Shell Monorepo', icon: 'repo', actionId: 'workspace:frontier-os', shortcut: '1' },
      { id: 'repo-wallpaper', label: 'living-wallpaper', subtitle: 'studio-lab · WebGL Shaders', icon: 'flame', actionId: 'workspace:living-wallpaper', shortcut: '2' },
      { id: 'repo-shell-ui', label: 'frontier-shell', subtitle: 'feat/wheel · Overlay UI Lab', icon: 'compass', actionId: 'workspace:frontier-shell', shortcut: '3' },
      { id: 'repo-foley', label: 'foley-dsp', subtitle: 'audio · WebAudio Synth Pack', icon: 'audio', actionId: 'workspace:foley-dsp', shortcut: '4' },
      { id: 'repo-dotfiles', label: 'dotfiles-win11', subtitle: 'config · GlazeWM & Komorebi', icon: 'terminal', actionId: 'workspace:dotfiles-win11', shortcut: '5' },
      { id: 'repo-design', label: 'ledger-tokens', subtitle: 'design · Typography & SVGs', icon: 'notes', actionId: 'workspace:ledger-tokens', shortcut: '6' },
      { id: 'repo-scratch', label: 'outpost-lab', subtitle: 'sandbox · Shaders & Experiments', icon: 'antigravity', actionId: 'workspace:outpost-lab', shortcut: '7' },
      { id: 'repo-docs', label: 'field-manual', subtitle: 'docs · Architecture & RFCs', icon: 'files', actionId: 'workspace:field-manual', shortcut: '8' },
    ],
  },
  {
    id: 'provisions',
    name: 'Provisions',
    subtitle: 'System Toggles, Focus & Power Actions',
    slots: [
      { id: 'prov-deadeye', label: 'Dead Eye', subtitle: 'Toggle Focus Mode & Timer', icon: 'deadeye', actionId: 'system:dead-eye', shortcut: 'D' },
      { id: 'prov-eco', label: 'Eco Mode', subtitle: 'Iris Xe Low-Power Profile', icon: 'eco', actionId: 'system:eco-mode', shortcut: '2' },
      { id: 'prov-lock', label: 'Lock', subtitle: 'Secure Workstation Now', icon: 'lock', actionId: 'system:lock', shortcut: '3' },
      { id: 'prov-sleep', label: 'Sleep', subtitle: 'Rest Camp & Suspend RAM', icon: 'sleep', actionId: 'system:sleep', shortcut: '4' },
      { id: 'prov-mute', label: 'Mute', subtitle: 'Silence Master Audio Bus', icon: 'mute', actionId: 'system:mute', shortcut: 'M' },
      { id: 'prov-screenshot', label: 'Screenshot', subtitle: 'Capture Frontier Plate', icon: 'screenshot', actionId: 'system:screenshot', shortcut: '6' },
      { id: 'prov-display', label: 'Display', subtitle: 'Cycle Monitor / Night Shift', icon: 'display', actionId: 'system:display', shortcut: '7' },
      { id: 'prov-kill', label: 'Kill Switch', subtitle: 'Terminate Heavy Background Tasks', icon: 'kill', actionId: 'system:kill-switch', shortcut: '8' },
    ],
  },
];

/**
 * Computes which of the `sectorCount` (default 8) radial sectors a cursor falls into.
 * Sector 0 is centered at 12 o'clock (-90°), proceeding clockwise.
 * Returns `null` inside the central dead-zone radius.
 */
export function resolveWheelSector(
  dx: number,
  dy: number,
  deadZoneRadius = 56,
  sectorCount = 8,
): number | null {
  const distance = Math.hypot(dx, dy);
  if (!Number.isFinite(distance) || distance < deadZoneRadius) {
    return null;
  }

  // Standard atan2 has 0° at 3 o'clock; shift by +90° so 0° is 12 o'clock and clockwise is positive
  const angleRad = Math.atan2(dy, dx);
  const angleDeg = ((angleRad * 180) / Math.PI + 90 + 360) % 360;
  const sectorSpan = 360 / sectorCount;
  // Offset by half a sector so sector 0 straddles 12 o'clock (-22.5°..+22.5°)
  const shifted = (angleDeg + sectorSpan / 2) % 360;
  return Math.floor(shifted / sectorSpan) % sectorCount;
}

/**
 * Cycles the 3 Weapon Wheel rings (Arsenal -> Camp -> Provisions) cleanly in either direction.
 */
export function cycleRingIndex(currentIndex: number, delta: number, total = WHEEL_RINGS.length): number {
  const next = (currentIndex + delta) % total;
  return next < 0 ? next + total : next;
}

/**
 * Builds an SVG annular wedge path centered at (cx, cy) with optional angular gap between wedges.
 */
export function describeAnnularWedge(
  cx: number,
  cy: number,
  innerRadius: number,
  outerRadius: number,
  sectorIndex: number,
  sectorCount = 8,
  gapDeg = 2.4,
): string {
  const span = 360 / sectorCount;
  const centerDeg = sectorIndex * span - 90;
  const startDeg = centerDeg - span / 2 + gapDeg / 2;
  const endDeg = centerDeg + span / 2 - gapDeg / 2;

  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const sRad = toRad(startDeg);
  const eRad = toRad(endDeg);

  const x1 = cx + outerRadius * Math.cos(sRad);
  const y1 = cy + outerRadius * Math.sin(sRad);
  const x2 = cx + outerRadius * Math.cos(eRad);
  const y2 = cy + outerRadius * Math.sin(eRad);
  const x3 = cx + innerRadius * Math.cos(eRad);
  const y3 = cy + innerRadius * Math.sin(eRad);
  const x4 = cx + innerRadius * Math.cos(sRad);
  const y4 = cy + innerRadius * Math.sin(sRad);

  const largeArc = endDeg - startDeg > 180 ? 1 : 0;

  return [
    `M ${x1.toFixed(2)} ${y1.toFixed(2)}`,
    `A ${outerRadius.toFixed(2)} ${outerRadius.toFixed(2)} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`,
    `L ${x3.toFixed(2)} ${y3.toFixed(2)}`,
    `A ${innerRadius.toFixed(2)} ${innerRadius.toFixed(2)} 0 ${largeArc} 0 ${x4.toFixed(2)} ${y4.toFixed(2)}`,
    'Z',
  ].join(' ');
}

/**
 * Returns the centroid position (x, y) for placing an icon and label inside a radial wedge.
 */
export function getSectorCentroid(
  cx: number,
  cy: number,
  radius: number,
  sectorIndex: number,
  sectorCount = 8,
): { x: number; y: number } {
  const span = 360 / sectorCount;
  const rad = ((sectorIndex * span - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}
