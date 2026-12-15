interface WoodcutIconProps {
  name: string;
  size?: number;
  className?: string;
}

/**
 * Hand-crafted woodcut-style monochrome vector icons inspired by 1899 frontier ledger engravings.
 */
export function WoodcutIcon({ name, size = 24, className = '' }: WoodcutIconProps) {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 28 28',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.65,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className,
    'aria-hidden': true as const,
  };

  switch (name) {
    case 'antigravity':
      // Engraved compass-star / drafting caliper
      return (
        <svg {...common}>
          <path d="M14 3L17.2 10.8L25 14L17.2 17.2L14 25L10.8 17.2L3 14L10.8 10.8Z" />
          <circle cx="14" cy="14" r="2.2" fill="currentColor" />
          <path d="M7.5 7.5L10 10M20.5 7.5L18 10M7.5 20.5L10 18M20.5 20.5L18 18" strokeWidth="1.2" />
        </svg>
      );
    case 'browser':
      // Engraved cartographer globe
      return (
        <svg {...common}>
          <circle cx="14" cy="14" r="9.5" />
          <ellipse cx="14" cy="14" rx="4.4" ry="9.5" />
          <path d="M4.8 11.2H23.2M4.8 16.8H23.2" />
          <path d="M14 4.5V23.5" strokeWidth="1.2" />
        </svg>
      );
    case 'terminal':
      // Telegraph / frontier command slate
      return (
        <svg {...common}>
          <rect x="3.5" y="5.5" width="21" height="17" rx="1.5" />
          <path d="M8 11L11.8 14L8 17" />
          <path d="M14 17H19.5" />
          <path d="M3.5 9H24.5" strokeWidth="1.1" />
        </svg>
      );
    case 'files':
      // Leather saddlebag / ledger folio
      return (
        <svg {...common}>
          <path d="M4 8.5H11L13 11H24V22H4V8.5Z" />
          <path d="M4 11H24" strokeWidth="1.2" />
          <path d="M12 15.5H16" />
          <path d="M7 6.5H12" strokeWidth="1.2" />
        </svg>
      );
    case 'spotify':
      // Brass gramophone record disc
      return (
        <svg {...common}>
          <circle cx="14" cy="14" r="9.5" />
          <circle cx="14" cy="14" r="2.6" fill="currentColor" />
          <path d="M9.2 10.2A6.2 6.2 0 0 1 18.8 10.2" strokeWidth="1.3" />
          <path d="M10.4 17.8A5.4 5.4 0 0 0 17.6 17.8" strokeWidth="1.3" />
        </svg>
      );
    case 'notes':
      // Quill pen & parchment journal
      return (
        <svg {...common}>
          <path d="M6.5 22.5L9 15L20 4.5C21.8 5.5 22.8 7.5 21.5 9.8L12.5 18.8L6.5 22.5Z" />
          <path d="M11 13L15.5 17.5" strokeWidth="1.2" />
          <path d="M5 23.5H22.5" strokeWidth="1.3" />
        </svg>
      );
    case 'obs':
      // Vintage bellows plate camera / cinema lens
      return (
        <svg {...common}>
          <rect x="4" y="8" width="20" height="14" rx="1.5" />
          <circle cx="14" cy="15" r="4.2" />
          <circle cx="14" cy="15" r="1.4" fill="currentColor" />
          <path d="M9 8L10.8 5H17.2L19 8" />
        </svg>
      );
    case 'settings':
      // Engraved brass clockwork gear
      return (
        <svg {...common}>
          <circle cx="14" cy="14" r="4" />
          <path d="M14 4V6.8M14 21.2V24M4 14H6.8M21.2 14H24M6.9 6.9L8.9 8.9M19.1 19.1L21.1 21.1M21.1 6.9L19.1 8.9M8.9 19.1L6.9 21.1" />
          <circle cx="14" cy="14" r="7.5" strokeDasharray="3 2.5" strokeWidth="1.3" />
        </svg>
      );
    case 'repo':
      // Railroad switch / git branch tracks
      return (
        <svg {...common}>
          <circle cx="9" cy="7.5" r="2.3" />
          <circle cx="19" cy="9.5" r="2.3" />
          <circle cx="9" cy="20.5" r="2.3" />
          <path d="M9 9.8V18.2" />
          <path d="M19 11.8C19 16 9 14.5 9 18.2" />
        </svg>
      );
    case 'flame':
      // Campfire woodcut blaze
      return (
        <svg {...common}>
          <path d="M14 4C16.5 8 19.5 10.5 19.5 15.2C19.5 18.5 17 21 14 21C11 21 8.5 18.5 8.5 15.2C8.5 12.2 10.4 9.8 11.5 8.2C11.7 10.2 12.7 11 13.5 11.2C12.8 8.8 13.2 6.2 14 4Z" />
          <path d="M6.5 23.5L21.5 20.5M6.5 20.5L21.5 23.5" strokeWidth="1.4" />
        </svg>
      );
    case 'compass':
      // Pocket brass compass
      return (
        <svg {...common}>
          <circle cx="14" cy="15" r="8.5" />
          <path d="M11.5 4.5H16.5M14 4.5V6.5" />
          <polygon points="14,9.5 16,15 14,20.5 12,15" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'audio':
      // Acoustic tuning fork / horn waves
      return (
        <svg {...common}>
          <path d="M6 11.5H10.5L16.5 7V21L10.5 16.5H6V11.5Z" />
          <path d="M19.8 10.2C21.2 11.8 21.2 16.2 19.8 17.8" />
          <path d="M22.2 8C24.4 10.8 24.4 17.2 22.2 20" strokeWidth="1.25" />
        </svg>
      );
    case 'deadeye':
      // Iconic Dead Eye crosshair & eye
      return (
        <svg {...common}>
          <path d="M3.5 14C6.5 9.2 10.1 7.2 14 7.2C17.9 7.2 21.5 9.2 24.5 14C21.5 18.8 17.9 20.8 14 20.8C10.1 20.8 6.5 18.8 3.5 14Z" />
          <circle cx="14" cy="14" r="3.2" />
          <path d="M14 4V8.5M14 19.5V24M4 14H8.5M19.5 14H24" strokeWidth="1.4" />
        </svg>
      );
    case 'eco':
      // Pressed prairie leaf
      return (
        <svg {...common}>
          <path d="M21.5 6.5C13 6.5 7 11 6.5 21.5C16.5 21 21.5 15 21.5 6.5Z" />
          <path d="M6.5 21.5L16 12" />
          <path d="M11 17V13.5M14 14H17.5" strokeWidth="1.2" />
        </svg>
      );
    case 'lock':
      // Iron jailhouse padlock
      return (
        <svg {...common}>
          <rect x="6.5" y="12.5" width="15" height="10.5" rx="1.5" />
          <path d="M9.5 12.5V9C9.5 6.5 11.5 4.5 14 4.5C16.5 4.5 18.5 6.5 18.5 9V12.5" />
          <circle cx="14" cy="17.2" r="1.4" fill="currentColor" />
          <path d="M14 18.5V20.5" />
        </svg>
      );
    case 'sleep':
      // Crescent frontier moon & stars
      return (
        <svg {...common}>
          <path d="M19.5 17.8A7.8 7.8 0 0 1 10.2 8.5A7.8 7.8 0 1 0 19.5 17.8Z" />
          <path d="M19 6.5V9.5M17.5 8H20.5" strokeWidth="1.3" />
        </svg>
      );
    case 'mute':
      // Silenced horn with slash
      return (
        <svg {...common}>
          <path d="M6 11.5H10.5L16.5 7V21L10.5 16.5H6V11.5Z" />
          <path d="M19.5 11L23.5 17M23.5 11L19.5 17" />
        </svg>
      );
    case 'screenshot':
      // Engraved tintype frame
      return (
        <svg {...common}>
          <path d="M4.5 9.5V5.5H8.5M19.5 5.5H23.5V9.5M23.5 18.5V22.5H19.5M8.5 22.5H4.5V18.5" />
          <circle cx="14" cy="14" r="3.6" />
          <path d="M14 8.5V10.2M14 17.8V19.5" strokeWidth="1.2" />
        </svg>
      );
    case 'display':
      // Lantern / half-sun display gamma
      return (
        <svg {...common}>
          <circle cx="14" cy="14" r="5.5" />
          <path d="M14 8.5A5.5 5.5 0 0 1 14 19.5Z" fill="currentColor" stroke="none" />
          <path d="M14 3.5V6M14 22V24.5M3.5 14H6M22 14H24.5M6.6 6.6L8.3 8.3M19.7 19.7L21.4 21.4M21.4 6.6L19.7 8.3M8.3 19.7L6.6 21.4" strokeWidth="1.3" />
        </svg>
      );
    case 'kill':
      // Frontier outlaw skull / stop emblem
      return (
        <svg {...common}>
          <path d="M8 14C8 9.8 10.6 7 14 7C17.4 7 20 9.8 20 14C20 16.4 18.8 18 17.2 18.8V21.5H10.8V18.8C9.2 18 8 16.4 8 14Z" />
          <circle cx="11.6" cy="13.8" r="1.3" fill="currentColor" />
          <circle cx="16.4" cy="13.8" r="1.3" fill="currentColor" />
          <path d="M12.5 21.5V19.5M15.5 21.5V19.5" strokeWidth="1.2" />
        </svg>
      );
    case 'core-heart':
      return (
        <svg {...common} viewBox="0 0 24 24">
          <path
            d="M12 20.2C12 20.2 4.5 15.1 4.5 9.6C4.5 6.9 6.6 5 9.1 5C10.6 5 11.5 5.8 12 6.8C12.5 5.8 13.4 5 14.9 5C17.4 5 19.5 6.9 19.5 9.6C19.5 15.1 12 20.2 12 20.2Z"
            fill="currentColor"
            stroke="none"
          />
        </svg>
      );
    case 'core-bolt':
      return (
        <svg {...common} viewBox="0 0 24 24">
          <path
            d="M13.5 3.2L5.8 13.4H11.6L10.3 20.8L18.2 10.6H12.4L13.5 3.2Z"
            fill="currentColor"
            stroke="none"
          />
        </svg>
      );
    case 'core-eye':
      return (
        <svg {...common} viewBox="0 0 24 24">
          <path d="M3 12C5.7 7.8 8.7 6 12 6C15.3 6 18.3 7.8 21 12C18.3 16.2 15.3 18 12 18C8.7 18 5.7 16.2 3 12Z" strokeWidth="1.8" />
          <circle cx="12" cy="12" r="2.7" fill="currentColor" stroke="none" />
          <path d="M12 3.2V5.5M12 18.5V20.8" strokeWidth="1.5" />
        </svg>
      );
    case 'honor-hat':
      // Classic RDR2 wide-brim Stetson cowboy hat silhouette for the Honor Bar thumb
      return (
        <svg {...common} viewBox="0 0 28 20">
          <path
            d="M2.5 14.5C6.5 15.6 10 15.2 14 15.2C18 15.2 21.5 15.6 25.5 14.5C23.5 13 21.8 12.6 20 12.4L18.6 5.5C17.2 4.6 15.5 5.4 14 6.2C12.5 5.4 10.8 4.6 9.4 5.5L8 12.4C6.2 12.6 4.5 13 2.5 14.5Z"
            fill="currentColor"
            stroke="#11100E"
            strokeWidth="1.1"
          />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <circle cx="14" cy="14" r="8" />
        </svg>
      );
  }
}
