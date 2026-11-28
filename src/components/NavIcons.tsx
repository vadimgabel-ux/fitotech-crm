// Icons for the phone's bottom tab bar. Five destinations plus More.
//
// They are 24 px stroked outlines, drawn on the same grid with the same weight
// so the row reads as one set rather than five borrowed glyphs. Each tab also
// carries its word underneath — an icon is never the only label (§3: colour
// and shape never carry meaning alone).

type IconProps = { className?: string };

const base = {
  xmlns: 'http://www.w3.org/2000/svg',
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
  focusable: false,
};

/** Today — a checked-off day. */
export function TodayIcon({ className }: IconProps) {
  return (
    <svg {...base} className={className}>
      <rect x="3" y="5" width="18" height="16" rx="3" />
      <path d="M8 3v4M16 3v4M3 10h18" />
      <path d="M9 15l2 2 4-4" />
    </svg>
  );
}

/** Grow — a sprout. */
export function GrowIcon({ className }: IconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M12 21v-8" />
      <path d="M12 13C12 9.5 9.5 7 6 7c0 3.5 2.5 6 6 6z" />
      <path d="M12 13c0-3.5 2.5-6 6-6 0 3.5-2.5 6-6 6z" />
      <path d="M7 21h10" />
    </svg>
  );
}

/** People. */
export function PeopleIcon({ className }: IconProps) {
  return (
    <svg {...base} className={className}>
      <circle cx="9" cy="8" r="3.25" />
      <path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5" />
      <path d="M16.5 5.2a3.25 3.25 0 010 5.6" />
      <path d="M18 14.9c1.9.7 3 2.5 3 5.1" />
    </svg>
  );
}

/** Money — a receipt with a coin. */
export function MoneyIcon({ className }: IconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M5 3.5h14v17l-2.3-1.6-2.4 1.6-2.3-1.6L9.7 20.5 7.3 18.9 5 20.5z" />
      <path d="M14.5 8.6A3 3 0 1012 13.8" />
      <path d="M8.5 9.6h5.5M8.5 12.4H14" />
    </svg>
  );
}

/** More. */
export function MoreIcon({ className }: IconProps) {
  return (
    <svg {...base} className={className}>
      <circle cx="5" cy="12" r="1.4" />
      <circle cx="12" cy="12" r="1.4" />
      <circle cx="19" cy="12" r="1.4" />
    </svg>
  );
}

export function SettingsIcon({ className }: IconProps) {
  return (
    <svg {...base} className={className}>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2.5v2.2M12 19.3v2.2M4.2 7.3l1.9 1.1M17.9 15.6l1.9 1.1M4.2 16.7l1.9-1.1M17.9 8.4l1.9-1.1" />
    </svg>
  );
}

export function LibraryIcon({ className }: IconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M4 5.5A1.5 1.5 0 015.5 4H9a2 2 0 012 2v13a2 2 0 00-2-2H5.5A1.5 1.5 0 014 15.5z" />
      <path d="M20 5.5A1.5 1.5 0 0018.5 4H15a2 2 0 00-2 2v13a2 2 0 012-2h3.5a1.5 1.5 0 001.5-1.5z" />
    </svg>
  );
}

export function OutreachIcon({ className }: IconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M3 7.5l9 5.5 9-5.5" />
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
    </svg>
  );
}

export const TAB_ICONS = {
  today: TodayIcon,
  grow: GrowIcon,
  people: PeopleIcon,
  money: MoneyIcon,
  outreach: OutreachIcon,
  library: LibraryIcon,
  settings: SettingsIcon,
} as const;
