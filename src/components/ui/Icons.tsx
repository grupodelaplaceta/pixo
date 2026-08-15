// Minimal stroke SVG icon set (replaces emoji across the UI).

export function Icon({ path, className = "h-5 w-5" }: { path: React.ReactNode; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      {path}
    </svg>
  );
}

export const IconUser = ({ className }: { className?: string }) => (
  <Icon className={className} path={<><circle cx="12" cy="8" r="4" /><path d="M4 21v-1a6 6 0 0112 0v1" /></>} />
);

export const IconPalette = ({ className }: { className?: string }) => (
  <Icon className={className} path={<><path d="M12 3a9 9 0 100 18c1.4 0 2-.9 2-1.8 0-1.2-.9-1.5-.9-2.7 0-1.2 1-2 2.2-2H17a4 4 0 004-4c0-4-4-7.5-9-7.5z" /><circle cx="7.5" cy="11" r="1" /><circle cx="10.5" cy="7.5" r="1" /><circle cx="15" cy="7.5" r="1" /></>} />
);

export const IconBackpack = ({ className }: { className?: string }) => (
  <Icon className={className} path={<><path d="M8 8V6a4 4 0 018 0v2" /><rect x="5" y="8" width="14" height="12" rx="3" /><path d="M9 12h6" /></>} />
);

export const IconCoin = ({ className }: { className?: string }) => (
  <Icon className={className} path={<><circle cx="12" cy="12" r="9" /><path d="M12 7v10M9.5 9.5h4a1.5 1.5 0 010 3h-3a1.5 1.5 0 000 3h4" /></>} />
);

export const IconSettings = ({ className }: { className?: string }) => (
  <Icon className={className} path={<><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 00.3 1.9l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.9-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1-1.6 1.7 1.7 0 00-1.9.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.9 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.6-1 1.7 1.7 0 00-.3-1.9l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.9.3h.1a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5h.1a1.7 1.7 0 001.9-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.9v.1a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z" /></>} />
);

export const IconShield = ({ className }: { className?: string }) => (
  <Icon className={className} path={<><path d="M12 3l7 3v6c0 4.4-3 7.4-7 9-4-1.6-7-4.6-7-9V6z" /></>} />
);

export const IconLogout = ({ className }: { className?: string }) => (
  <Icon className={className} path={<><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" /><path d="M16 17l5-5-5-5M21 12H9" /></>} />
);

export const IconKey = ({ className }: { className?: string }) => (
  <Icon className={className} path={<><circle cx="8" cy="15" r="4" /><path d="M10.8 12.2L20 3M15 8l3 3M12 11l2 2" /></>} />
);

export const IconSparkle = ({ className }: { className?: string }) => (
  <Icon className={className} path={<><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z" /></>} />
);

export const IconHeart = ({ className }: { className?: string }) => (
  <Icon className={className} path={<path d="M12 21s-7.5-4.7-10-9.2C.5 8.5 2.4 4.5 6.5 4.5c2 0 3.6 1 4.5 2.5 1-1.5 2.5-2.5 4.5-2.5 4.1 0 6 4 4.5 7.3C19.5 16.3 12 21 12 21z" />} />
);

export const IconPlay = ({ className }: { className?: string }) => (
  <Icon className={className} path={<path d="M7 5l12 7-12 7z" />} />
);

export const IconSearch = ({ className }: { className?: string }) => (
  <Icon className={className} path={<><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.35-4.35" /></>} />
);

export const IconBell = ({ className }: { className?: string }) => (
  <Icon className={className} path={<><path d="M18 8a6 6 0 00-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 01-3.46 0" /></>} />
);

export const IconUsers = ({ className }: { className?: string }) => (
  <Icon className={className} path={<><path d="M17 21v-2a4 4 0 00-4-4H7a4 4 0 00-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M21 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" /></>} />
);
