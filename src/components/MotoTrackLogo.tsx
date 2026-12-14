import React from 'react';

interface MotoTrackLogoProps {
  size?: number;
  showWordmark?: boolean;
  showTagline?: boolean;
  variant?: 'auto' | 'dark' | 'light';
  className?: string;
}

/**
 * MotoTrack brand emblem & wordmark inspired by the deep-navy + electric-orange
 * sport-motorcycle & speedometer-arc visual identity.
 */
export const MotoTrackIcon: React.FC<{ size?: number; className?: string }> = ({
  size = 40,
  className = '',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-label="MotoTrack emblem"
  >
    <defs>
      <linearGradient id="mt_bg" x1="8" y1="4" x2="56" y2="60" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#1D4ED8" />
        <stop offset="48%" stopColor="#0F172A" />
        <stop offset="100%" stopColor="#090D16" />
      </linearGradient>
      <linearGradient id="mt_arc" x1="12" y1="18" x2="52" y2="18" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FF5A1F" />
        <stop offset="55%" stopColor="#F59E0B" />
        <stop offset="100%" stopColor="#FF5A1F" />
      </linearGradient>
      <linearGradient id="mt_road" x1="10" y1="50" x2="54" y2="50" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FF5A1F" />
        <stop offset="100%" stopColor="#FB923C" />
      </linearGradient>
    </defs>

    {/* Rounded badge */}
    <rect x="2" y="2" width="60" height="60" rx="15" fill="url(#mt_bg)" stroke="#1E293B" strokeWidth="1.5" />

    {/* Top speedometer arc segments */}
    <path
      d="M13 24C17.5 14.5 26 10 35 10.5C43 11 49.5 15 52.5 21"
      stroke="url(#mt_arc)"
      strokeWidth="4.2"
      strokeLinecap="round"
      strokeDasharray="10 3.2"
    />

    {/* Road & orange speed swoosh */}
    <path d="M12 51C22 46.5 38 45.5 52 47.5C40 48.5 26 50.5 14 54.5L12 51Z" fill="url(#mt_road)" />
    <path d="M24 54L30 49.5H36L31.5 54H24Z" fill="#E2E8F0" opacity="0.9" />
    <path d="M35 54L39.5 50.2H44.5L41 54H35Z" fill="#E2E8F0" opacity="0.7" />

    {/* Sport motorcycle silhouette */}
    <g fill="#FFFFFF">
      {/* Rear wheel */}
      <circle cx="19" cy="40" r="6.5" fill="none" stroke="#E2E8F0" strokeWidth="2.8" />
      <circle cx="19" cy="40" r="2.2" fill="#94A3B8" />
      {/* Front wheel */}
      <circle cx="46" cy="40" r="6.5" fill="none" stroke="#E2E8F0" strokeWidth="2.8" />
      <circle cx="46" cy="40" r="2.2" fill="#94A3B8" />
      {/* Frame, tank, fairing & tail */}
      <path d="M16 33L25 29.5L32 25.5L41.5 26.5L46.5 32.5L43 35.5L37 33.5L32 39H23L19 35.5L16 33Z" />
      {/* Windscreen */}
      <path d="M36.5 23.5L41.5 21.5L43 26L38.5 26Z" fill="#38BDF8" opacity="0.9" />
      {/* Engine core */}
      <rect x="27" y="33" width="7" height="5" rx="1.5" fill="#94A3B8" />
      {/* Front fork */}
      <path d="M40 27.5L46 40" stroke="#CBD5E1" strokeWidth="2.4" strokeLinecap="round" />
    </g>
  </svg>
);

export const MotoTrackLogo: React.FC<MotoTrackLogoProps> = ({
  size = 38,
  showWordmark = true,
  showTagline = false,
  variant = 'auto',
  className = '',
}) => {
  const motoTextClass =
    variant === 'light'
      ? 'text-slate-900'
      : variant === 'dark'
        ? 'text-white'
        : 'text-[var(--text-primary)]';

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <MotoTrackIcon size={size} className="shrink-0 drop-shadow-sm" />
      {showWordmark && (
        <div className="min-w-0 leading-none">
          <div className="font-extrabold tracking-tight text-lg flex items-baseline">
            <span className={motoTextClass}>Moto</span>
            <span className="text-[#FF5A1F]">Track</span>
          </div>
          {showTagline && (
            <p className="text-[10px] font-medium text-[var(--text-muted)] mt-0.5 truncate">
              Every Vehicle. Every Expense.
            </p>
          )}
        </div>
      )}
    </div>
  );
};
